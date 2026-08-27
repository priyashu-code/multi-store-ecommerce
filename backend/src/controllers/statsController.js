const { query } = require('../db/pool');

async function getStats(req, res, next) {
  try {
    const [users, stores, products, orders, revenue, lowStock] = await Promise.all([
      query(`SELECT role, COUNT(*)::int AS count FROM users GROUP BY role`),
      query(`SELECT COUNT(*)::int AS count FROM stores`),
      query(`SELECT COUNT(*)::int AS count FROM products`),
      query(`SELECT status, COUNT(*)::int AS count FROM orders GROUP BY status`),
      query(`SELECT COALESCE(SUM(total_amount), 0)::float AS total FROM orders WHERE status != 'CANCELLED'`),
      query(`
        SELECT i.id, p.name AS product_name, s.name AS store_name,
               (i.quantity - i.reserved_quantity) AS available_quantity
        FROM inventory i
        JOIN products p ON p.id = i.product_id
        JOIN stores s ON s.id = i.store_id
        WHERE (i.quantity - i.reserved_quantity) <= 5
        ORDER BY available_quantity ASC
      `),
    ]);

    const usersByRole = users.rows.reduce((acc, r) => ({ ...acc, [r.role]: r.count }), {});
    const ordersByStatus = orders.rows.reduce((acc, r) => ({ ...acc, [r.status]: r.count }), {});

    res.json({
      success: true,
      data: {
        totalUsers: Object.values(usersByRole).reduce((a, b) => a + b, 0),
        usersByRole,
        totalStores: stores.rows[0].count,
        totalProducts: products.rows[0].count,
        ordersByStatus,
        totalRevenue: revenue.rows[0].total,
        lowStockItems: lowStock.rows,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getStats };
