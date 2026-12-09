const productRepository = require('../repositories/productRepository');

async function getByBarcode(barcode) {
  const product = await productRepository.findByBarcode(barcode);
  return product;
}

module.exports = { getByBarcode };