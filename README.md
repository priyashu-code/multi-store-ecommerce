# Depot — Multi-Store Inventory & Order Management Platform

A full-stack e-commerce platform where product inventory is distributed across
physical stores, and checkout automatically routes each order to the nearest
store that actually has the stock — without ever overselling, even under
concurrent load.

---

## 1. Project Overview

Customers browse a shared product catalog, add items to a cart, and check
out with a delivery location. At checkout, the system finds every store
carrying the requested products, sorts them by distance from the delivery
location, and reserves stock at the nearest store that can fulfil the
**entire** order — atomically, using PostgreSQL row-level locking, so two
simultaneous purchases can never both claim the last unit.

Store managers see their own store's inventory and orders update live via
WebSockets. Admins manage the whole system: products, stores, inventory,
users, and orders.

---

## 2. Architecture

```mermaid
flowchart LR
    subgraph Client
        RC[React + Vite SPA]
    end

    subgraph Backend["Node.js / Express API"]
        MW[Auth + RBAC middleware]
        SVC[Services: checkout, inventory, orders]
        IO[Socket.io]
    end

    PG[(PostgreSQL\nsource of truth)]
    RD[(Redis\ncache only)]

    RC -- REST (JWT) --> MW --> SVC
    RC <-- WebSocket --> IO
    SVC -- transactions, row locks --> PG
    SVC -- cache-aside, invalidate on write --> RD
    SVC -- emit on commit --> IO
```

**Key principle:** PostgreSQL is the only source of truth for inventory.
Redis is a read-through cache with a short TTL, invalidated on every write;
the checkout path never trusts a cached value to decide whether stock is
available — it always re-checks a row it has just locked.

---

## 3. Technology Stack

| Layer      | Technology |
|------------|------------|
| Frontend   | React 18, Vite, React Router, Axios, Socket.io Client |
| Backend    | Node.js, Express, Socket.io, JWT, bcrypt |
| Database   | PostgreSQL 16 (`pg` driver, raw SQL, no ORM) |
| Cache      | Redis 7 |
| Infra      | Docker, docker-compose, nginx (serving the built SPA) |
| Testing    | Jest, Supertest |

---

## 4. Database Schema

See `database/migrations/001_init_schema.sql` for the full DDL. Summary:

- **users** — `role` is one of `customer`, `store_manager`, `admin`; `store_id` links a manager to their store.
- **stores** — has `latitude`/`longitude` for distance calculations.
- **products** — catalog data; `sku` is unique.
- **inventory** — one row per `(store_id, product_id)` (`UNIQUE` constraint), with `quantity`, `reserved_quantity`, and a `CHECK (reserved_quantity <= quantity)` constraint. `available_quantity` is always derived as `quantity - reserved_quantity`, never stored.
- **carts** / **cart_items** — one cart per user.
- **orders** — one **store_id per order** (the whole order is fulfilled from a single store); `status` is constrained to `PLACED → SHIPPED → DELIVERED`, with `CANCELLED` reachable from `PLACED`.
- **order_items** — line items, storing `unit_price` at time of purchase.

### Indexing decisions

| Index | Why |
|---|---|
| `users.email` | login lookups |
| `products.sku` | SKU search/lookup |
| `inventory(store_id)`, `inventory(product_id)`, `inventory(store_id, product_id)` | the composite index backs the `UNIQUE` constraint and is exactly the shape of the `FOR UPDATE` lookup used by checkout; the single-column indexes serve store-scoped and product-scoped reads independently |
| `orders.user_id`, `orders.store_id`, `orders.status` | customer order history, manager/store order lists, and status-filtered dashboards are all common queries |
| `order_items.order_id` | order detail lookups |

---

## 5. Authentication Flow

1. `POST /api/auth/register` — creates a `customer` account (public
   registration can never create a manager or admin), hashes the password
   with bcrypt (10 rounds), and returns a JWT.
2. `POST /api/auth/login` — verifies the password hash, returns a JWT whose
   payload contains **only the user id**.
3. Every protected request carries `Authorization: Bearer <token>`. The
   `authenticate` middleware verifies the signature, then **re-fetches the
   user's current role and store from PostgreSQL** on every request — the
   frontend's claimed role is never trusted, and a role change or account
   deactivation takes effect on the very next request rather than only
   after the token expires.
4. `authorize('admin', 'store_manager', ...)` checks the freshly-fetched
   role against an allow-list per route.

---

## 6. Checkout Flow (Critical Path)

`POST /api/orders/checkout` → `checkoutService.checkout()`:

1. Load the customer's cart (read-only).
2. Compute the Haversine distance from the shipping location to every
   store; sort nearest-first.
