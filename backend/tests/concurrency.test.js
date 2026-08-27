/**
 * CRITICAL TEST — see README "Concurrency test" section.
 *
 * Spins up N distinct customers, each with a cart containing 1 unit
 * of the same scarce product, all pointed at the same store, and
 * fires their checkouts at PostgreSQL simultaneously via
 * Promise.all(). Verifies:
 *   - successfulOrders <= initial stock
 *   - inventory.reserved_quantity === successfulOrders (exactly)
 *   - inventory.quantity - inventory.reserved_quantity >= 0 always
 *   - every rejected checkout failed with INSUFFICIENT_INVENTORY,
 *     not a crash, a partial write, or a different error
 */
const { makePool } = require('./testDb');
const checkoutService = require('../src/services/checkoutService');
const { pool } = require('../src/db/pool');

const pool2 = makePool(); // separate pool purely for test setup/teardown queries

let storeId;
let productId;
let createdUserIds = [];

async function resetScenario(initialStock) {
  const storeResult = await pool2.query(
    `INSERT INTO stores (name, address, latitude, longitude)
     VALUES ('Concurrency Test Store', 'Test Address', 28.6139, 77.2090)
     RETURNING id`
  );
  storeId = storeResult.rows[0].id;

  const productResult = await pool2.query(
    `INSERT INTO products (name, sku, price)
     VALUES ('Concurrency Test Widget', $1, 100.00)
     RETURNING id`,
    [`SKU-CONC-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`]
  );
  productId = productResult.rows[0].id;

  await pool2.query(
    `INSERT INTO inventory (store_id, product_id, quantity, reserved_quantity)
     VALUES ($1, $2, $3, 0)`,
    [storeId, productId, initialStock]
  );
}

async function makeCustomerWithCart(index) {
  const userResult = await pool2.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, 'x', 'customer') RETURNING id`,
    [`Concurrency Tester ${index}`, `conc-test-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}@example.com`]
  );
  const userId = userResult.rows[0].id;

  const cartResult = await pool2.query(
    'INSERT INTO carts (user_id) VALUES ($1) RETURNING id',
    [userId]
  );
  const cartId = cartResult.rows[0].id;

  await pool2.query(
    'INSERT INTO cart_items (cart_id, product_id, quantity) VALUES ($1, $2, 1)',
    [cartId, productId]
  );

  return userId;
}

async function runConcurrentCheckouts(numCustomers) {
  const userIds = await Promise.all(
    Array.from({ length: numCustomers }, (_, i) => makeCustomerWithCart(i))
  );
  createdUserIds.push(...userIds);

  const results = await Promise.allSettled(
    userIds.map((userId) =>
      checkoutService.checkout({
        userId,
        shippingAddress: 'Same location as store',
        shippingLat: 28.6139,
        shippingLng: 77.209,
      })
    )
  );

  return results;
}

describe('Concurrency-safe checkout', () => {
  afterEach(async () => {
    // Clean up exactly the rows this scenario created, so repeated runs
    // don't accumulate data or collide with leftovers from other runs.
    if (createdUserIds.length) {
      await pool2.query(
        `DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE user_id = ANY($1::int[]))`,
        [createdUserIds]
      );
      await pool2.query(`DELETE FROM orders WHERE user_id = ANY($1::int[])`, [createdUserIds]);
      await pool2.query(`DELETE FROM cart_items WHERE cart_id IN (SELECT id FROM carts WHERE user_id = ANY($1::int[]))`, [createdUserIds]);
      await pool2.query(`DELETE FROM carts WHERE user_id = ANY($1::int[])`, [createdUserIds]);
      await pool2.query(`DELETE FROM users WHERE id = ANY($1::int[])`, [createdUserIds]);
      createdUserIds = [];
    }
    await pool2.query('DELETE FROM inventory WHERE store_id = $1', [storeId]);
    await pool2.query('DELETE FROM products WHERE id = $1', [productId]);
    await pool2.query('DELETE FROM stores WHERE id = $1', [storeId]);
  });

  afterAll(async () => {
    await pool2.end();
    await pool.end();
  });

  test('10 customers, stock 10 -> at most 10 succeed, inventory never negative', async () => {
    await resetScenario(10);
    const results = await runConcurrentCheckouts(10);

    const successes = results.filter((r) => r.status === 'fulfilled');
    const failures = results.filter((r) => r.status === 'rejected');

    expect(successes.length).toBeLessThanOrEqual(10);
    expect(successes.length + failures.length).toBe(10);

    const invRow = (await pool2.query(
      'SELECT * FROM inventory WHERE store_id = $1 AND product_id = $2',
      [storeId, productId]
    )).rows[0];

    expect(invRow.reserved_quantity).toBe(successes.length);
    expect(invRow.quantity - invRow.reserved_quantity).toBeGreaterThanOrEqual(0);
    expect(invRow.reserved_quantity).toBeLessThanOrEqual(invRow.quantity);
  }, 30000);

  test('20 customers, stock 10 -> exactly 10 succeed, 10 fail with INSUFFICIENT_INVENTORY, no oversell', async () => {
    await resetScenario(10);
    const results = await runConcurrentCheckouts(20);

    const successes = results.filter((r) => r.status === 'fulfilled');
    const failures = results.filter((r) => r.status === 'rejected');

    expect(successes.length).toBe(10);
    expect(failures.length).toBe(10);

    for (const failure of failures) {
      expect(failure.reason.code).toBe('INSUFFICIENT_INVENTORY');
    }

    const invRow = (await pool2.query(
      'SELECT * FROM inventory WHERE store_id = $1 AND product_id = $2',
      [storeId, productId]
    )).rows[0];

    expect(invRow.quantity).toBe(10);
    expect(invRow.reserved_quantity).toBe(10);
    expect(invRow.quantity - invRow.reserved_quantity).toBe(0);

    // Exactly 10 orders were actually created for this product.
    const orderCount = (await pool2.query(
      `SELECT COUNT(*)::int AS count FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE oi.product_id = $1`,
      [productId]
    )).rows[0].count;
    expect(orderCount).toBe(10);
  }, 30000);
});
