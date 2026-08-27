const { pool } = require('../src/db/pool');
const inventoryModel = require('../src/models/inventoryModel');
const inventoryService = require('../src/services/inventoryService');
const inventoryCacheService = require('../src/services/inventoryCacheService');
const { redisClient, connectRedis } = require('../src/db/redisClient');

let storeId;
let productId;

beforeAll(async () => {
  await connectRedis();

  const storeResult = await pool.query(
    `INSERT INTO stores (name, address, latitude, longitude)
     VALUES ('Inventory Test Store', 'Test Address', 28.6, 77.2) RETURNING id`
  );
  storeId = storeResult.rows[0].id;

  const productResult = await pool.query(
    `INSERT INTO products (name, sku, price)
     VALUES ('Inventory Test Product', $1, 50.00) RETURNING id`,
    [`SKU-INV-${Date.now()}`]
  );
  productId = productResult.rows[0].id;

  await pool.query(
    `INSERT INTO inventory (store_id, product_id, quantity, reserved_quantity)
     VALUES ($1, $2, 20, 5)`,
    [storeId, productId]
  );
});

afterAll(async () => {
  await pool.query('DELETE FROM inventory WHERE store_id = $1', [storeId]);
  await pool.query('DELETE FROM products WHERE id = $1', [productId]);
  await pool.query('DELETE FROM stores WHERE id = $1', [storeId]);
  if (redisClient.isOpen) await redisClient.quit();
  await pool.end();
});

describe('Inventory', () => {
  test('computes correct available_quantity as quantity - reserved_quantity', async () => {
    const rows = await inventoryModel.getInventoryForStore(storeId);
    const row = rows.find((r) => r.product_id === productId);
    expect(Number(row.available_quantity)).toBe(15);
  });

  test('manager can update stock quantity for their own store', async () => {
    const updated = await inventoryService.setStockQuantity({
      storeId,
      productId,
      quantity: 30,
      actingUser: { role: 'store_manager', store_id: storeId },
    });
    expect(updated.quantity).toBe(30);
    expect(updated.reserved_quantity).toBe(5);
  });

  test('manager cannot update stock for a different store', async () => {
    await expect(
      inventoryService.setStockQuantity({
        storeId,
        productId,
        quantity: 40,
        actingUser: { role: 'store_manager', store_id: storeId + 999 },
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  test('rejects setting quantity below currently reserved amount', async () => {
    await expect(
      inventoryService.setStockQuantity({
        storeId,
        productId,
        quantity: 2, // reserved is 5
        actingUser: { role: 'admin' },
      })
    ).rejects.toMatchObject({ code: 'QUANTITY_BELOW_RESERVED' });
  });

  test('cache is invalidated after a stock update and reflects fresh data', async () => {
    await inventoryCacheService.getProductAvailability(productId); // warm cache
    await inventoryService.setStockQuantity({
      storeId,
      productId,
      quantity: 50,
      actingUser: { role: 'admin' },
    });
    const fresh = await inventoryCacheService.getProductAvailability(productId);
    const row = fresh.find((r) => r.storeId === storeId);
    expect(row.quantity).toBe(50);
  });
});
