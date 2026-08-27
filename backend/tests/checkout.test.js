const { pool } = require('../src/db/pool');
const checkoutService = require('../src/services/checkoutService');

let nearStoreId;
let farStoreId;
let productId;
let userId;
let cartId;

// Near store: right at the shipping coordinate. Far store: ~200km away.
const SHIPPING_LAT = 28.6139;
const SHIPPING_LNG = 77.209;

beforeAll(async () => {
  const near = await pool.query(
    `INSERT INTO stores (name, address, latitude, longitude)
     VALUES ('Near Store', 'Addr', $1, $2) RETURNING id`,
    [SHIPPING_LAT, SHIPPING_LNG]
  );
  nearStoreId = near.rows[0].id;

  const far = await pool.query(
    `INSERT INTO stores (name, address, latitude, longitude)
     VALUES ('Far Store', 'Addr', 30.9, 75.85) RETURNING id`
  );
  farStoreId = far.rows[0].id;

  const product = await pool.query(
    `INSERT INTO products (name, sku, price) VALUES ('Checkout Test Product', $1, 200.00) RETURNING id`,
    [`SKU-CHK-${Date.now()}`]
  );
  productId = product.rows[0].id;

  const user = await pool.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ('Checkout Tester', $1, 'x', 'customer') RETURNING id`,
    [`checkout-test-${Date.now()}@example.com`]
  );
  userId = user.rows[0].id;

  const cart = await pool.query('INSERT INTO carts (user_id) VALUES ($1) RETURNING id', [userId]);
  cartId = cart.rows[0].id;
});

afterAll(async () => {
  await pool.query('DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE user_id = $1)', [userId]);
  await pool.query('DELETE FROM orders WHERE user_id = $1', [userId]);
  await pool.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);
  await pool.query('DELETE FROM carts WHERE id = $1', [cartId]);
  await pool.query('DELETE FROM users WHERE id = $1', [userId]);
  await pool.query('DELETE FROM inventory WHERE product_id = $1', [productId]);
  await pool.query('DELETE FROM products WHERE id = $1', [productId]);
  await pool.query('DELETE FROM stores WHERE id IN ($1, $2)', [nearStoreId, farStoreId]);
  await pool.end();
});

async function setCartItem(quantity) {
  await pool.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);
  await pool.query(
    'INSERT INTO cart_items (cart_id, product_id, quantity) VALUES ($1, $2, $3)',
    [cartId, productId, quantity]
  );
}

async function setInventory(storeId, quantity, reserved = 0) {
  await pool.query(
    `INSERT INTO inventory (store_id, product_id, quantity, reserved_quantity)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (store_id, product_id) DO UPDATE SET quantity = $3, reserved_quantity = $4`,
    [storeId, productId, quantity, reserved]
  );
}

describe('Checkout', () => {
  test('fails with EMPTY_CART when there is nothing in the cart', async () => {
    await pool.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);
    await expect(
      checkoutService.checkout({ userId, shippingAddress: 'x', shippingLat: SHIPPING_LAT, shippingLng: SHIPPING_LNG })
    ).rejects.toMatchObject({ code: 'EMPTY_CART' });
  });

  test('selects the nearest store that has sufficient stock, skipping a closer out-of-stock store', async () => {
    await setInventory(nearStoreId, 0); // nearest store has none
    await setInventory(farStoreId, 10); // far store has stock
    await setCartItem(2);

    const result = await checkoutService.checkout({
      userId,
      shippingAddress: 'Somewhere',
      shippingLat: SHIPPING_LAT,
      shippingLng: SHIPPING_LNG,
    });

    expect(result.store.id).toBe(farStoreId);
    expect(result.order.store_id).toBe(farStoreId);

    const inv = (await pool.query(
      'SELECT * FROM inventory WHERE store_id = $1 AND product_id = $2',
      [farStoreId, productId]
    )).rows[0];
    expect(inv.reserved_quantity).toBe(2);
  });

  test('prefers the nearest store when both have sufficient stock', async () => {
    await setInventory(nearStoreId, 10);
    await setInventory(farStoreId, 10);
    await setCartItem(1);

    const result = await checkoutService.checkout({
      userId,
      shippingAddress: 'Somewhere',
      shippingLat: SHIPPING_LAT,
      shippingLng: SHIPPING_LNG,
    });

    expect(result.store.id).toBe(nearStoreId);
  });

  test('fails with INSUFFICIENT_INVENTORY when no store has enough stock, and rolls back with no side effects', async () => {
    await setInventory(nearStoreId, 1);
    await setInventory(farStoreId, 1);
    await setCartItem(5); // more than any single store has

    const beforeNear = (await pool.query(
      'SELECT * FROM inventory WHERE store_id = $1 AND product_id = $2',
      [nearStoreId, productId]
    )).rows[0];

    await expect(
      checkoutService.checkout({
        userId,
        shippingAddress: 'Somewhere',
        shippingLat: SHIPPING_LAT,
        shippingLng: SHIPPING_LNG,
      })
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_INVENTORY' });

    const afterNear = (await pool.query(
      'SELECT * FROM inventory WHERE store_id = $1 AND product_id = $2',
      [nearStoreId, productId]
    )).rows[0];

    // Rolled back cleanly: reserved_quantity must be unchanged.
    expect(afterNear.reserved_quantity).toBe(beforeNear.reserved_quantity);
  });
});
