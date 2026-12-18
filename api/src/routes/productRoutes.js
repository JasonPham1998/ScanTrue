const express = require('express');
const productController = require('../controllers/productController');

const router = express.Router();

router.get('/products/:barcode/summary', productController.getSummary);
router.get('/products/:barcode', productController.getByBarcode);

module.exports = router;