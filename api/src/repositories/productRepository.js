const pool = require('../db/pool');

async function findByBarcode(barcode) {
  const result = await pool.query(
    'SELECT barcode, name, brand, category FROM products WHERE barcode = $1',
    [barcode]
  );
  return result.rows[0] || null;
}

async function findSummaryByBarcode(barcode) {
  const result = await pool.query(
    'SELECT barcode, pros, cons, disagreement, fake_review_flag, verdict, summary_text, model, created_at, updated_at FROM summaries WHERE barcode = $1',
    [barcode]
  );
  return result.rows[0] || null;
}

module.exports = { findByBarcode, findSummaryByBarcode };