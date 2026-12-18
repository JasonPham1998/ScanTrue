const productService = require('../services/productService');

async function getByBarcode(req, res) {
  try {
    const barcode = req.params.barcode;
    if (!barcode) {
      return res.status(400).json({ error: 'Barcode is required' });
    }
    const product = await productService.getByBarcode(barcode);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    return res.json({ product });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
}

async function getSummary(req, res) {
  try {
    const barcode = req.params.barcode;
    if (!barcode) {
      return res.status(400).json({ error: 'Barcode is required' });
    }
    const result = await productService.getSummaryByBarcode(barcode);
    if (!result.product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    return res.status(200).json({
      product: result.product,
      summary: result.summary,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
}

module.exports = { getByBarcode, getSummary };