const db = require('../config/db');

exports.getGoodsReceipts = async (req, res) => {
  try {
    const { warehouse_id, supplier_id, search } = req.query;

    let query = `
      SELECT 
        gr.id, gr.gr_number, gr.receipt_date, gr.notes, gr.attachment_url, gr.created_at,
        gr.warehouse_id, w.warehouse_code, w.warehouse_name,
        gr.supplier_id, s.supplier_name,
        gr.po_id, po.po_number,
        u.name as created_by_name,
        (
          SELECT json_agg(json_build_object(
            'id', gri.id,
            'item_id', gri.item_id,
            'item_name', i.item_name,
            'sku', i.sku,
            'quantity', gri.quantity,
            'unit_name', gri.unit_name
          ))
          FROM goods_receipt_items gri
          JOIN items i ON gri.item_id = i.id
          WHERE gri.goods_receipt_id = gr.id
        ) as items
      FROM goods_receipts gr
      JOIN warehouses w ON gr.warehouse_id = w.id
      LEFT JOIN suppliers s ON gr.supplier_id = s.id
      LEFT JOIN purchase_orders po ON gr.po_id = po.id
      JOIN users u ON gr.created_by = u.id
    `;

    const whereClauses = [];
    const params = [];

    if (warehouse_id) {
      params.push(warehouse_id);
      whereClauses.push(`gr.warehouse_id = $${params.length}`);
    }

    if (supplier_id) {
      params.push(supplier_id);
      whereClauses.push(`gr.supplier_id = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      whereClauses.push(`(gr.gr_number ILIKE $${params.length} OR po.po_number ILIKE $${params.length})`);
    }

    if (whereClauses.length > 0) {
      query += ` WHERE ` + whereClauses.join(' AND ');
    }

    query += ` ORDER BY gr.id DESC`;

    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Error getGoodsReceipts:', err);
    res.status(500).json({ message: 'Gagal mengambil data penerimaan barang.' });
  }
};

exports.getGoodsReceiptById = async (req, res) => {
  try {
    const { id } = req.params;
    const query = `
      SELECT 
        gr.id, gr.gr_number, gr.receipt_date, gr.notes, gr.attachment_url, gr.created_at,
        gr.warehouse_id, w.warehouse_code, w.warehouse_name,
        gr.supplier_id, s.supplier_name, s.contact as supplier_contact,
        gr.po_id, po.po_number,
        u.name as created_by_name
      FROM goods_receipts gr
      JOIN warehouses w ON gr.warehouse_id = w.id
      LEFT JOIN suppliers s ON gr.supplier_id = s.id
      LEFT JOIN purchase_orders po ON gr.po_id = po.id
      JOIN users u ON gr.created_by = u.id
      WHERE gr.id = $1
    `;
    const grRes = await db.query(query, [id]);
    if (grRes.rows.length === 0) {
      return res.status(404).json({ message: 'Transaksi Penerimaan Barang tidak ditemukan.' });
    }

    const itemsQuery = `
      SELECT gri.id, gri.item_id, i.sku, i.item_name, gri.quantity, gri.unit_name
      FROM goods_receipt_items gri
      JOIN items i ON gri.item_id = i.id
      WHERE gri.goods_receipt_id = $1
    `;
    const itemsRes = await db.query(itemsQuery, [id]);

    res.json({
      ...grRes.rows[0],
      items: itemsRes.rows
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil detail penerimaan barang.' });
  }
};

exports.createGoodsReceipt = async (req, res) => {
  const client = await db.getClient();
  try {
    const { po_id, supplier_id, warehouse_id, notes, items, attachment_url, receipt_date } = req.body;

    if (!warehouse_id || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Gudang tujuan dan minimal 1 barang wajib diisi.' });
    }

    await client.query('BEGIN');

    // Generate Transaction Number (GR-YYYYMMDD-XXXX)
    const countRes = await client.query(`SELECT COUNT(*) FROM goods_receipts`);
    const nextId = parseInt(countRes.rows[0].count, 10) + 1;
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const gr_number = `GR-${dateStr}-${String(nextId).padStart(4, '0')}`;

    // 1. Insert goods_receipts header
    const grQuery = `
      INSERT INTO goods_receipts (gr_number, po_id, supplier_id, warehouse_id, notes, created_by, attachment_url, receipt_date)
      VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8, CURRENT_TIMESTAMP))
      RETURNING *
    `;
    const grRes = await client.query(grQuery, [
      gr_number,
      po_id || null,
      supplier_id || null,
      warehouse_id,
      notes || 'Penerimaan Barang Masuk',
      req.user.id,
      attachment_url || null,
      receipt_date || null
    ]);
    const gr = grRes.rows[0];

    const insertedItemsSummary = [];

    // Check if PO was already credited via PR Fast Restock
    let alreadyCredited = false;
    if (po_id) {
      const poCheck = await client.query(`SELECT purchase_request_id FROM purchase_orders WHERE id = $1`, [po_id]);
      if (poCheck.rows.length > 0 && poCheck.rows[0].purchase_request_id) {
        const prCheck = await client.query(`SELECT pr_number FROM purchase_requests WHERE id = $1`, [poCheck.rows[0].purchase_request_id]);
        if (prCheck.rows.length > 0) {
          const movCheck = await client.query(
            `SELECT id FROM inventory_movements WHERE reference_id = $1 AND transaction_type = 'IN' LIMIT 1`,
            [prCheck.rows[0].pr_number]
          );
          if (movCheck.rows.length > 0) {
            alreadyCredited = true;
          }
        }
      }
    }

    // Process each item in the goods receipt
    for (const itemObj of items) {
      const { item_id, quantity } = itemObj;
      const qty = parseFloat(quantity);
      if (!item_id || isNaN(qty) || qty <= 0) {
        throw new Error('Jumlah barang (quantity) harus lebih besar dari 0.');
      }

      // Fetch item unit
      const itemInfo = await client.query(
        `SELECT i.item_name, i.sku, u.unit_name FROM items i JOIN units u ON i.unit_id = u.id WHERE i.id = $1`,
        [item_id]
      );
      if (itemInfo.rows.length === 0) {
        throw new Error(`Barang dengan ID ${item_id} tidak ditemukan.`);
      }
      const { item_name, sku, unit_name } = itemInfo.rows[0];

      // 2. Insert goods_receipt_items
      await client.query(
        `INSERT INTO goods_receipt_items (goods_receipt_id, item_id, quantity, unit_name) VALUES ($1, $2, $3, $4)`,
        [gr.id, item_id, qty, unit_name]
      );

      // 3. Get current stock & Update inventory current_stock (+) only if not already credited
      const invCheck = await client.query(
        `SELECT current_stock FROM inventory WHERE item_id = $1 AND warehouse_id = $2 FOR UPDATE`,
        [item_id, warehouse_id]
      );

      let stockBefore = 0;
      if (invCheck.rows.length > 0) {
        stockBefore = parseFloat(invCheck.rows[0].current_stock);
        if (!alreadyCredited) {
          await client.query(
            `UPDATE inventory SET current_stock = current_stock + $1, updated_at = CURRENT_TIMESTAMP WHERE item_id = $2 AND warehouse_id = $3`,
            [qty, item_id, warehouse_id]
          );
        }
      } else {
        await client.query(
          `INSERT INTO inventory (item_id, warehouse_id, current_stock) VALUES ($1, $2, $3)`,
          [item_id, warehouse_id, alreadyCredited ? 0 : qty]
        );
      }

      const stockAfter = alreadyCredited ? stockBefore : stockBefore + qty;

      // 4. Insert inventory_movements
      await client.query(
        `INSERT INTO inventory_movements (item_id, warehouse_id, transaction_type, reference_id, quantity, stock_before, stock_after, created_by, notes)
         VALUES ($1, $2, 'IN', $3, $4, $5, $6, $7, $8)`,
        [item_id, warehouse_id, gr_number, qty, stockBefore, stockAfter, req.user.id, alreadyCredited ? `Konfirmasi Kedatangan Fisik ${gr_number}` : `Penerimaan Barang ${gr_number}`]
      );

      insertedItemsSummary.push(`${item_name} (+${qty} ${unit_name})`);
    }

    // If PO linked, update PO status to 'Diterima'
    if (po_id) {
      await client.query(`UPDATE purchase_orders SET status = 'Diterima' WHERE id = $1`, [po_id]);
    }

    // 5. Insert activity_logs
    await client.query(
      `INSERT INTO activity_logs (user_id, activity_type, description, reference_id) VALUES ($1, $2, $3, $4)`,
      [
        req.user.id,
        'GOODS_RECEIPT',
        `${req.user.name} mencatat Penerimaan Barang Masuk ${gr_number}: ${insertedItemsSummary.join(', ')}`,
        gr_number
      ]
    );

    await client.query('COMMIT');
    res.status(201).json({
      message: 'Barang Masuk berhasil disimpan dan stok otomatis diperbarui.',
      goods_receipt: gr
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error createGoodsReceipt:', err);
    res.status(400).json({ message: err.message || 'Gagal menyimpan Penerimaan Barang.' });
  } finally {
    client.release();
  }
};
