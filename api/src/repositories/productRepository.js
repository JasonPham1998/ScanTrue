const pool = require('../db/pool');

async function findByBarcode(barcode) {
  const result = await pool.query(
    'SELECT barcode, name, brand, category FROM products WHERE barcode = $1',
    [barcode]
  );
  return result.rows[0] || null;
}

module.exports = { findByBarcode };