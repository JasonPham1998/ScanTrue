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

async function findReviewsByBarcode(barcode) {
  const result = await pool.query(
    'SELECT source, title, author, rating, review_text, url, external_id, fetched_at FROM reviews WHERE barcode = $1 ORDER BY fetched_at DESC LIMIT 20',
    [barcode]
  );
  return result.rows;
}

async function saveSummary(barcode, summary, model) {
  const result = await pool.query(
    `INSERT INTO summaries (
      barcode, pros, cons, disagreement, fake_review_flag, verdict, summary_text, model
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    ON CONFLICT (barcode) DO UPDATE SET
      pros = EXCLUDED.pros,
      cons = EXCLUDED.cons,
      disagreement = EXCLUDED.disagreement,
      fake_review_flag = EXCLUDED.fake_review_flag,
      verdict = EXCLUDED.verdict,
      summary_text = EXCLUDED.summary_text,
      model = EXCLUDED.model,
      updated_at = NOW()
    RETURNING barcode, pros, cons, disagreement, fake_review_flag, verdict, summary_text, model, created_at, updated_at`,
    [
      barcode,
      summary.pros,
      summary.cons,
      summary.disagreement,
      summary.fake_review_flag,
      summary.verdict,
      summary.summary_text,
      model,
    ]
  );
  return result.rows[0] || null;
}

module.exports = {
  findByBarcode,
  findSummaryByBarcode,
  findReviewsByBarcode,
  saveSummary,
};