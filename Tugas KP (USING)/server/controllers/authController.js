const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email dan password wajib diisi.' });
    }

    const query = `
      SELECT u.id, u.name, u.email, u.password_hash, u.role_id, r.role_name, u.warehouse_id, w.warehouse_name, w.warehouse_code
      FROM users u
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN warehouses w ON u.warehouse_id = w.id
      WHERE u.email = $1
    `;
    const result = await db.query(query, [email]);

    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Email atau password salah.' });
    }

    const user = result.rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      return res.status(401).json({ message: 'Email atau password salah.' });
    }

    const token = jwt.sign(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role_id: user.role_id,
        role_name: user.role_name,
        warehouse_id: user.warehouse_id,
        warehouse_name: user.warehouse_name,
        warehouse_code: user.warehouse_code
      },
      process.env.JWT_SECRET || 'invtrack_dangau_secret_key_2026_kp',
      { expiresIn: '30d' }
    );

    res.json({
      message: 'Login berhasil',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role_id: user.role_id,
        role_name: user.role_name,
        warehouse_id: user.warehouse_id,
        warehouse_name: user.warehouse_name,
        warehouse_code: user.warehouse_code
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
  }
};

exports.getMe = async (req, res) => {
  try {
    const query = `
      SELECT u.id, u.name, u.email, u.role_id, r.role_name, u.warehouse_id, w.warehouse_name, w.warehouse_code
      FROM users u
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN warehouses w ON u.warehouse_id = w.id
      WHERE u.id = $1
    `;
    const result = await db.query(query, [req.user.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User tidak ditemukan.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
  }
};

exports.getUsers = async (req, res) => {
  try {
    const query = `
      SELECT u.id, u.name, u.email, r.role_name, w.warehouse_name, u.created_at
      FROM users u
      JOIN roles r ON u.role_id = r.id
      LEFT JOIN warehouses w ON u.warehouse_id = w.id
      ORDER BY u.id ASC
    `;
    const result = await db.query(query);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil data user.' });
  }
};