3. Open **one PostgreSQL transaction** for the whole checkout.
4. For each candidate store, nearest first:
   - Lock every inventory row the cart needs, **in ascending `product_id`
     order** (see §7 on deadlock avoidance), via `SELECT ... FOR UPDATE`.
   - Re-check `quantity - reserved_quantity >= requested` against the
     **locked** row — never against a value read before the lock.
   - If every item is available at this store: reserve all of them
     (`reserved_quantity += requested`), create the `order` +
     `order_items`, clear the cart, and return.
   - If not: move to the next-nearest store. Rows already locked stay
     locked only until this transaction commits/rolls back; nothing is
     reserved against a store that wasn't used.
5. If no store can satisfy the whole cart, throw `INSUFFICIENT_INVENTORY`
   — the transaction rolls back, so no partial reservation is ever left
   behind.
6. Only **after** a successful commit does the code invalidate the
   relevant Redis keys and emit `inventory:updated` over Socket.io.

This is implemented in `backend/src/services/checkoutService.js`, and its
correctness is what `backend/tests/concurrency.test.js` verifies.

---

## 7. PostgreSQL Row-Level Locking Strategy

- The lock primitive is `SELECT * FROM inventory WHERE store_id = $1 AND
  product_id = $2 FOR UPDATE`, always issued through the same transaction
  client returned by `db/pool.withTransaction`.
- **Deadlock avoidance:** every caller (checkout, manual stock edits, order
  shipment/cancellation) locks the product ids belonging to one operation
  in a **fixed ascending order**. Two transactions that both want store A's
  rows for products [3, 7] will always try to lock 3 before 7, so neither
  can hold 7 while waiting on 3 that the other holds — no circular wait.
- **No unprotected read-then-write:** nowhere in the codebase does a
  service read `quantity`/`reserved_quantity` and later `UPDATE` based on
  that stale read. Every mutation path (`reserveStock`,
  `commitReservedStock`, `releaseReservedStock`, `setStockQuantity`) locks
  the row first, in the same transaction, immediately before mutating it.

---

## 8. Nearest-Store Allocation Algorithm

Implemented in `backend/src/utils/distance.js` (Haversine formula) and used
by `checkoutService`:

```
distance_km(store) = haversine(shipping_lat, shipping_lng, store.latitude, store.longitude)
candidates = stores sorted ascending by distance_km
for store in candidates:
    if store has sufficient locked stock for every cart line:
        reserve everything at `store`; done
# no candidate worked -> INSUFFICIENT_INVENTORY
```

An entire order is fulfilled from a **single store** (matching the
`orders.store_id` column) — the algorithm looks for the nearest store that
can satisfy the *whole* cart, not the nearest store per line item, so a
customer never receives a fragmented shipment.

---

## 9. Redis Caching Strategy

- Cache-aside reads only: `GET /api/inventory/product/:id/availability`
  checks `inventory:product:{productId}` first; on a miss it queries
  PostgreSQL and repopulates the key with a TTL (`CACHE_TTL_SECONDS`,
  default 30s).
- **Every write path** (`reserveStock`, `commitReservedStock`,
  `releaseReservedStock`, `setStockQuantity`, `upsertInventory`) calls
  `invalidateInventoryCache(storeId, productId)` immediately after its
  transaction commits, deleting the cache key rather than writing through
  it — the next read simply repopulates from PostgreSQL.
- All Redis calls are wrapped to fail open: if Redis is down, `safeGet`
  returns `null` and the code falls straight through to PostgreSQL. Redis
  is never consulted by the checkout path's locking/decision logic.

---

## 10. Socket.io Real-Time Architecture

- Sockets authenticate with the same JWT as REST, via `socket.handshake.auth.token`.
- Store managers automatically `join` a room named `store:{storeId}`;
  admins join an `admins` room that mirrors every store's events.
- `emitInventoryUpdate` and `emitOrderUpdate` broadcast only to the
  relevant store's room (+ admins), so a manager's dashboard never
  receives another store's updates.
- The manager inventory page listens for `inventory:updated` and patches
  its local table in place — no polling, no page refresh.

---

## 11. API Endpoints

```
POST   /api/auth/register
POST   /api/auth/login
GET    /api/auth/me

GET    /api/products
GET    /api/products/:id
POST   /api/products                 (admin)
PUT    /api/products/:id             (admin)
DELETE /api/products/:id             (admin)

GET    /api/stores
GET    /api/stores/:id
POST   /api/stores                   (admin)
PUT    /api/stores/:id               (admin)
DELETE /api/stores/:id               (admin)

GET    /api/inventory                            (admin)
GET    /api/inventory/store/:storeId             (admin, store_manager — own store only)
GET    /api/inventory/product/:productId/availability   (public, cached)
POST   /api/inventory                            (admin)
PUT    /api/inventory/:id                        (admin, store_manager — own store only)

GET    /api/cart
POST   /api/cart/items
PUT    /api/cart/items/:id
DELETE /api/cart/items/:id

POST   /api/orders/checkout
GET    /api/orders/my
GET    /api/orders                    (role-scoped: own orders / own store's orders / all)
GET    /api/orders/:id
PATCH  /api/orders/:id/status         (admin, store_manager)

GET    /api/users                     (admin)
PATCH  /api/users/:id/role            (admin)

GET    /api/stats                     (admin)
GET    /health
```

