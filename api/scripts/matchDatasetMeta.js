const fs = require('fs');
const readline = require('readline');
const zlib = require('zlib');

const Q_TIPS = { barcode: '065656913500', name: 'Q-tips' };
const OUTPUT_COLUMNS = [
  'barcode',
  'product_name',
  'parent_asin',
  'asin',
  'title',
  'store',
  'average_rating',
  'rating_number',
  'matched_upc',
];

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const character = text[i];
    if (inQuotes) {
      if (character === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (character === '"') {
        inQuotes = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      inQuotes = true;
    } else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\n' || character === '\r') {
      row.push(field);
      if (row.some((value) => value.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
      if (character === '\r' && text[i + 1] === '\n') {
        i += 1;
      }
    } else {
      field += character;
    }
  }

  if (inQuotes) {
    throw new Error('Products CSV contains an unterminated quoted field');
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((value) => value.length > 0)) {
      rows.push(row);
    }
  }
  if (rows.length === 0) {
    throw new Error('Products CSV is empty');
  }

  const headers = rows.shift().map((header, index) => {
    const normalized = header.trim().toLowerCase();
    return index === 0 ? normalized.replace(/^\uFEFF/, '') : normalized;
  });
  const barcodeIndex = headers.indexOf('barcode');
  const nameIndex = headers.indexOf('name');
  if (barcodeIndex === -1 || nameIndex === -1) {
    throw new Error('Products CSV must contain barcode and name columns');
  }

  const productsByBarcode = new Map();
  rows.forEach((values, index) => {
    const barcode = (values[barcodeIndex] || '').trim();
    if (!barcode) {
      throw new Error(`Products CSV row ${index + 2} has no barcode`);
    }
    if (!productsByBarcode.has(barcode)) {
      productsByBarcode.set(barcode, {
        barcode,
        name: values[nameIndex] || '',
      });
    }
  });

  if (!productsByBarcode.has(Q_TIPS.barcode)) {
    productsByBarcode.set(Q_TIPS.barcode, Q_TIPS);
  }
  return Array.from(productsByBarcode.values());
}

function normalizeBarcode(value) {
  const barcode = String(value ?? '').trim();
  return barcode ? barcode.replace(/^0+/, '') || '0' : '';
}

function splitUpcValue(value) {
  if (Array.isArray(value)) {
    return value.flatMap(splitUpcValue);
  }
  if (value && typeof value === 'object') {
    return Object.values(value).flatMap(splitUpcValue);
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value).split(/[,\s]+/).filter(Boolean);
  }
  return [];
}

function extractUpcValues(details) {
  if (typeof details === 'string') {
    try {
      return extractUpcValues(JSON.parse(details));
    } catch {
      const match = details.match(/\bUPCs?\b\s*[:=]\s*["']?([\d,\s]+)/i);
      return match ? match[1].trim().split(/[,\s]+/).filter(Boolean) : [];
    }
  }
  if (Array.isArray(details)) {
    return details.flatMap(extractUpcValues);
  }
  if (!details || typeof details !== 'object') {
    return [];
  }

  const upcs = [];
  for (const [key, value] of Object.entries(details)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, '');
    if (
      normalizedKey === 'upc' ||
      normalizedKey === 'upcs' ||
      normalizedKey === 'universalproductcode'
    ) {
      upcs.push(...splitUpcValue(value));
    } else if (value && typeof value === 'object') {
      upcs.push(...extractUpcValues(value));
    }
  }
  return upcs;
}

function csvEscape(value) {
  const text =
    value === null || value === undefined
      ? ''
      : typeof value === 'object'
        ? JSON.stringify(value)
        : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

async function main() {
  const [metaPath, productsPath, outputPath] = process.argv.slice(2);
  if (!metaPath || !productsPath || !outputPath) {
    throw new Error(
      'Usage: node scripts/matchDatasetMeta.js <meta-file.jsonl.gz> <products.csv> <output-mapping.csv>'
    );
  }

  const products = parseCsv(fs.readFileSync(productsPath, 'utf8'));
  const productsByNormalizedBarcode = new Map();
  for (const product of products) {
    const normalizedBarcode = normalizeBarcode(product.barcode);
    const matches = productsByNormalizedBarcode.get(normalizedBarcode) || [];
    matches.push(product);
    productsByNormalizedBarcode.set(normalizedBarcode, matches);
  }

  const output = fs.createWriteStream(outputPath, { encoding: 'utf8' });
  let outputError = null;
  output.on('error', (error) => {
    outputError = error;
  });

  async function writeOutput(text) {
    if (outputError) {
      throw outputError;
    }
    if (!output.write(text)) {
      await new Promise((resolve, reject) => {
        output.once('drain', resolve);
        output.once('error', reject);
      });
    }
    if (outputError) {
      throw outputError;
    }
  }

  let recordsScanned = 0;
  let matchesFound = 0;
  const matchedBarcodes = new Set();
  const header = `${OUTPUT_COLUMNS.join(',')}\n`;

  try {
    await writeOutput(header);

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
      const seenMatches = new Set();
      for (const matchedUpc of new Set(extractUpcValues(record.details))) {
        const normalizedUpc = normalizeBarcode(matchedUpc);
        const matchingProducts =
          productsByNormalizedBarcode.get(normalizedUpc) || [];
        for (const product of matchingProducts) {
          const matchKey = `${product.barcode}\0${normalizedUpc}`;
          if (seenMatches.has(matchKey)) {
            continue;
          }
          seenMatches.add(matchKey);

          const values = [
            product.barcode,
            product.name,
            record.parent_asin,
            record.asin,
            record.title,
            record.store,
            record.average_rating,
            record.rating_number,
            matchedUpc,
          ];
          await writeOutput(`${values.map(csvEscape).join(',')}\n`);
          matchesFound += 1;
          matchedBarcodes.add(product.barcode);
        }
      }
    }

    await new Promise((resolve, reject) => {
      if (outputError) {
        reject(outputError);
        return;
      }
      output.once('error', reject);
      output.end(resolve);
    });
  } catch (error) {
    output.destroy();
    throw error;
  }

  const unmatchedBarcodes = products
    .map((product) => product.barcode)
    .filter((barcode) => !matchedBarcodes.has(barcode));
  console.log(`Meta records scanned: ${recordsScanned}`);
  console.log(`Matches found: ${matchesFound}`);
  console.log(
    `Matched barcodes: ${matchedBarcodes.size ? [...matchedBarcodes].join(', ') : '(none)'}`
  );
  console.log(
    `Candidate barcodes with zero matches: ${unmatchedBarcodes.length ? unmatchedBarcodes.join(', ') : '(none)'}`
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
