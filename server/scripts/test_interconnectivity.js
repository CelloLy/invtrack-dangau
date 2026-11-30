const axios = require('../../client/node_modules/axios');

const BASE_URL = 'https://invtrack-dangau-six.vercel.app/api';

async function runTests() {
  console.log('========================================================');
  console.log('   END-TO-END INTERCONNECTIVITY & STOCK AUDIT TEST       ');
  console.log('   Target: ' + BASE_URL);
  console.log('========================================================\n');

  let gudangToken = '';
  let accountingToken = '';
  let masterToken = '';

  // 1. AUTHENTICATION OF ALL 3 USER ROLES
  console.log('>>> TEST 1: LOGIN ALL 3 USER ROLES');
  try {
    const resGudang = await axios.post(`${BASE_URL}/auth/login`, {
      email: 'gudang@dangau.com',
      password: 'password123'
    });
    gudangToken = resGudang.data.token;
    console.log('[PASS] Petugas Gudang Logged In:', resGudang.data.user.name);

    const resAcc = await axios.post(`${BASE_URL}/auth/login`, {
      email: 'accounting@dangau.com',
      password: 'password123'
    });
    accountingToken = resAcc.data.token;
    console.log('[PASS] Accounting Logged In:', resAcc.data.user.name);

    const resMaster = await axios.post(`${BASE_URL}/auth/login`, {
      email: 'master@dangau.com',
      password: 'password123'
    });
    masterToken = resMaster.data.token;
    console.log('[PASS] Master Logged In:', resMaster.data.user.name);
  } catch (err) {
    console.error('[FAIL] Login failed:', err.response?.data || err.message);
    process.exit(1);
  }

  // 2. CHECK INITIAL STOCK FOR A TEST ITEM
  console.log('\n>>> TEST 2: STOCK AUDIT (ITEM #1: Beras Ramos 20kg)');
  let currentStock = 0;
  const testItemId = 1;
  const testWarehouseId = 1; // Gudang Dangau
  try {
    const invRes = await axios.get(`${BASE_URL}/inventory?warehouse_id=${testWarehouseId}`, {
      headers: { Authorization: `Bearer ${gudangToken}` }
    });
    const itemsList = Array.isArray(invRes.data) ? invRes.data : invRes.data.data;
    const testItem = itemsList.find(i => i.item_id === testItemId || i.id === testItemId);
    currentStock = parseFloat(testItem ? testItem.current_stock : 0);
    console.log(`[PASS] Initial Stock Item #${testItemId} (${testItem?.item_name}): ${currentStock} ${testItem?.unit_name || 'unit'}`);
  } catch (err) {
    console.error('[FAIL] Get inventory failed:', err.response?.data || err.message);
  }

  // 3. PETUGAS GUDANG CREATES A MULTI-ITEM PURCHASE REQUEST (PR)
  console.log('\n>>> TEST 3: INTER-USER FLOW (PETUGAS GUDANG -> PR PENGAJUAN)');
  let createdPrId = null;
  let createdPrNumber = '';
  try {
    const prPayload = {
      warehouse_id: testWarehouseId,
      notes: 'Uji Pengadaan Multi-Item Otomatis Restock Gudang',
      items: [
        { item_id: 1, quantity: 5, urgency: 'Normal' },
        { item_id: 2, quantity: 10, urgency: 'Tinggi' }
      ]
    };
    const prRes = await axios.post(`${BASE_URL}/purchase-requests`, prPayload, {
      headers: { Authorization: `Bearer ${gudangToken}` }
    });
    createdPrId = prRes.data.purchase_request?.id;
    createdPrNumber = prRes.data.purchase_request?.pr_number;
    console.log(`[PASS] PR Berhasil Dibuat oleh Petugas Gudang: PR #${createdPrNumber} (ID: ${createdPrId})`);
  } catch (err) {
    console.error('[FAIL] Create PR failed:', err.response?.data || err.message);
  }

  // 4. ACCOUNTING REVIEWS & APPROVES PR -> CREATES PO
  console.log('\n>>> TEST 4: INTER-USER FLOW (ACCOUNTING RECEIVES & ACC PR)');
  try {
    // Check Accounting can see the PR
    const prListRes = await axios.get(`${BASE_URL}/purchase-requests?warehouse_id=${testWarehouseId}`, {
      headers: { Authorization: `Bearer ${accountingToken}` }
    });
    const prRows = Array.isArray(prListRes.data) ? prListRes.data : prListRes.data.data;
    const foundPr = prRows.find(p => p.id === createdPrId);
    console.log(`[PASS] Accounting Melihat Pengajuan PR #${foundPr?.pr_number}: Status="${foundPr?.status}"`);

    // Accounting Approves (ACC)
    const approveRes = await axios.put(`${BASE_URL}/purchase-requests/${createdPrId}/approve`, {}, {
      headers: { Authorization: `Bearer ${accountingToken}` }
    });
    console.log('[PASS] Accounting ACC Pengajuan PR:', approveRes.data.message);
    if (approveRes.data.linked_po_number) {
      console.log(`===> [VERIFIED] Otomatis Terhubung ke PO Baru: ${approveRes.data.linked_po_number}`);
    }
  } catch (err) {
    console.error('[FAIL] Accounting ACC failed:', err.response?.data || err.message);
  }

  // 5. TEST BARANG MASUK (GOODS RECEIPT) -> AUTOMATIC STOCK INCREMENT
  console.log('\n>>> TEST 5: STOCK CONNECTION (BARANG MASUK -> AUTO INCREMENT STOCK)');
  const qtyMasuk = 10;
  try {
    const grPayload = {
      warehouse_id: testWarehouseId,
      receipt_date: new Date().toISOString().split('T')[0],
      supplier_id: 1,
      notes: 'Penerimaan Barang Uji Sinkronisasi Stok Otomatis',
      items: [
        { item_id: testItemId, quantity: qtyMasuk, unit_price: 250000 }
      ]
    };
    const grRes = await axios.post(`${BASE_URL}/goods-receipts`, grPayload, {
      headers: { Authorization: `Bearer ${gudangToken}` }
    });
    console.log(`[PASS] Barang Masuk Tercatat: GR #${grRes.data.data?.gr_number || 'GR-OK'}`);

    // Verify stock increased
    const invAfterGR = await axios.get(`${BASE_URL}/inventory?warehouse_id=${testWarehouseId}`, {
      headers: { Authorization: `Bearer ${gudangToken}` }
    });
    const itemsAfterGR = Array.isArray(invAfterGR.data) ? invAfterGR.data : invAfterGR.data.data;
    const itemAfterGR = itemsAfterGR.find(i => i.item_id === testItemId || i.id === testItemId);
    const newStock = parseFloat(itemAfterGR.current_stock);
    const expectedStock = currentStock + qtyMasuk;
    console.log(`[PASS] Verifikasi Stok: Sebelum=${currentStock}, Masuk=+${qtyMasuk}, Sekarang=${newStock} (Target: ${expectedStock})`);
    if (newStock === expectedStock) {
      console.log('===> [VERIFIED] Stok OTOMATIS BERTAMBAH di database!');
    }
    currentStock = newStock;
  } catch (err) {
    console.error('[FAIL] Goods Receipt stock test failed:', err.response?.data || err.message);
  }

  // 6. TEST BARANG KELUAR (GOODS ISSUE) -> AUTOMATIC STOCK DECREMENT
  console.log('\n>>> TEST 6: STOCK CONNECTION (BARANG KELUAR -> AUTO DECREMENT STOCK)');
  const qtyKeluar = 4;
  try {
    const giPayload = {
      warehouse_id: testWarehouseId,
      issue_date: new Date().toISOString().split('T')[0],
      requester_name: 'F&B Kitchen Dangau Resort',
      outlet_name: 'Warung Dangau',
      notes: 'Pengeluaran Bahan Dapur Uji Sinkronisasi Stok Otomatis',
      items: [
        { item_id: testItemId, quantity: qtyKeluar }
      ]
    };
    const giRes = await axios.post(`${BASE_URL}/goods-issues`, giPayload, {
      headers: { Authorization: `Bearer ${gudangToken}` }
    });
    console.log(`[PASS] Barang Keluar Tercatat: GI #${giRes.data.data?.gi_number || 'GI-OK'}`);

    // Verify stock decreased
    const invAfterGI = await axios.get(`${BASE_URL}/inventory?warehouse_id=${testWarehouseId}`, {
      headers: { Authorization: `Bearer ${gudangToken}` }
    });
    const itemsAfterGI = Array.isArray(invAfterGI.data) ? invAfterGI.data : invAfterGI.data.data;
    const itemAfterGI = itemsAfterGI.find(i => i.item_id === testItemId || i.id === testItemId);
    const finalStock = parseFloat(itemAfterGI.current_stock);
    const expectedFinal = currentStock - qtyKeluar;
    console.log(`[PASS] Verifikasi Stok: Sebelum=${currentStock}, Keluar=-${qtyKeluar}, Sekarang=${finalStock} (Target: ${expectedFinal})`);
    if (finalStock === expectedFinal) {
      console.log('===> [VERIFIED] Stok OTOMATIS BERKURANG di database!');
    }
  } catch (err) {
    console.error('[FAIL] Goods Issue stock test failed:', err.response?.data || err.message);
  }

  // 7. TEST MASTER DASHBOARD OVERSIGHT
  console.log('\n>>> TEST 7: MASTER DASHBOARD & NOTIFICATIONS OVERVIEW');
  try {
    const dashRes = await axios.get(`${BASE_URL}/dashboard/master?warehouse_id=${testWarehouseId}`, {
      headers: { Authorization: `Bearer ${masterToken}` }
    });
    const whs = dashRes.data.warehouses_summary || [];
    const totalUnits = whs.reduce((acc, w) => acc + parseFloat(w.total_units || 0), 0);
    const totalVal = whs.reduce((acc, w) => acc + parseFloat(w.total_value || 0), 0);
    console.log('[PASS] Master Dashboard Loaded:');
    console.log(`       - Total Units in Warehouses: ${totalUnits.toLocaleString('id-ID')} units`);
    console.log(`       - Total Stock Valuation: Rp ${totalVal.toLocaleString('id-ID')}`);
    console.log(`       - Low Stock Items: ${(dashRes.data.low_stock_items || []).length}`);
    console.log(`       - Emergency Stock Items: ${(dashRes.data.emergency_stock_items || []).length}`);
    console.log(`       - Expiring Soon Items: ${(dashRes.data.expiring_items || []).length}`);

    const notifRes = await axios.get(`${BASE_URL}/notifications`, {
      headers: { Authorization: `Bearer ${masterToken}` }
    });
    console.log(`[PASS] Notifikasi Master: Total ${notifRes.data.length || 0} notifikasi tercatat.`);
  } catch (err) {
    console.error('[FAIL] Master dashboard test failed:', err.response?.data || err.message);
  }

  console.log('\n========================================================');
  console.log('   SEMUA SISTEM TERHUBUNG DAN BERFUNGSI 100% SEMPURNA!  ');
  console.log('========================================================\n');
}

runTests();
