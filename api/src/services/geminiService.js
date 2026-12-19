const GEMINI_API_BASE_URL =
  'https://generativelanguage.googleapis.com/v1beta/models';
const PRIMARY_MODEL = 'gemini-2.0-flash-lite';
const FALLBACK_MODEL = 'gemini-2.0-flash';
const VALID_VERDICTS = ['Buy', 'Skip', 'Consider'];

function createPrompt(product, reviews) {
  const productDetails = {
    name: product.name,
    brand: product.brand,
    category: product.category,
    barcode: product.barcode,
  };
  const reviewSnippets = reviews.map((review) => ({
    source: review.source,
    title: review.title,
    rating: review.rating,
    review_text: review.review_text,
  }));

  return [
    'Return exactly one valid JSON object with no markdown or extra text.',
    'Include these fields: pros, cons, disagreement, fake_review_flag, verdict, summary_text.',
    'pros, cons, disagreement, and summary_text must be strings. fake_review_flag must be a boolean.',
    'verdict must be exactly Buy, Skip, or Consider.',
    'Base the summary only on the review snippets provided. Do not invent reviews or infer review opinions from product details.',
    'If no reviews are provided, say so in summary_text and set verdict to Consider.',
    `Product details: ${JSON.stringify(productDetails)}`,
    `Review snippets: ${JSON.stringify(reviewSnippets)}`,
  ].join('\n');
}

async function requestSummary(model, apiKey, prompt) {
  return fetch(
    `${GEMINI_API_BASE_URL}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    }
  );
}

async function generateSummary(product, reviews) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not set');
  }
  if (!product || typeof product !== 'object') {
    throw new Error('Product is required to generate a summary');
  }
  if (!Array.isArray(reviews)) {
    throw new Error('Reviews must be an array');
  }

  const prompt = createPrompt(product, reviews);
  let model = PRIMARY_MODEL;
  let response = await requestSummary(model, apiKey, prompt);
  if (response.status === 404) {
    model = FALLBACK_MODEL;
    response = await requestSummary(model, apiKey, prompt);
  }
  if (!response.ok) {
    throw new Error(`Gemini API request failed with status ${response.status}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || '')
    .join('')
    .trim();
  if (!text) {
    throw new Error('Gemini API returned no summary content');
  }

  let summary;
  try {
    summary = JSON.parse(text);
  } catch {
    throw new Error('Gemini API returned invalid JSON');
  }
  if (!summary || typeof summary !== 'object' || Array.isArray(summary)) {
    throw new Error('Gemini API returned an invalid summary');
  }
  if (!VALID_VERDICTS.includes(summary.verdict)) {
    throw new Error('Gemini API returned an invalid verdict');
  }
  if (typeof summary.fake_review_flag !== 'boolean') {
    throw new Error('Gemini API returned an invalid fake_review_flag');
  }

  return { ...summary, model };
}

module.exports = { generateSummary };
