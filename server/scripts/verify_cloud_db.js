const { Pool } = require('../node_modules/pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres.oiybpwrkeyjvottewpnh:DangauKubuRaya2026!@aws-1-ap-southeast-2.pooler.supabase.com:6543/postgres',
  ssl: { rejectUnauthorized: false }
});

async function main() {
  console.log('--- 1. CHECKING SEQUENCES & FIXING IF NEEDED ---');
  const tables = [
    'purchase_orders',
    'purchase_order_items',
    'purchase_requests',
    'purchase_request_items',
    'goods_receipts',
    'goods_receipt_items',
    'goods_issues',
    'goods_issue_items',
    'items',
    'users',
    'suppliers',
    'stock_opnames',
    'stock_opname_items',
    'notifications',
    'role_visibilities',
    'inventory_movements',
    'inventory'
  ];

  for (const t of tables) {
    try {
      const maxRes = await pool.query('SELECT COALESCE(MAX(id), 0) as max_id FROM ' + t);
      const maxId = parseInt(maxRes.rows[0].max_id, 10);
      const nextVal = maxId > 0 ? maxId + 1 : 1;
      const seqName = `${t}_id_seq`;
      
      try {
        await pool.query(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), ${nextVal}, false)`);
        console.log(`[OK] Table ${t}: max_id=${maxId}, synced sequence to ${nextVal}`);
      } catch (seqErr) {
        // try direct seq name
        try {
          await pool.query(`SELECT setval('${seqName}', ${nextVal}, false)`);
          console.log(`[OK] Table ${t}: max_id=${maxId}, synced ${seqName} to ${nextVal}`);
        } catch (e2) {
          console.log(`[INFO] Table ${t}: no sequence or serial id (${e2.message})`);
        }
      }
    } catch (err) {
      console.log(`[ERR] Table ${t}: ${err.message}`);
    }
  }

  console.log('\n--- 2. VERIFYING ROLE VISIBILITIES TABLE ---');
  try {
    const rolesRes = await pool.query('SELECT * FROM role_visibilities');
    console.log(`Role visibilities rows count: ${rolesRes.rows.length}`);
    if (rolesRes.rows.length === 0) {
      console.log('Inserting default role visibilities...');
      await pool.query(`
        INSERT INTO role_visibilities (role_id, can_barang_masuk, can_barang_keluar, can_permintaan_pembelian, can_pesanan_pembelian, can_stok_opname)
        VALUES 
          (1, true, true, true, true, true),
          (2, true, true, false, true, true),
          (3, true, true, true, false, true)
        ON CONFLICT (role_id) DO NOTHING;
      `);
      console.log('[OK] Default role visibilities seeded.');
    } else {
      console.log('[OK] Role visibilities already exist:');
      console.table(rolesRes.rows);
    }
  } catch (err) {
    console.log('[ERR] Role visibilities check:', err.message);
  }

  console.log('\n--- 3. VERIFYING STOCK DATA INTEGRITY ---');
  const itemsCount = await pool.query('SELECT count(*) FROM items');
  const invCount = await pool.query('SELECT count(*), sum(current_stock) as total_stock FROM inventory');
  const whCount = await pool.query('SELECT count(*) FROM warehouses');
  console.log(`Warehouses count: ${whCount.rows[0].count}`);
  console.log(`Total Master Items: ${itemsCount.rows[0].count}`);
  console.log(`Total Inventory Records: ${invCount.rows[0].count}, Total Physical Quantity: ${invCount.rows[0].total_stock}`);

  console.log('\n--- 4. VERIFYING NOTIFICATIONS & TRANSACTIONS ---');
  const prCount = await pool.query('SELECT count(*) FROM purchase_requests');
  const poCount = await pool.query('SELECT count(*) FROM purchase_orders');
  const grCount = await pool.query('SELECT count(*) FROM goods_receipts');
  const giCount = await pool.query('SELECT count(*) FROM goods_issues');
  const opnameCount = await pool.query('SELECT count(*) FROM stock_opnames');
  console.log(`Purchase Requests: ${prCount.rows[0].count}`);
  console.log(`Purchase Orders: ${poCount.rows[0].count}`);
  console.log(`Goods Receipts (Barang Masuk): ${grCount.rows[0].count}`);
  console.log(`Goods Issues (Barang Keluar): ${giCount.rows[0].count}`);
  console.log(`Stock Opnames: ${opnameCount.rows[0].count}`);

  await pool.end();
  console.log('\nAudit complete.');
}

main().catch(console.error);
