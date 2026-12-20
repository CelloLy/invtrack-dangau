const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const apiRoutes = require('./routes/api');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Routes
app.use('/api', apiRoutes);

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'InvTrack Pro API Server is running.' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err.stack);
  res.status(500).json({ message: 'Terjadi kesalahan sistem internal.' });
});

const syncSequences = async () => {
  const db = require('./config/db');
  const tables = ['purchase_orders', 'purchase_requests', 'goods_receipts', 'goods_issues', 'items', 'users', 'suppliers'];
  for (const t of tables) {
    try {
      await db.query(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), COALESCE((SELECT MAX(id) FROM ${t}), 1))`);
    } catch (e) {}
  }
};

app.listen(PORT, async () => {
  await syncSequences();
  console.log(`====================================================`);
  console.log(` InvTrack Pro Server Running on http://localhost:${PORT}`);
  console.log(` Connected Database: PostgreSQL (${process.env.DB_NAME || 'invtrack_dangau'})`);
  console.log(`====================================================`);
});
