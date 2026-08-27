const { query } = require('../db/pool');

async function listProducts({ search } = {}) {
  if (search) {
    const result = await query(
      `SELECT * FROM products
       WHERE name ILIKE $1 OR sku ILIKE $1 OR description ILIKE $1
       ORDER BY id`,
      [`%${search}%`]
    );
    return result.rows;
  }
  const result = await query('SELECT * FROM products ORDER BY id');
  return result.rows;
}

async function getProductById(id) {
  const result = await query('SELECT * FROM products WHERE id = $1', [id]);
  return result.rows[0] || null;
}

async function createProduct({ name, description, sku, price, imageUrl }) {
  const result = await query(
    `INSERT INTO products (name, description, sku, price, image_url)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [name, description, sku, price, imageUrl]
  );
  return result.rows[0];
}

async function updateProduct(id, { name, description, price, imageUrl }) {
  const result = await query(
    `UPDATE products SET
       name = COALESCE($2, name),
       description = COALESCE($3, description),
       price = COALESCE($4, price),
       image_url = COALESCE($5, image_url)
     WHERE id = $1
     RETURNING *`,
    [id, name, description, price, imageUrl]
  );
  return result.rows[0] || null;
}

async function deleteProduct(id) {
  const result = await query('DELETE FROM products WHERE id = $1 RETURNING id', [id]);
  return result.rows[0] || null;
}

module.exports = { listProducts, getProductById, createProduct, updateProduct, deleteProduct };
