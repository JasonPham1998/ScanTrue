const express = require('express');
const cors = require('cors');
const pool = require('./src/db/pool');
const productRoutes = require('./src/routes/productRoutes');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ message: 'ScanTrue API is running' });
});

app.use(productRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`ScanTrue API running on http://localhost:${PORT}`);
});

process.on('SIGINT', async () => {
    console.log('Shutting down, closing database pool...');
    await pool.end();
    process.exit(0);
  });
  
  process.on('SIGTERM', async () => {
    await pool.end();
    process.exit(0);
  });