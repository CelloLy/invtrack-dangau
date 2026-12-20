const db = require('../config/db');

exports.getItems = async (req, res) => {
  try {
    const { category, warehouse_id, search } = req.query;

    let query = `
      SELECT 
        i.id, i.sku, i.item_name, i.category_id, c.category_name,
        i.unit_id, u.unit_name, i.minimum_stock, i.critical_stock,
        i.unit_price, i.status, i.expiry_date, i.created_at,
        COALESCE(SUM(inv.current_stock), 0) as total_stock
      FROM items i
      JOIN categories c ON i.category_id = c.id
      JOIN units u ON i.unit_id = u.id
      LEFT JOIN inventory inv ON i.id = inv.item_id
    `;

    const whereClauses = [];
    const params = [];

    if (category) {
      params.push(category);
      whereClauses.push(`c.category_name = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      whereClauses.push(`(i.item_name ILIKE $${params.length} OR i.sku ILIKE $${params.length})`);
    }

    if (whereClauses.length > 0) {
      query += ` WHERE ` + whereClauses.join(' AND ');
    }

    query += ` GROUP BY i.id, c.category_name, u.unit_name ORDER BY i.id ASC`;

    const result = await db.query(query, params);

    // If warehouse_id filter specified, fetch stock for specific warehouse
    if (warehouse_id) {
      const whStockQuery = `
        SELECT item_id, current_stock FROM inventory WHERE warehouse_id = $1
      `;
      const whStockRes = await db.query(whStockQuery, [warehouse_id]);
      const whStockMap = {};
      whStockRes.rows.forEach(row => {
        whStockMap[row.item_id] = parseFloat(row.current_stock);
      });

      const itemsWithWhStock = result.rows.map(item => ({
        ...item,
        warehouse_stock: whStockMap[item.id] !== undefined ? whStockMap[item.id] : 0
      }));
      return res.json(itemsWithWhStock);
    }

    res.json(result.rows);
  } catch (err) {
    console.error('Error getItems:', err);
    res.status(500).json({ message: 'Gagal mengambil data barang.' });
  }
};

exports.getItemById = async (req, res) => {
  try {
    const { id } = req.params;
    const itemQuery = `
      SELECT i.*, c.category_name, u.unit_name
      FROM items i
      JOIN categories c ON i.category_id = c.id
      JOIN units u ON i.unit_id = u.id
      WHERE i.id = $1
    `;
    const itemRes = await db.query(itemQuery, [id]);
    if (itemRes.rows.length === 0) {
      return res.status(404).json({ message: 'Barang tidak ditemukan.' });
    }

    const inventoryQuery = `
      SELECT inv.id, inv.warehouse_id, w.warehouse_code, w.warehouse_name, inv.current_stock
      FROM inventory inv
      JOIN warehouses w ON inv.warehouse_id = w.id
      WHERE inv.item_id = $1
      ORDER BY w.id ASC
    `;
    const invRes = await db.query(inventoryQuery, [id]);

    res.json({
      ...itemRes.rows[0],
      stocks: invRes.rows
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil detail barang.' });
  }
};

exports.createItem = async (req, res) => {
  const client = await db.getClient();
  try {
    const { sku, item_name, category_id, unit_id, minimum_stock, critical_stock, unit_price, expiry_date } = req.body;

    if (!sku || !item_name || !category_id || !unit_id) {
      return res.status(400).json({ message: 'SKU, nama barang, kategori, dan satuan wajib diisi.' });
    }

    await client.query('BEGIN');

    const insertItemQuery = `
      INSERT INTO items (sku, item_name, category_id, unit_id, minimum_stock, critical_stock, unit_price, expiry_date)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    const itemRes = await client.query(insertItemQuery, [
      sku.toUpperCase(),
      item_name,
      category_id,
      unit_id,
      minimum_stock || 10,
      critical_stock || 5,
      unit_price || 0,
      expiry_date || null
    ]);

    const newItem = itemRes.rows[0];

    // Auto-create inventory records for all active warehouses
    const warehousesRes = await client.query(`SELECT id FROM warehouses WHERE status = 'Active'`);
    for (const wh of warehousesRes.rows) {
      await client.query(
        `INSERT INTO inventory (item_id, warehouse_id, current_stock) VALUES ($1, $2, 0) ON CONFLICT DO NOTHING`,
        [newItem.id, wh.id]
      );
    }

    // Log Activity
    await client.query(
      `INSERT INTO activity_logs (user_id, activity_type, description, reference_id) VALUES ($1, $2, $3, $4)`,
      [req.user.id, 'CREATE_ITEM', `Menambahkan barang baru: ${newItem.item_name} (${newItem.sku})`, newItem.sku]
    );

    await client.query('COMMIT');
    res.status(201).json({ message: 'Barang berhasil ditambahkan', item: newItem });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(400).json({ message: 'SKU barang sudah digunakan.' });
    }
    console.error('Error createItem:', err);
    res.status(500).json({ message: 'Gagal menambahkan barang.' });
  } finally {
    client.release();
  }
};

exports.updateItem = async (req, res) => {
  try {
    const { id } = req.params;
    const { sku, item_name, category_id, unit_id, minimum_stock, critical_stock, unit_price, status, expiry_date } = req.body;

    const updateQuery = `
      UPDATE items
      SET sku = COALESCE($1, sku),
          item_name = COALESCE($2, item_name),
          category_id = COALESCE($3, category_id),
          unit_id = COALESCE($4, unit_id),
          minimum_stock = COALESCE($5, minimum_stock),
          critical_stock = COALESCE($6, critical_stock),
          unit_price = COALESCE($7, unit_price),
          status = COALESCE($8, status),
          expiry_date = COALESCE($9, expiry_date)
      WHERE id = $10
      RETURNING *
    `;
    const result = await db.query(updateQuery, [
      sku ? sku.toUpperCase() : null,
      item_name,
      category_id,
      unit_id,
      minimum_stock,
      critical_stock,
      unit_price,
      status,
      expiry_date !== undefined ? expiry_date : null,
      id
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Barang tidak ditemukan.' });
    }

    res.json({ message: 'Data barang berhasil diperbarui', item: result.rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memperbarui data barang.' });
  }
};

exports.deleteItem = async (req, res) => {
  try {
    const { id } = req.params;
    const deleteQuery = `DELETE FROM items WHERE id = $1 RETURNING *`;
    const result = await db.query(deleteQuery, [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Barang tidak ditemukan.' });
    }
    res.json({ message: 'Barang berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ message: 'Gagal menghapus barang (terdapat transaksi terkait).' });
  }
};

exports.getCategories = async (req, res) => {
  try {
    const result = await db.query(`SELECT * FROM categories ORDER BY id ASC`);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil kategori.' });
  }
};

exports.getUnits = async (req, res) => {
  try {
    const result = await db.query(`SELECT * FROM units ORDER BY id ASC`);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil satuan.' });
  }
};
