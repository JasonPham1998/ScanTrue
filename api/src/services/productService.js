const productRepository = require('../repositories/productRepository');

async function getByBarcode(barcode) {
  const product = await productRepository.findByBarcode(barcode);
  return product;
}

async function getSummaryByBarcode(barcode) {
  const product = await productRepository.findByBarcode(barcode);
  if (!product) {
    return { product: null, summary: null };
  }

  const summary = await productRepository.findSummaryByBarcode(barcode);
  return { product, summary };
}

module.exports = { getByBarcode, getSummaryByBarcode };