import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import logoDangau from '../assets/logo-dangau.jpg';
import RejectPRModal from '../components/RejectPRModal';
import {
  AlertTriangle,
  Search,
  SlidersHorizontal,
  Download,
  Send,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  Check,
  X
} from 'lucide-react';

const PermintaanPembelian = () => {
  const { isMaster, isAdmin, isGudang, selectedWarehouse, globalSearch, setGlobalSearch, triggerTempBadge } = useAuth();
  const [requests, setRequests] = useState([]);
  const [itemsList, setItemsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rejectModalItem, setRejectModalItem] = useState(null);

  // Form State (Image 6 Left Bottom Card)
  const [formWarehouseId, setFormWarehouseId] = useState(selectedWarehouse !== 'ALL' ? selectedWarehouse : '1');
  const [skuSearch, setSkuSearch] = useState('');
  const [qty, setQty] = useState('0');
  const [unit, setUnit] = useState('PCS');
  const [urgency, setUrgency] = useState('Sedang'); // 'Sedang' or 'Tinggi'
  const [notes, setNotes] = useState('');

  // Table search (Local search so it is not masked by global search)
  const [tableSearch, setTableSearch] = useState('');

  const fetchData = async () => {
    try {
      setLoading(true);
      const whParam = selectedWarehouse !== 'ALL' ? `?warehouse_id=${selectedWarehouse}` : '';
      const [prRes, itemsRes] = await Promise.all([
        api.get(`/purchase-requests${whParam}`),
        api.get('/items')
      ]);
      setRequests(prRes.data || []);
      setItemsList(itemsRes.data || []);
    } catch (err) {
      console.error('Error loading purchase requests:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedWarehouse !== 'ALL') {
      setFormWarehouseId(selectedWarehouse);
    }
    fetchData();
  }, [selectedWarehouse]);

  // Critical Stock items mapping
  const lowStockItems = itemsList.filter(i => parseFloat(i.total_stock || 0) <= parseFloat(i.minimum_stock || 10));

  const criticalStockItems = lowStockItems.length > 0
    ? lowStockItems.slice(0, 4).map(i => ({
        id: i.id,
        name: i.item_name,
        qty: `${i.total_stock} / ${i.unit_name || 'PCS'}`,
        min: i.minimum_stock
      }))
    : [
        { id: 1, name: 'Pelumas Industri 5L', qty: '2 / BTL', min: 15 },
        { id: 2, name: 'Sarung Tangan Kerja Berat', qty: '5 / PRS', min: 50 },
        { id: 3, name: 'Gulungan Lakban Kemasan', qty: '12 / RLL', min: 100 },
      ];

  // History Requests Mapping
  const defaultHistoryList = [
    { id: 1, req_id: '#RQ-1042', date: '24 Oct 2023', item_name: 'Industrial Lubricant 5L', qty: '20 BTL', status: 'Menunggu' },
    { id: 2, req_id: '#RQ-1041', date: '23 Oct 2023', item_name: 'Heavy Duty Work Gloves', qty: '100 PRS', status: 'Disetujui' },
    { id: 3, req_id: '#RQ-1040', date: '22 Oct 2023', item_name: 'Cardboard Boxes L', qty: '500 PCS', status: 'Dipenuhi' },
  ];

  const historyList = requests.length > 0
    ? requests.map(pr => ({
        id: pr.id,
        req_id: pr.pr_number || `#RQ-${pr.id}`,
        date: new Date(pr.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
        item_name: pr.items && pr.items[0] ? pr.items[0].item_name : 'Barang Persediaan',
        qty: pr.items && pr.items[0] ? `${parseFloat(pr.items[0].quantity)} ${pr.items[0].unit_name || 'PCS'}` : '1 PCS',
        warehouse_code: pr.warehouse_code || (pr.warehouse_id === 2 ? 'WH-RB' : 'WH-DG'),
        warehouse_name: pr.warehouse_name || (pr.warehouse_id === 2 ? 'Gudang Rumah Bos' : 'Gudang Dangau'),
        requester: pr.requester_name || 'Petugas Gudang',
        notes: pr.notes,
        status: pr.status === 'Disetujui' ? 'Disetujui' : pr.status === 'Ditolak' ? 'Ditolak' : pr.status === 'Dipenuhi' ? 'Dipenuhi' : 'Menunggu'
      }))
    : [];

  const totalCount = requests.length;
  const pendingCount = requests.filter(r => r.status === 'Menunggu').length;
  const approvedCount = requests.filter(r => r.status === 'Disetujui').length;
  const otherCount = requests.filter(r => r.status !== 'Menunggu' && r.status !== 'Disetujui').length;

  const filteredHistory = historyList.filter(item =>
    !tableSearch ||
    item.item_name.toLowerCase().includes(tableSearch.toLowerCase()) ||
    item.req_id.toLowerCase().includes(tableSearch.toLowerCase()) ||
    (item.warehouse_code && item.warehouse_code.toLowerCase().includes(tableSearch.toLowerCase())) ||
    (item.notes && item.notes.toLowerCase().includes(tableSearch.toLowerCase()))
  );

  const [submitting, setSubmitting] = useState(false);
  const [alertMsg, setAlertMsg] = useState(null);

  const handleSubmitNewPR = async (e) => {
    e.preventDefault();
    if (!skuSearch.trim()) {
      setAlertMsg({ type: 'error', text: 'Nama barang / produk wajib diisi!' });
      return;
    }
    const quantityNum = parseFloat(qty);
    if (isNaN(quantityNum) || quantityNum <= 0) {
      setAlertMsg({ type: 'error', text: 'Jumlah barang harus lebih besar dari 0!' });
      return;
    }

    try {
      setSubmitting(true);
      setAlertMsg(null);

      const cleanName = skuSearch.trim();

      // Find or match item in database
      let targetItem = itemsList.find(i =>
        i.item_name.toLowerCase() === cleanName.toLowerCase() ||
        i.sku.toLowerCase() === cleanName.toLowerCase()
      );

      // If item does not exist, create it automatically in database
      if (!targetItem) {
        const generatedSku = 'SKU-' + cleanName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) + '-' + Math.floor(100 + Math.random() * 900);
        const createRes = await api.post('/items', {
          sku: generatedSku,
          item_name: cleanName,
          category_id: 1,
          unit_id: 1,
          minimum_stock: 10,
          critical_stock: 5,
          unit_price: 0
        });
        targetItem = createRes.data?.item || createRes.data;
      }

      const payload = {
        warehouse_id: parseInt(formWarehouseId, 10) || 1,
        notes: notes || 'Permintaan barang stok rendah',
        items: [
          {
            item_id: targetItem.id,
            quantity: quantityNum,
            urgency: urgency
          }
        ]
      };

      await api.post('/purchase-requests', payload);

      setAlertMsg({ type: 'success', text: 'Pengajuan Permintaan Pembelian berhasil dikirim dan tersimpan di sistem!' });

      if (triggerTempBadge) triggerTempBadge('1', 5000);

      setSkuSearch('');
      setQty('0');
      setNotes('');
      await fetchData();

      setTimeout(() => setAlertMsg(null), 3500);
    } catch (err) {
      console.error('Submit PR error:', err);
      const errMsg = err.response?.data?.message || err.message || 'Gagal mengajukan permintaan pembelian.';
      setAlertMsg({ type: 'error', text: errMsg });
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprovePR = async (prId, prNumber) => {
    try {
      setLoading(true);
      await api.put(`/purchase-requests/${prId}/approve`);
      if (triggerTempBadge) triggerTempBadge('1', 5000);
      setAlertMsg({ type: 'success', text: `Permintaan ${prNumber} berhasil disetujui!` });
      await fetchData();
    } catch (err) {
      console.error('Approve PR error:', err);
      setAlertMsg({ type: 'error', text: err.response?.data?.message || 'Gagal menyetujui permintaan.' });
    } finally {
      setLoading(false);
      setTimeout(() => setAlertMsg(null), 3500);
    }
  };

  const handleRejectPR = async (prId, prNumber) => {
    try {
      setLoading(true);
      await api.put(`/purchase-requests/${prId}/reject`);
      setAlertMsg({ type: 'success', text: `Permintaan ${prNumber} ditolak.` });
      await fetchData();
    } catch (err) {
      console.error('Reject PR error:', err);
      setAlertMsg({ type: 'error', text: err.response?.data?.message || 'Gagal menolak permintaan.' });
    } finally {
      setLoading(false);
      setTimeout(() => setAlertMsg(null), 3500);
    }
  };

  return (
    <div>
      {/* Page Title Section with Official Dangau Hotel Kubu Raya Logo */}
      <div style={{
        background: 'linear-gradient(135deg, #ffffff 0%, #fdfbf7 100%)',
        border: '1.5px solid #ebd9b0',
        borderRadius: '16px',
        padding: '16px 22px',
        marginBottom: '22px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px',
        boxShadow: '0 4px 20px rgba(184, 134, 11, 0.06)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
          {/* Logo Dangau */}
          <div style={{
            background: '#0a0907',
            padding: '6px 14px',
            borderRadius: '10px',
            border: '1px solid #c59b27',
            display: 'flex',
            alignItems: 'center',
            boxShadow: '0 3px 10px rgba(0, 0, 0, 0.12)'
          }}>
            <img
              src={logoDangau}
              alt="Dangau Hotel - Kubu Raya"
              style={{
                height: '42px',
                objectFit: 'contain'
              }}
            />
          </div>

          <div style={{ height: '42px', width: '1.5px', background: 'linear-gradient(180deg, transparent, #d4af37, transparent)' }} />

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '3px' }}>
              <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#2c2212', margin: 0, letterSpacing: '-0.01em' }}>
                {isMaster ? 'Laporan Permintaan Pembelian (PR)' : 'Permintaan Pembelian'}
              </h1>
              <span style={{
                background: 'linear-gradient(135deg, #fef5db 0%, #faecd0 100%)',
                color: '#8a6515',
                fontSize: '11px',
                fontWeight: 700,
                padding: '3px 10px',
                borderRadius: '9999px',
                border: '1px solid #ecd49f',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}>
                <span>{isMaster ? '📊 Laporan' : '⚡ Fast Restock'}</span>
              </span>
            </div>
            <p style={{ fontSize: '12.5px', color: '#7a684b', margin: 0 }}>
              {isMaster ? 'Rekapitulasi dan pemantauan riwayat pengajuan barang persediaan Dangau Hotel & Resorts (Read-Only).' : 'Kelola & ajukan permintaan restock kebutuhan Dangau Hotel & Resorts dengan cepat dan teratur.'}
            </p>
          </div>
        </div>

        {/* Right side warehouse indicator badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            background: '#fefdfa',
            border: '1px solid #ebd9b0',
            padding: '6px 14px',
            borderRadius: '9999px',
            fontSize: '12px',
            fontWeight: 700,
            color: '#684d12',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#b8860b', display: 'inline-block' }}></span>
            <span>{selectedWarehouse === 'ALL' ? 'Semua Fasilitas Gudang' : selectedWarehouse === '1' ? 'White House' : 'Warung Dangau'}</span>
          </div>
        </div>
      </div>

      {/* Alert Notification */}
      {alertMsg && (
        <div style={{
          padding: '12px 18px',
          marginBottom: '20px',
          borderRadius: '12px',
          fontWeight: 600,
          fontSize: '13.5px',
          backgroundColor: alertMsg.type === 'success' ? '#fcfbf4' : '#fff7f7',
          color: alertMsg.type === 'success' ? '#785711' : '#be123c',
          border: `1.5px solid ${alertMsg.type === 'success' ? '#ebd49f' : '#fecaca'}`,
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <span>{alertMsg.type === 'success' ? <Check size={16} color="#15803d" /> : <AlertTriangle size={16} color="#b91c1c" />}</span>
          <span>{alertMsg.text}</span>
        </div>
      )}

      {/* 4 Stat Summary Cards for Master Report View */}
      {isMaster && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '22px' }}>
          <div className="card" style={{ padding: '14px 18px', border: '1.5px solid #ebd9b0', borderRadius: '12px' }}>
            <div style={{ fontSize: '11.5px', color: '#78716c', fontWeight: 600 }}>Total Pengajuan PR</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#1c1917', marginTop: '4px' }}>
              {totalCount} <span style={{ fontSize: '12px', fontWeight: 500, color: '#78716c' }}>dokumen</span>
            </div>
          </div>
          <div className="card" style={{ padding: '14px 18px', border: '1.5px solid #fde68a', borderRadius: '12px', background: '#fffdf5' }}>
            <div style={{ fontSize: '11.5px', color: '#92400e', fontWeight: 600 }}>Menunggu Review</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#b45309', marginTop: '4px' }}>
              {pendingCount} <span style={{ fontSize: '12px', fontWeight: 500, color: '#92400e' }}>dokumen</span>
            </div>
          </div>
          <div className="card" style={{ padding: '14px 18px', border: '1.5px solid #bbf7d0', borderRadius: '12px', background: '#f0fdf4' }}>
            <div style={{ fontSize: '11.5px', color: '#166534', fontWeight: 600 }}>Disetujui</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#15803d', marginTop: '4px' }}>
              {approvedCount} <span style={{ fontSize: '12px', fontWeight: 500, color: '#166534' }}>dokumen</span>
            </div>
          </div>
          <div className="card" style={{ padding: '14px 18px', border: '1.5px solid #cbd5e1', borderRadius: '12px' }}>
            <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>Ditolak / Selesai</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#475569', marginTop: '4px' }}>
              {otherCount} <span style={{ fontSize: '12px', fontWeight: 500, color: '#64748b' }}>dokumen</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid Container */}
      <div style={{ display: 'grid', gridTemplateColumns: isMaster ? '1fr' : '0.9fr 1.1fr', gap: '22px', alignItems: 'start' }}>
        {!isMaster && (
        /* Left Side: 2 Cards (Tingkat Stok Kritis & Permintaan Baru) */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Card 1: Tingkat Stok Kritis / Stok Menipis */}
          <div style={{
            background: 'linear-gradient(145deg, #ffffff 0%, #fdfbf7 100%)',
            border: '1.5px solid #ebd9b0',
            borderRadius: '14px',
            padding: '20px',
            boxShadow: '0 4px 18px rgba(184, 134, 11, 0.06)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, #fef3c7 0%, #faeed1 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1px solid #ecd8ad'
                }}>
                  <AlertTriangle size={17} color="#b8860b" />
                </div>
                <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#3d2f17', margin: 0 }}>Stok Menipis</h3>
              </div>
              <span style={{ fontSize: '11px', color: '#8a6515', fontWeight: 700, background: '#fefbf3', padding: '3px 10px', borderRadius: '9999px', border: '1px solid #ebd9b0' }}>
                Perlu Restock
              </span>
            </div>

            <p style={{ fontSize: '12px', color: '#7a684b', marginBottom: '12px' }}>
              💡 Klik item di bawah ini untuk otomatis mengisi formulir pengajuan:
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {criticalStockItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => setSkuSearch(item.name)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    backgroundColor: '#ffffff',
                    border: '1px solid #f1e3c5',
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                    boxShadow: '0 1px 4px rgba(0,0,0,0.02)'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.borderColor = '#d4af37';
                    e.currentTarget.style.boxShadow = '0 4px 14px rgba(184, 134, 11, 0.12)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.borderColor = '#f1e3c5';
                    e.currentTarget.style.boxShadow = '0 1px 4px rgba(0,0,0,0.02)';
                  }}
                  title="Klik untuk memilih barang ini"
                >
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#2c2212' }}>{item.name}</div>
                    <div style={{ fontSize: '11px', color: '#8a785b' }}>Batas Minimal: {item.min}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{
                      fontWeight: 800,
                      fontSize: '12.5px',
                      color: '#8a6515',
                      background: 'linear-gradient(135deg, #fef5db 0%, #faecd0 100%)',
                      border: '1px solid #ecd49f',
                      padding: '3px 10px',
                      borderRadius: '9999px'
                    }}>
                      {item.qty}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Card 2: Permintaan Baru Form */}
          <div style={{
            background: '#ffffff',
            border: '1.5px solid #ebd9b0',
            borderRadius: '14px',
            padding: '22px',
            boxShadow: '0 4px 18px rgba(184, 134, 11, 0.06)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '18px' }}>
              <div style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #d4af37 0%, #b8860b 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                boxShadow: '0 3px 8px rgba(184, 134, 11, 0.25)'
              }}>
                <Send size={15} />
              </div>
              <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#2c2212', margin: 0 }}>Form Pengajuan Baru</h3>
            </div>

            <form onSubmit={handleSubmitNewPR}>
              <div className="form-group-custom" style={{ marginBottom: '14px' }}>
                <label className="form-label-custom" style={{ color: '#6e5424', fontWeight: 700, fontSize: '11px', letterSpacing: '0.04em' }}>GUDANG PEMOHON / TUJUAN *</label>
                <select
                  className="form-input-custom"
                  style={{ border: '1.5px solid #e5d4ad', background: '#fefdfa', borderRadius: '10px', width: '100%', cursor: 'pointer', fontWeight: 600, padding: '9px 12px' }}
                  value={formWarehouseId}
                  onChange={(e) => setFormWarehouseId(e.target.value)}
                >
                  <option value="1">WH-DG: Gudang Dangau (Gudang Utama Hotel)</option>
                  <option value="2">WH-RB: Gudang Rumah Bos (Off-site Storage)</option>
                </select>
              </div>

              <div className="form-group-custom" style={{ marginBottom: '14px' }}>
                <label className="form-label-custom" style={{ color: '#6e5424', fontWeight: 700, fontSize: '11px', letterSpacing: '0.04em' }}>PILIH BARANG / SKU *</label>
                <div className="form-input-icon-wrapper" style={{ position: 'relative' }}>
                  <Search className="form-input-icon" size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#b8860b', pointerEvents: 'none', zIndex: 10 }} />
                  <input
                    type="text"
                    list="pr-items-datalist-options"
                    className="form-input-custom"
                    style={{ paddingLeft: '38px', width: '100%', border: '1.5px solid #e5d4ad', background: '#fefdfa', borderRadius: '10px' }}
                    placeholder="Ketik atau pilih barang..."
                    value={skuSearch}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSkuSearch(val);
                      const matched = itemsList.find(i => i.item_name.toLowerCase() === val.toLowerCase() || i.sku.toLowerCase() === val.toLowerCase());
                      if (matched && matched.unit_name) {
                        setUnit(matched.unit_name.toUpperCase());
                      }
                    }}
                    required
                  />
                  <datalist id="pr-items-datalist-options">
                    {itemsList.map(item => (
                      <option key={item.id} value={item.item_name}>
                        {item.sku} - Sisa Stok: {item.total_stock || 0}
                      </option>
                    ))}
                  </datalist>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }} className="form-group-custom">
                <div>
                  <label className="form-label-custom" style={{ color: '#6e5424', fontWeight: 700, fontSize: '11px', letterSpacing: '0.04em' }}>Jumlah Permintaan</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input-custom"
                    style={{ border: '1.5px solid #e5d4ad', background: '#fefdfa', borderRadius: '10px', width: '100%' }}
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                  />
                </div>
                <div>
                  <label className="form-label-custom" style={{ color: '#6e5424', fontWeight: 700, fontSize: '11px', letterSpacing: '0.04em' }}>Satuan</label>
                  <select
                    className="form-input-custom"
                    style={{ border: '1.5px solid #e5d4ad', background: '#fefdfa', borderRadius: '10px', width: '100%', cursor: 'pointer' }}
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                  >
                    <option value="PCS">PCS</option>
                    <option value="BTL">BTL</option>
                    <option value="PRS">PRS</option>
                    <option value="RLL">RLL</option>
                    <option value="UNIT">UNIT</option>
                    <option value="KG">KG</option>
                    <option value="DUS">DUS</option>
                  </select>
                </div>
              </div>

              <div className="form-group-custom" style={{ marginBottom: '14px' }}>
                <label className="form-label-custom" style={{ color: '#6e5424', fontWeight: 700, fontSize: '11px', letterSpacing: '0.04em' }}>Tingkat Urgensi</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setUrgency('Sedang')}
                    style={{
                      border: urgency === 'Sedang' ? '2px solid #b8860b' : '1.5px solid #e5d4ad',
                      borderRadius: '10px',
                      padding: '10px',
                      fontSize: '13px',
                      fontWeight: '700',
                      cursor: 'pointer',
                      backgroundColor: urgency === 'Sedang' ? '#fefaf0' : '#ffffff',
                      color: urgency === 'Sedang' ? '#7a5a15' : '#64748b',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    ⚡ Sedang / Reguler
                  </button>
                  <button
                    type="button"
                    onClick={() => setUrgency('Tinggi')}
                    style={{
                      border: urgency === 'Tinggi' ? '2px solid #c2410c' : '1.5px solid #e5d4ad',
                      borderRadius: '10px',
                      padding: '10px',
                      fontSize: '13px',
                      fontWeight: '700',
                      cursor: 'pointer',
                      backgroundColor: urgency === 'Tinggi' ? '#fff7ed' : '#ffffff',
                      color: urgency === 'Tinggi' ? '#9a3412' : '#64748b',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    🔥 Mendesak
                  </button>
                </div>
              </div>

              <div className="form-group-custom" style={{ marginBottom: '16px' }}>
                <label className="form-label-custom" style={{ color: '#6e5424', fontWeight: 700, fontSize: '11px', letterSpacing: '0.04em' }}>Catatan Tambahan (Opsional)</label>
                <textarea
                  className="form-input-custom"
                  rows="3"
                  style={{ border: '1.5px solid #e5d4ad', background: '#fefdfa', borderRadius: '10px', width: '100%' }}
                  placeholder="Kebutuhan acara, divisi pemesan, atau alasan lain..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                ></textarea>
              </div>

              <button
                type="submit"
                disabled={submitting}
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  padding: '12px',
                  background: 'linear-gradient(135deg, #d4af37 0%, #b8860b 100%)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '14px',
                  cursor: submitting ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px rgba(184, 134, 11, 0.3)',
                  transition: 'all 0.15s ease'
                }}
              >
                <Send size={15} />
                <span>{submitting ? 'Mengirim...' : 'Kirim Pengajuan Permintaan'}</span>
              </button>
            </form>
          </div>
        </div>
        )}

        {/* Right Side: Riwayat Permintaan Card */}
        <div style={{
          background: '#ffffff',
          border: '1.5px solid #ebd9b0',
          borderRadius: '14px',
          overflow: 'hidden',
          boxShadow: '0 4px 18px rgba(184, 134, 11, 0.06)'
        }}>
          <div style={{
            padding: '18px 22px',
            borderBottom: '1px solid #ebd9b0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            background: 'linear-gradient(180deg, #fdfbf7 0%, #ffffff 100%)'
          }}>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#2c2212', margin: 0 }}>
                {isMaster ? 'Laporan Rekapitulasi Permintaan' : 'Riwayat Permintaan'}
              </h3>
              <p style={{ fontSize: '12px', color: '#8a785b', margin: '3px 0 0 0' }}>
                {isMaster ? 'Daftar audit seluruh pengajuan restock barang' : 'Daftar seluruh permintaan restock terkini'}
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ position: 'relative', width: '200px' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Cari permintaan..."
                  style={{
                    width: '100%',
                    paddingLeft: '32px',
                    fontSize: '12.5px',
                    borderRadius: '9999px',
                    border: '1.5px solid #e5d4ad',
                    background: '#ffffff'
                  }}
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                />
                <SlidersHorizontal size={14} style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: '#b8860b' }} />
              </div>

              <button
                className="btn-outline-white"
                style={{
                  padding: '7px 14px',
                  fontSize: '12.5px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  borderRadius: '9999px',
                  border: '1px solid #ebd9b0',
                  color: '#7a5a15',
                  background: '#ffffff'
                }}
              >
                <Download size={14} />
                <span>Ekspor</span>
              </button>
            </div>
          </div>

          <table className="data-table">
            <thead>
              <tr style={{ background: 'linear-gradient(180deg, #fbf7ee 0%, #f7f0df 100%)', borderBottom: '2px solid #e5d4ad' }}>
                <th style={{ color: '#664e1e', fontSize: '11.5px', fontWeight: 700 }}>REQ ID</th>
                <th style={{ color: '#664e1e', fontSize: '11.5px', fontWeight: 700 }}>TANGGAL</th>
                <th style={{ color: '#664e1e', fontSize: '11.5px', fontWeight: 700 }}>GUDANG</th>
                <th style={{ color: '#664e1e', fontSize: '11.5px', fontWeight: 700 }}>NAMA BARANG</th>
                <th style={{ color: '#664e1e', fontSize: '11.5px', fontWeight: 700 }}>JUMLAH</th>
                <th style={{ color: '#664e1e', fontSize: '11.5px', fontWeight: 700 }}>STATUS</th>
                <th style={{ color: '#664e1e', fontSize: '11.5px', fontWeight: 700, textAlign: 'center' }}>TINDAKAN</th>
              </tr>
            </thead>
            <tbody>
              {filteredHistory.map(row => (
                <tr key={row.id}>
                  <td style={{ fontWeight: 700, color: '#b8860b', fontSize: '12.5px' }}>{row.req_id}</td>
                  <td style={{ color: '#7a6b52', fontSize: '12.5px' }}>{row.date}</td>
                  <td>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#1e293b', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', padding: '2px 7px', borderRadius: '4px' }}>
                      {row.warehouse_code || 'WH-DG'}
                    </span>
                  </td>
                  <td style={{ fontWeight: 600, color: '#1e293b' }}>{row.item_name}</td>
                  <td>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: '#5c451a', backgroundColor: '#fcf6e8', border: '1px solid #ebd9b0', padding: '3px 8px', borderRadius: '6px' }}>
                      {row.qty}
                    </span>
                  </td>
                  <td>
                    {row.status === 'Menunggu' ? (
                      <span className="badge-status" style={{ backgroundColor: '#fef3c7', color: '#b45309', border: '1px solid #fcd34d' }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#d97706', display: 'inline-block' }}></span>
                        Menunggu
                      </span>
                    ) : row.status === 'Disetujui' ? (
                      <span className="badge-status" style={{ backgroundColor: '#dcfce7', color: '#16a34a', border: '1px solid #bbf7d0' }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#16a34a', display: 'inline-block' }}></span>
                        Disetujui
                      </span>
                    ) : row.status === 'Ditolak' ? (
                      <span className="badge-status" style={{ backgroundColor: '#ffe4e6', color: '#e11d48', border: '1px solid #fecdd3' }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#e11d48', display: 'inline-block' }}></span>
                        Ditolak
                      </span>
                    ) : (
                      <span className="badge-status" style={{ backgroundColor: '#fef9ed', color: '#9a7322', border: '1px solid #ebd090' }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#b8860b', display: 'inline-block' }}></span>
                        Dipenuhi
                      </span>
                    )}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    {row.status === 'Menunggu' && !isMaster && isAdmin ? (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => handleApprovePR(row.id, row.req_id)}
                          style={{
                            background: 'linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%)',
                            color: '#15803d',
                            border: '1px solid #86efac',
                            padding: '4px 10px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '3px',
                            fontSize: '11px',
                            fontWeight: 700,
                            boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                          }}
                          title="Setujui Permintaan"
                        >
                          <Check size={12} />
                          <span>Setujui</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const fullPr = requests.find(r => r.id === row.id) || row;
                            setRejectModalItem({
                              ...fullPr,
                              id: row.id,
                              pr_number: row.req_id,
                              role: row.requester || fullPr.requester_name || 'Petugas Gudang',
                              requester_phone: fullPr.requester_phone || '+62 812-5509-8112',
                              warehouse_name: row.warehouse_name || fullPr.warehouse_name,
                              date: row.date,
                              items: fullPr.items || [{ item_name: row.item_name, quantity: row.qty }]
                            });
                          }}
                          style={{
                            background: 'linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)',
                            color: '#be123c',
                            border: '1px solid #fca5a5',
                            padding: '4px 10px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '3px',
                            fontSize: '11px',
                            fontWeight: 700,
                            boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                          }}
                          title="Tolak Permintaan & Kirim Pesan WhatsApp"
                        >
                          <X size={12} />
                          <span>Tolak</span>
                        </button>
                      </div>
                    ) : (
                      <span style={{ fontSize: '11.5px', color: '#78716c', fontWeight: 500 }}>
                        {row.status === 'Menunggu' ? 'Menunggu Review' : 'Selesai'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Pagination */}
          <div className="pagination-bar" style={{ borderTop: '1px solid #ebd9b0', padding: '14px 20px', background: '#fdfbf7' }}>
            <div style={{ color: '#7a684b', fontSize: '12px' }}>Menampilkan 1–{filteredHistory.length} dari {requests.length > 0 ? requests.length : 42} permintaan</div>
            <div className="pagination-pages">
              <button
                className="page-num"
                style={{ border: '1px solid #ecd8ad', background: '#ffffff', color: '#7a5a15' }}
                title="Halaman sebelumnya"
              >
                <ChevronLeft size={16} />
              </button>
              <div className="page-num active" style={{ background: 'linear-gradient(135deg, #d4af37 0%, #b8860b 100%)', color: '#ffffff', border: 'none' }}>1</div>
              <div className="page-num" style={{ border: '1px solid #ecd8ad', background: '#ffffff', color: '#7a5a15' }}>2</div>
              <div className="page-num" style={{ border: '1px solid #ecd8ad', background: '#ffffff', color: '#7a5a15' }}>3</div>
              <button
                className="page-num"
                style={{ border: '1px solid #ecd8ad', background: '#ffffff', color: '#7a5a15' }}
                title="Halaman berikutnya"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Penolakan PR & Kirim Pesan WhatsApp */}
      <RejectPRModal
        isOpen={Boolean(rejectModalItem)}
        onClose={() => setRejectModalItem(null)}
        prItem={rejectModalItem}
        onSuccess={({ prNum, sentWa, phone }) => {
          setAlertMsg({ 
            type: 'success', 
            text: `Permintaan ${prNum} ditolak${sentWa ? ` & WhatsApp ke ${phone} dibuka` : ''}.` 
          });
          fetchData();
          setTimeout(() => setAlertMsg(null), 4000);
        }}
      />
    </div>
  );
};

export default PermintaanPembelian;