All responses use the shape:
```json
{ "success": true,  "data": { ... } }
{ "success": false, "message": "...", "code": "INSUFFICIENT_INVENTORY" }
```

---

## 12. Environment Variables

See `.env.example`. Copy it to `.env` before running Docker Compose.

| Variable | Purpose |
|---|---|
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | Postgres container credentials |
| `DATABASE_URL` | full connection string used by the backend |
| `REDIS_URL` | Redis connection string |
| `JWT_SECRET` / `JWT_EXPIRES_IN` | JWT signing |
| `PORT` | backend port (default 4000) |
| `CORS_ORIGIN` | allowed frontend origin |
| `VITE_API_URL` / `VITE_SOCKET_URL` | baked into the frontend build |

---

## 13. Docker Setup

```bash
cp .env.example .env
docker compose up --build
```

- `postgres` — runs the migration + seed SQL automatically on first boot via `docker-entrypoint-initdb.d`.
- `redis` — cache layer.
- `backend` — Express API on port 4000.
- `frontend` — Vite build served by nginx on port 5173.

Visit `http://localhost:5173`.

---

## 14. Seed Accounts

All seeded users share the password **`Password123!`**.

| Role | Email | Store |
|---|---|---|
| Admin | `admin@example.com` | — |
| Store Manager | `manager.cp@example.com` | Connaught Place Store |
| Store Manager | `manager.ggn@example.com` | Gurugram Cyber Hub Store |
| Store Manager | `manager.noida@example.com` | Noida Sector 18 Store |
| Customer | `customer@example.com` | — |

Inventory is seeded deliberately unevenly (see `database/seed/001_seed_data.sql`)
so nearest-store allocation is easy to observe — e.g. the USB-C Docking
Station only exists at Connaught Place, so any checkout for it will route
there regardless of which store is geographically closest to the shipping
address.

---

## 15. Running Tests

```bash
cd backend
npm install
npm test                       # full suite
npm run test:concurrency       # just the concurrency test
```

Tests run against a real PostgreSQL + Redis instance (point `DATABASE_URL`
/ `REDIS_URL` at your Docker Compose services, or a local instance) — they
are integration tests, not mocks, because the entire point of this project
is that the database transaction behavior is real.

## 16. Concurrency Test

`backend/tests/concurrency.test.js` is the most important test in the
suite. It:

1. Creates a fresh store + product with a known stock level.
2. Creates N distinct customers, each with a cart containing 1 unit.
3. Fires all N checkouts **simultaneously** with `Promise.allSettled`.
4. Asserts:
   - `successful orders <= initial stock`
   - `inventory.reserved_quantity === successful orders` exactly
   - `quantity - reserved_quantity >= 0` always
   - every rejected checkout failed with `INSUFFICIENT_INVENTORY`, not a crash

Verified scenarios: **10 requests vs. 10 stock** (all succeed) and **20
requests vs. 10 stock** (exactly 10 succeed, 10 fail cleanly). Both pass
against a real PostgreSQL instance — this was run and confirmed during
development, not just written.

---

## 17. Important Design Decisions

- **One store per order.** Rather than splitting a cart across multiple
  stores, checkout looks for a single nearest store that can serve the
  whole cart. This matches the `orders.store_id` schema and avoids
  fragmented shipments; the trade-off is that a cart spanning products with
  disjoint store coverage can fail even though each item is individually
  in stock somewhere.
- **Redis never gates a reservation decision.** It only accelerates reads;
  every actual stock decision goes through a locked PostgreSQL row.
- **JWT carries only a user id.** Role/store are always re-fetched, trading
  a little latency for correctness when roles change.
- **Reservation vs. commitment are separate steps.** `reserved_quantity`
  increases at checkout; physical `quantity` only decreases when an order
  ships. This lets a cancelled-but-not-yet-shipped order release stock
  without ever having removed it from the shelf count.

## 18. Known Limitations

- No payment processing — checkout is inventory-and-order only.
- No pagination on list endpoints (`/products`, `/orders`, `/inventory`);
  fine for the seeded data volumes, would need pagination at scale.
- No email/notification system for order status changes.
- No refresh-token rotation — JWTs are long-lived (`7d`) with no revocation
  list; logging out only clears the client-side token.
- Distance is straight-line (Haversine), not real driving/delivery
  distance or delivery-time estimation.
- Frontend has no automated tests (backend testing was prioritized per the
  brief's emphasis on the concurrency-safety requirement).
