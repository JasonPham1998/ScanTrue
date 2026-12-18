CREATE TABLE IF NOT EXISTS reviews (
  id SERIAL PRIMARY KEY,
  barcode TEXT NOT NULL REFERENCES products(barcode) ON DELETE CASCADE,
  source TEXT NOT NULL,
  title TEXT,
  author TEXT,
  rating NUMERIC(3,2),
  review_text TEXT,
  url TEXT,
  external_id TEXT,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (source, external_id)
);

CREATE INDEX IF NOT EXISTS idx_reviews_barcode ON reviews(barcode);

CREATE TABLE IF NOT EXISTS summaries (
  barcode TEXT PRIMARY KEY REFERENCES products(barcode) ON DELETE CASCADE,
  pros TEXT,
  cons TEXT,
  disagreement TEXT,
  fake_review_flag BOOLEAN NOT NULL DEFAULT FALSE,
  verdict TEXT CHECK (verdict IN ('Buy', 'Skip', 'Consider')),
  summary_text TEXT,
  model TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
