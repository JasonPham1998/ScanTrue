const fs = require('fs');
const readline = require('readline');
const zlib = require('zlib');

const OUTPUT_COLUMNS = [
  'barcode',
  'parent_asin',
  'title',
  'store',
  'average_rating',
  'rating_number',
  'main_category',
];

function getUpc(record) {
  let details = record.details;
  if (typeof details === 'string') {
    try {
      details = JSON.parse(details);
    } catch {
      return null;
    }
  }
  if (!details || typeof details !== 'object' || Array.isArray(details)) {
    return null;
  }

  const upcKey = Object.keys(details).find(
    (key) => key.toLowerCase() === 'upc'
  );
  if (!upcKey || details[upcKey] === null || details[upcKey] === undefined) {
    return null;
  }

  const barcode = String(details[upcKey]);
  const upcDigits = barcode.replace(/\D/g, '');
  return upcDigits.length === 12 ? { barcode, upcDigits } : null;
}

function csvEscape(value) {
  const text =
    value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

async function main() {
  const [metaPath, outputPath] = process.argv.slice(2);
  if (!metaPath || !outputPath) {
    throw new Error(
      'Usage: node scripts/extractDemoCandidates.js <meta-file.jsonl> <output-candidates.csv>'
    );
  }

  const candidates = [];
  let recordsScanned = 0;
  const fileStream = fs.createReadStream(metaPath);
  let inputStream = fileStream;
  if (metaPath.toLowerCase().endsWith('.gz')) {
    const gunzip = zlib.createGunzip();
    fileStream.on('error', (error) => gunzip.destroy(error));
    inputStream = fileStream.pipe(gunzip);
  }
  const lines = readline.createInterface({
    input: inputStream,
    crlfDelay: Infinity,
  });

  let lineNumber = 0;
  for await (const line of lines) {
    lineNumber += 1;
    if (!line.trim()) {
      continue;
    }

    let record;
    try {
      record = JSON.parse(line);
    } catch (error) {
      throw new Error(
        `Invalid JSON in meta file at line ${lineNumber}: ${error.message}`
      );
    }
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
      throw new Error(`Meta record at line ${lineNumber} is not an object`);
    }
    recordsScanned += 1;

    const upc = getUpc(record);
    const parentAsin =
      typeof record.parent_asin === 'string'
        ? record.parent_asin.trim()
        : '';
    const title = typeof record.title === 'string' ? record.title.trim() : '';
    const averageRating = Number(record.average_rating);
    const ratingNumber = Number(record.rating_number);
    if (
      !upc ||
      !parentAsin ||
      !title ||
      !Number.isFinite(ratingNumber) ||
      ratingNumber < 100 ||
      !Number.isFinite(averageRating) ||
      averageRating < 3 ||
      averageRating > 5
    ) {
      continue;
    }

    candidates.push({
      barcode: upc.barcode,
      upcDigits: upc.upcDigits,
      parent_asin: record.parent_asin,
      parentAsinKey: parentAsin.toUpperCase(),
      title: record.title,
      store: record.store,
      average_rating: record.average_rating,
      rating_number: ratingNumber,
      main_category: record.main_category,
    });
  }

  candidates.sort((a, b) => b.rating_number - a.rating_number);
  const seenUpcs = new Set();
  const seenParentAsins = new Set();
  const uniqueCandidates = [];
  for (const candidate of candidates) {
    if (
      seenUpcs.has(candidate.upcDigits) ||
      seenParentAsins.has(candidate.parentAsinKey)
    ) {
      continue;
    }
    seenUpcs.add(candidate.upcDigits);
    seenParentAsins.add(candidate.parentAsinKey);
    uniqueCandidates.push(candidate);
  }

  const outputCandidates = uniqueCandidates.slice(0, 100);
  const rows = [
    OUTPUT_COLUMNS.join(','),
    ...outputCandidates.map((candidate) =>
      OUTPUT_COLUMNS.map((column) => csvEscape(candidate[column])).join(',')
    ),
  ];
  fs.writeFileSync(outputPath, `${rows.join('\n')}\n`, 'utf8');

  console.log(`Records scanned: ${recordsScanned}`);
  console.log(`Candidates kept after deduplication: ${uniqueCandidates.length}`);
  console.log(`Candidates written: ${outputCandidates.length}`);
  console.log('Top 20 titles by rating_number:');
  for (const candidate of outputCandidates.slice(0, 20)) {
    console.log(`${candidate.rating_number}: ${candidate.title}`);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
