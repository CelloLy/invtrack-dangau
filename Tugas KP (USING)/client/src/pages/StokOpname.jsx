import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { customSwal as Swal } from '../utils/swal';
import {
  Calendar,
  Search,
  Plus,
  Package,
  Clock,
  Trash2,
  Save,
  Check,
  ChevronLeft,
  SlidersHorizontal,
  Layers,
  CheckSquare,
  Square,
  AlertTriangle,
  ArrowRight,
  Eye,
  X,
  FileSpreadsheet,
  RotateCcw,
  Sparkles
} from 'lucide-react';

const StokOpname = () => {
  const { isGudang, isAdmin, isMaster, selectedWarehouse, setSelectedWarehouse, globalSearch, setGlobalSearch } = useAuth();

  const [viewMode, setViewMode] = useState('list'); // 'list' or 'form'
  const [loading, setLoading] = useState(true);

  // --- LIST VIEW STATE ---
  const [historyList, setHistoryList] = useState([]);
  const [selectedDetailSO, setSelectedDetailSO] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // --- BATCH MULTI-ITEM FORM VIEW STATE ---
  const [formWarehouseId, setFormWarehouseId] = useState(selectedWarehouse !== 'ALL' ? selectedWarehouse : '1');
  const [opnameNotes, setOpnameNotes] = useState('Audit Fisik Reguler Persediaan');
  const [sheetItems, setSheetItems] = useState([]);
  const [sheetSearch, setSheetSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const whParam = selectedWarehouse !== 'ALL' ? `?warehouse_id=${selectedWarehouse}` : '';
      const histRes = await api.get(`/stock-opnames${whParam}`);
      setHistoryList(histRes.data);
    } catch (err) {
      console.error('Error fetching stock opname history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedWarehouse]);

  // Load Inventory Sheet for selected warehouse
  const loadWarehouseSheet = async (whId) => {
    try {
      setLoading(true);
      const res = await api.get(`/inventory?warehouse_id=${whId}`);
      if (Array.isArray(res.data)) {
        const mapped = res.data.map(inv => ({
          item_id: inv.item_id,
          sku: inv.sku,
          item_name: inv.item_name,
          category_name: inv.category_name || 'Umum',
          unit_name: inv.unit_name || 'PCS',
          system_stock: parseFloat(inv.current_stock || 0),
          physical_stock: '', // blank initially for audit entry
          reason: '',
          is_checked: true
        }));
        setSheetItems(mapped);
      }
    } catch (err) {
      console.error('Error loading inventory sheet:', err);
      Swal.fire({ icon: 'error', title: 'Gagal Memuat Barang', text: 'Tidak dapat memuat daftar persediaan gudang.' });
    } finally {
      setLoading(false);
    }
  };

  // Switch to Form Mode & Load Sheet
  const handleOpenForm = (whId = null) => {
    const targetWh = whId || (selectedWarehouse !== 'ALL' ? selectedWarehouse : '1');
    setFormWarehouseId(targetWh);
    setSheetSearch('');
    setCategoryFilter('ALL');
    setViewMode('form');
    loadWarehouseSheet(targetWh);
  };

  // Warehouse change inside form
  const handleFormWarehouseChange = (whId) => {
    setFormWarehouseId(whId);
    loadWarehouseSheet(whId);
  };

  // Batch Tool: Fill all physical stock = system stock
  const handleSetAllToSystem = () => {
    setSheetItems(prev => prev.map(item => ({
      ...item,
      physical_stock: String(item.system_stock),
      is_checked: true
    })));
  };

  // Batch Tool: Clear all physical stock inputs
  const handleClearAllPhysical = () => {
    setSheetItems(prev => prev.map(item => ({
      ...item,
      physical_stock: '',
      reason: ''
    })));
  };

  // Batch Tool: Check only items that have differences
  const handleCheckOnlyVariances = () => {
    setSheetItems(prev => prev.map(item => {
      const hasPhys = item.physical_stock !== '' && !isNaN(parseFloat(item.physical_stock));
      const hasDiff = hasPhys && parseFloat(item.physical_stock) !== item.system_stock;
      return {
        ...item,
        is_checked: hasDiff
      };
    }));
  };

  // Toggle single item check
  const handleToggleCheck = (itemId) => {
    setSheetItems(prev => prev.map(item => 
      item.item_id === itemId ? { ...item, is_checked: !item.is_checked } : item
    ));
  };

  // Toggle select all
  const handleToggleSelectAll = () => {
    const allChecked = sheetItems.every(i => i.is_checked);
    setSheetItems(prev => prev.map(item => ({ ...item, is_checked: !allChecked })));
  };

  // Update physical qty on row
  const handleRowPhysicalChange = (itemId, val) => {
    setSheetItems(prev => prev.map(item => 
      item.item_id === itemId ? { ...item, physical_stock: val, is_checked: true } : item
    ));
  };

  // Update row reason
  const handleRowReasonChange = (itemId, val) => {
    setSheetItems(prev => prev.map(item => 
      item.item_id === itemId ? { ...item, reason: val } : item
    ));
  };

  // Set single row physical = system
  const handleSetSingleToSystem = (itemId) => {
    setSheetItems(prev => prev.map(item => 
      item.item_id === itemId ? { ...item, physical_stock: String(item.system_stock), is_checked: true } : item
    ));
  };

  // Submit Batch Opname
  const handleSubmitBatchOpname = async () => {
    if (!formWarehouseId || formWarehouseId === 'ALL') {
      Swal.fire({ icon: 'warning', title: 'Pilih Gudang', text: 'Pilih gudang yang valid untuk stock opname.' });
      return;
    }

    // Filter items that are checked and have physical stock filled
    const readyItems = sheetItems.filter(i => i.is_checked && i.physical_stock !== '' && !isNaN(parseFloat(i.physical_stock)));

    if (readyItems.length === 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Tidak Ada Barang Dipilih',
        text: 'Isi angka stok fisik minimal pada 1 barang dan pastikan kotak centangnya terpilih.'
      });
      return;
    }

    // Validate no negative quantities
    const hasNegative = readyItems.some(i => parseFloat(i.physical_stock) < 0);
    if (hasNegative) {
      Swal.fire({ icon: 'error', title: 'Jumlah Tidak Valid', text: 'Stok fisik tidak boleh bernilai negatif.' });
      return;
    }

    // Count differences
    const varianceItems = readyItems.filter(i => parseFloat(i.physical_stock) !== i.system_stock);

    const result = await Swal.fire({
      title: 'Konfirmasi Stock Opname Massal',
      html: `
        <div style="text-align: left; font-size: 13.5px; line-height: 1.6;">
          <p>Anda akan memproses <b>${readyItems.length} barang</b> sekaligus:</p>
          <ul style="margin: 8px 0; padding-left: 20px;">
            <li>Barang Sesuai: <b>${readyItems.length - varianceItems.length} item</b></li>
            <li>Barang Ada Selisih: <b style="color: ${varianceItems.length > 0 ? '#b91c1c' : '#15803d'}">${varianceItems.length} item</b></li>
          </ul>
          <p style="margin-top: 10px; color: #78716c;">Stok fisik di sistem akan otomatis diperbarui sesuai angka audit yang Anda masukkan.</p>
        </div>
      `,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Ya, Simpan Stock Opname',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#b8860b'
    });

    if (!result.isConfirmed) return;

    try {
      setIsSubmitting(true);
      const payload = {
        warehouse_id: parseInt(formWarehouseId, 10),
        notes: opnameNotes || 'Audit Fisik Reguler Persediaan',
        items: readyItems.map(i => ({
          item_id: i.item_id,
          physical_stock: parseFloat(i.physical_stock),
          reason: i.reason || (parseFloat(i.physical_stock) === i.system_stock ? 'Sesuai fisik' : 'Penyesuaian hasil opname')
        }))
      };

      const res = await api.post('/stock-opnames', payload);

      Swal.fire({
        icon: 'success',
        title: 'Stock Opname Berhasil!',
        text: `Berhasil menyesuaikan ${readyItems.length} barang pada ${res.data?.stock_opname?.opname_number || 'dokumen SO'}.`,
        timer: 2500,
        showConfirmButton: false
      });

      setViewMode('list');
      fetchData();
    } catch (err) {
      console.error('Error submit batch opname:', err);
      Swal.fire({
        icon: 'error',
        title: 'Gagal Menyimpan',
        text: err.response?.data?.message || err.message || 'Terjadi kesalahan sistem saat menyimpan.'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Detail Modal for History Row
  const handleOpenDetailModal = async (soId) => {
    try {
      setDetailLoading(true);
      const res = await api.get(`/stock-opnames/${soId}`);
      setSelectedDetailSO(res.data);
    } catch (err) {
      console.error('Error fetching SO detail:', err);
      Swal.fire({ icon: 'error', title: 'Gagal', text: 'Tidak dapat memuat rincian transaksi opname.' });
    } finally {
      setDetailLoading(false);
    }
  };

  // Filtered Sheet Items based on search and category
  const categoriesList = Array.from(new Set(sheetItems.map(i => i.category_name).filter(Boolean)));
  
  const filteredSheet = sheetItems.filter(item => {
    const matchSearch = sheetSearch === '' || 
      item.item_name.toLowerCase().includes(sheetSearch.toLowerCase()) ||
      item.sku.toLowerCase().includes(sheetSearch.toLowerCase());
    const matchCat = categoryFilter === 'ALL' || item.category_name === categoryFilter;
    return matchSearch && matchCat;
  });

  // Calculate audit statistics
  const totalItemsCount = sheetItems.length;
  const countedItems = sheetItems.filter(i => i.physical_stock !== '' && !isNaN(parseFloat(i.physical_stock)));
  const checkedItems = sheetItems.filter(i => i.is_checked && i.physical_stock !== '' && !isNaN(parseFloat(i.physical_stock)));
  const matchedCount = countedItems.filter(i => parseFloat(i.physical_stock) === i.system_stock).length;
  const varianceCount = countedItems.filter(i => parseFloat(i.physical_stock) !== i.system_stock).length;

  // =========================================================================
  // VIEW MODE: BATCH MULTI-ITEM STOCK OPNAME FORM
  // =========================================================================
  if (viewMode === 'form') {
    return (
      <div>
        {/* Header Block with Dangau Gold Accents */}
        <div style={{
          background: 'linear-gradient(135deg, #ffffff 0%, #fdfbf7 100%)',
          border: '1.5px solid #ebd9b0',
          borderRadius: '16px',
          padding: '18px 24px',
          marginBottom: '22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
          boxShadow: '0 4px 20px rgba(184, 134, 11, 0.05)'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
              <div style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #d4af37 0%, #aa7c11 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                boxShadow: '0 2px 8px rgba(184, 134, 11, 0.25)'
              }}>
                <FileSpreadsheet size={18} />
              </div>
              <h1 style={{ fontSize: '20px', fontWeight: 800, color: '#1c1917', margin: 0 }}>
                Lembar Audit Stock Opname Massal
              </h1>
              <span style={{
                fontSize: '11px',
                fontWeight: 700,
                backgroundColor: '#fbf7ee',
                color: '#8a6515',
                border: '1px solid #ebd9b0',
                padding: '3px 10px',
                borderRadius: '9999px'
              }}>
                Multi-Item Processing
              </span>
            </div>
            <p style={{ fontSize: '12.5px', color: '#78716c', margin: 0 }}>
              Periksa dan catat stok fisik seluruh barang gudang sekaligus dalam satu transaksi audit terintegrasi.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className="btn-outline-white"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12.5px',
                padding: '9px 16px',
                borderRadius: '10px',
                border: '1.5px solid #cbd5e1'
              }}
            >
              <ChevronLeft size={16} />
              <span>Kembali ke Riwayat</span>
            </button>
            <button
              type="button"
              onClick={handleSubmitBatchOpname}
              disabled={isSubmitting}
              className="btn-dark"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '13px',
                padding: '9px 20px',
                borderRadius: '10px'
              }}
            >
              <Save size={16} />
              <span>{isSubmitting ? 'Memproses...' : `Simpan ${checkedItems.length} Barang Terpilih`}</span>
            </button>
          </div>
        </div>

        {/* Audit Meta Setting Bar */}
        <div className="card" style={{
          marginBottom: '20px',
          padding: '16px 20px',
          border: '1.5px solid #ebd9b0',
          borderRadius: '14px',
          display: 'grid',
          gridTemplateColumns: '1fr 2fr',
          gap: '16px',
          alignItems: 'center'
        }}>
          <div>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#785711', textTransform: 'uppercase', marginBottom: '6px', letterSpacing: '0.04em' }}>
              PILIH GUDANG AUDIT *
            </label>
            <select
              className="form-select"
              value={formWarehouseId}
              onChange={(e) => handleFormWarehouseChange(e.target.value)}
              style={{ width: '100%', border: '1.5px solid #ebd9b0', borderRadius: '10px', fontWeight: 700, color: '#1c1917' }}
            >
              <option value="1">White House (WH-DG) &mdash; Gudang Utama Hotel</option>
              <option value="2">Warung Dangau (WH-RB) &mdash; Gudang Rumah Bos</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#785711', textTransform: 'uppercase', marginBottom: '6px', letterSpacing: '0.04em' }}>
              KETERANGAN / DOKUMEN AUDIT
            </label>
            <input
              type="text"
              className="form-input"
              value={opnameNotes}
              onChange={(e) => setOpnameNotes(e.target.value)}
              placeholder="Contoh: Audit Fisik Reguler Akhir Bulan Gudang Utama..."
              style={{ width: '100%', border: '1.5px solid #ebd9b0', borderRadius: '10px' }}
            />
          </div>
        </div>

        {/* 4 Stat Summary Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '20px' }}>
          <div className="card" style={{ padding: '14px 18px', border: '1px solid #ebd9b0', borderRadius: '12px' }}>
            <div style={{ fontSize: '11.5px', color: '#78716c', fontWeight: 600 }}>Total Barang Gudang</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#1c1917', marginTop: '4px' }}>
              {totalItemsCount} <span style={{ fontSize: '12px', fontWeight: 500, color: '#78716c' }}>item</span>
            </div>
          </div>

          <div className="card" style={{ padding: '14px 18px', border: '1px solid #ebd9b0', borderRadius: '12px' }}>
            <div style={{ fontSize: '11.5px', color: '#78716c', fontWeight: 600 }}>Sudah Dihitung Fisik</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#b8860b', marginTop: '4px' }}>
              {countedItems.length} <span style={{ fontSize: '12px', fontWeight: 500, color: '#78716c' }}>item</span>
            </div>
          </div>

          <div className="card" style={{ padding: '14px 18px', border: '1px solid #bbf7d0', borderRadius: '12px', background: '#f0fdf4' }}>
            <div style={{ fontSize: '11.5px', color: '#166534', fontWeight: 600 }}>Fisik Sesuai (0 Selisih)</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#15803d', marginTop: '4px' }}>
              {matchedCount} <span style={{ fontSize: '12px', fontWeight: 500, color: '#166534' }}>item</span>
            </div>
          </div>

          <div className="card" style={{ padding: '14px 18px', border: '1px solid #fecaca', borderRadius: '12px', background: varianceCount > 0 ? '#fef2f2' : '#ffffff' }}>
            <div style={{ fontSize: '11.5px', color: varianceCount > 0 ? '#991b1b' : '#78716c', fontWeight: 600 }}>Ada Selisih (Variance)</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: varianceCount > 0 ? '#dc2626' : '#78716c', marginTop: '4px' }}>
              {varianceCount} <span style={{ fontSize: '12px', fontWeight: 500, color: varianceCount > 0 ? '#991b1b' : '#78716c' }}>item</span>
            </div>
          </div>
        </div>

        {/* Batch Tools Toolbar & Filters */}
        <div className="card" style={{
          padding: '14px 20px',
          border: '1.5px solid #ebd9b0',
          borderRadius: '14px 14px 0 0',
          marginBottom: '0',
          borderBottom: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          background: '#fdfbf7'
        }}>
          {/* Quick Batch Automation Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleSetAllToSystem}
              style={{
                backgroundColor: '#ffffff',
                color: '#785711',
                border: '1px solid #ebd9b0',
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
              title="Isi kolom fisik semua barang sama persis dengan angka stok sistem"
            >
              <Sparkles size={13} color="#b8860b" />
              <span>Samakan Semua Fisik = Sistem</span>
            </button>

            <button
              type="button"
              onClick={handleCheckOnlyVariances}
              style={{
                backgroundColor: '#ffffff',
                color: '#991b1b',
                border: '1px solid #fecaca',
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '11.5px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
              title="Centang hanya barang yang memiliki selisih antara stok fisik dan sistem"
            >
              <AlertTriangle size={13} color="#dc2626" />
              <span>Pilih Hanya yang Berselisih</span>
            </button>

            <button
              type="button"
              onClick={handleClearAllPhysical}
              style={{
                backgroundColor: '#ffffff',
                color: '#64748b',
                border: '1px solid #cbd5e1',
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <RotateCcw size={13} />
              <span>Kosongkan Isian Fisik</span>
            </button>
          </div>

          {/* Search & Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {/* Category Filter */}
            <select
              className="form-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              style={{ fontSize: '12px', padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
            >
              <option value="ALL">Semua Kategori</option>
              {categoriesList.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>

            {/* Keyword Search */}
            <div style={{ position: 'relative', width: '220px' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#b8860b' }} />
              <input
                type="text"
                className="form-input"
                placeholder="Cari SKU atau nama barang..."
                value={sheetSearch}
                onChange={(e) => setSheetSearch(e.target.value)}
                style={{ width: '100%', paddingLeft: '32px', fontSize: '12px', borderRadius: '8px' }}
              />
            </div>
          </div>
        </div>

        {/* Batch Items Sheet Table */}
        <div className="table-container" style={{ borderRadius: '0 0 14px 14px', borderTop: 'none', border: '1.5px solid #ebd9b0' }}>
          <table className="data-table" style={{ margin: 0 }}>
            <thead>
              <tr style={{ background: '#fbf7ee', borderBottom: '2px solid #ebd9b0' }}>
                <th style={{ width: '45px', textAlign: 'center' }}>
                  <button
                    type="button"
                    onClick={handleToggleSelectAll}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#785711' }}
                    title="Pilih / Batalkan Semua"
                  >
                    {sheetItems.length > 0 && sheetItems.every(i => i.is_checked) ? (
                      <CheckSquare size={17} color="#b8860b" />
                    ) : (
                      <Square size={17} color="#785711" />
                    )}
                  </button>
                </th>
                <th style={{ color: '#785711', fontSize: '11.5px', fontWeight: 700 }}>BARANG & SKU</th>
                <th style={{ color: '#785711', fontSize: '11.5px', fontWeight: 700 }}>KATEGORI</th>
                <th style={{ color: '#785711', fontSize: '11.5px', fontWeight: 700, textAlign: 'center' }}>SATUAN</th>
                <th style={{ color: '#785711', fontSize: '11.5px', fontWeight: 700, textAlign: 'center' }}>STOK SISTEM</th>
                <th style={{ color: '#785711', fontSize: '11.5px', fontWeight: 700, width: '150px', textAlign: 'center' }}>
                  STOK FISIK AKTUAL *
                </th>
                <th style={{ color: '#785711', fontSize: '11.5px', fontWeight: 700, textAlign: 'center', width: '130px' }}>
                  SELISIH (DIFF)
                </th>
                <th style={{ color: '#785711', fontSize: '11.5px', fontWeight: 700, width: '220px' }}>
                  ALASAN / CATATAN
                </th>
                <th style={{ color: '#785711', fontSize: '11.5px', fontWeight: 700, textAlign: 'center', width: '80px' }}>
                  AKSI
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredSheet.map((item) => {
                const hasValue = item.physical_stock !== '' && !isNaN(parseFloat(item.physical_stock));
                const physQty = hasValue ? parseFloat(item.physical_stock) : null;
                const diff = hasValue ? physQty - item.system_stock : null;

                const isExact = hasValue && diff === 0;
                const isSurplus = hasValue && diff > 0;
                const isDeficit = hasValue && diff < 0;

                return (
                  <tr
                    key={item.item_id}
                    style={{
                      backgroundColor: item.is_checked ? (isDeficit ? '#fff9f9' : isSurplus ? '#f6fdf8' : '#ffffff') : '#f8fafc',
                      opacity: item.is_checked ? 1 : 0.6
                    }}
                  >
                    {/* Checkbox */}
                    <td style={{ textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        checked={item.is_checked}
                        onChange={() => handleToggleCheck(item.item_id)}
                        style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: '#b8860b' }}
                      />
                    </td>

                    {/* Item Name & SKU */}
                    <td>
                      <div style={{ fontWeight: 700, color: '#1c1917', fontSize: '13px' }}>{item.item_name}</div>
                      <div style={{ fontSize: '11px', color: '#78716c', fontFamily: 'monospace' }}>SKU: {item.sku}</div>
                    </td>

                    {/* Category */}
                    <td>
                      <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '4px', backgroundColor: '#f5efe1', color: '#785711', fontWeight: 600 }}>
                        {item.category_name}
                      </span>
                    </td>

                    {/* Unit */}
                    <td style={{ textAlign: 'center', fontWeight: 600, color: '#44403c', fontSize: '12px' }}>
                      {item.unit_name}
                    </td>

                    {/* System Stock */}
                    <td style={{ textAlign: 'center' }}>
                      <span style={{ fontSize: '13.5px', fontWeight: 800, color: '#1c1917' }}>
                        {item.system_stock}
                      </span>
                    </td>

                    {/* Physical Stock Input Field */}
                    <td style={{ textAlign: 'center' }}>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Ketik fisik..."
                        value={item.physical_stock}
                        onChange={(e) => handleRowPhysicalChange(item.item_id, e.target.value)}
                        style={{
                          width: '100%',
                          padding: '7px 10px',
                          borderRadius: '8px',
                          textAlign: 'center',
                          fontWeight: 700,
                          fontSize: '13.5px',
                          border: hasValue ? (isDeficit ? '2px solid #ef4444' : isSurplus ? '2px solid #10b981' : '1.5px solid #ebd9b0') : '1.5px solid #cbd5e1',
                          backgroundColor: '#ffffff',
                          color: '#1c1917',
                          outline: 'none'
                        }}
                      />
                    </td>

                    {/* Difference (Selisih) */}
                    <td style={{ textAlign: 'center' }}>
                      {!hasValue ? (
                        <span style={{ color: '#a8a29e', fontSize: '12px' }}>&mdash;</span>
                      ) : isExact ? (
                        <span style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          backgroundColor: '#f1f5f9',
                          color: '#475569',
                          padding: '3px 8px',
                          borderRadius: '9999px',
                          display: 'inline-block'
                        }}>
                          Sesuai (0)
                        </span>
                      ) : isSurplus ? (
                        <span style={{
                          fontSize: '11.5px',
                          fontWeight: 800,
                          backgroundColor: '#dcfce7',
                          color: '#15803d',
                          border: '1px solid #bbf7d0',
                          padding: '3px 9px',
                          borderRadius: '9999px',
                          display: 'inline-block'
                        }}>
                          +{diff} {item.unit_name}
                        </span>
                      ) : (
                        <span style={{
                          fontSize: '11.5px',
                          fontWeight: 800,
                          backgroundColor: '#fee2e2',
                          color: '#b91c1c',
                          border: '1px solid #fecaca',
                          padding: '3px 9px',
                          borderRadius: '9999px',
                          display: 'inline-block'
                        }}>
                          {diff} {item.unit_name}
                        </span>
                      )}
                    </td>

                    {/* Reason Text Input */}
                    <td>
                      <input
                        type="text"
                        placeholder={diff !== null && diff !== 0 ? 'Wajib/isi alasan selisih...' : 'Catatan opsional...'}
                        value={item.reason}
                        onChange={(e) => handleRowReasonChange(item.item_id, e.target.value)}
                        style={{
                          width: '100%',
                          padding: '6px 10px',
                          borderRadius: '6px',
                          fontSize: '12px',
                          border: '1px solid #e2e8f0',
                          backgroundColor: '#ffffff'
                        }}
                      />
                    </td>

                    {/* Row Quick Action */}
                    <td style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        onClick={() => handleSetSingleToSystem(item.item_id)}
                        style={{
                          fontSize: '10.5px',
                          fontWeight: 700,
                          padding: '4px 8px',
                          backgroundColor: '#fbf7ee',
                          color: '#785711',
                          border: '1px solid #ebd9b0',
                          borderRadius: '6px',
                          cursor: 'pointer'
                        }}
                        title="Isi fisik sama dengan sistem"
                      >
                        = Sistem
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filteredSheet.length === 0 && (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '36px', color: '#78716c' }}>
                    Tidak ada barang ditemukan untuk kriteria pencarian ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Bottom Action Footer inside Sheet */}
          <div style={{
            padding: '16px 20px',
            background: 'linear-gradient(180deg, #fdfbf7 0%, #ffffff 100%)',
            borderTop: '1.5px solid #ebd9b0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px'
          }}>
            <div style={{ fontSize: '13px', color: '#78716c' }}>
              Terpilih: <b style={{ color: '#b8860b' }}>{checkedItems.length}</b> dari {totalItemsCount} barang &bull;{' '}
              Ada Selisih: <b style={{ color: varianceCount > 0 ? '#dc2626' : '#15803d' }}>{varianceCount} barang</b>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className="btn-outline-white"
                style={{ borderRadius: '10px' }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSubmitBatchOpname}
                disabled={isSubmitting}
                className="btn-dark"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  borderRadius: '10px',
                  padding: '10px 22px'
                }}
              >
                <Save size={16} />
                <span>{isSubmitting ? 'Memproses Stock Opname...' : `Simpan & Sesuaikan ${checkedItems.length} Barang`}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW MODE: HISTORY LIST VIEW
  // =========================================================================
  const filteredHistory = historyList.filter(row => 
    (row.opname_number && row.opname_number.toLowerCase().includes((globalSearch || '').toLowerCase())) ||
    (row.warehouse_name && row.warehouse_name.toLowerCase().includes((globalSearch || '').toLowerCase())) ||
    (row.created_by_name && row.created_by_name.toLowerCase().includes((globalSearch || '').toLowerCase()))
  );

  return (
    <div>
      {/* Header Block with Dangau Gold Accents */}
      <div style={{
        background: 'linear-gradient(135deg, #ffffff 0%, #fdfbf7 100%)',
        border: '1.5px solid #ebd9b0',
        borderRadius: '16px',
        padding: '18px 24px',
        marginBottom: '22px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px',
        boxShadow: '0 4px 20px rgba(184, 134, 11, 0.05)'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
            <div style={{
              width: '34px',
              height: '34px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #d4af37 0%, #aa7c11 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              boxShadow: '0 2px 8px rgba(184, 134, 11, 0.25)'
            }}>
              <Package size={18} />
            </div>
            <h1 style={{ fontSize: '20px', fontWeight: 800, color: '#1c1917', margin: 0 }}>
              Audit Stock Opname (Fisik vs Sistem)
            </h1>
            <span style={{
              fontSize: '11px',
              fontWeight: 700,
              backgroundColor: '#fbf7ee',
              color: '#8a6515',
              border: '1px solid #ebd9b0',
              padding: '3px 10px',
              borderRadius: '9999px'
            }}>
              Hotel Dangau Inventory
            </span>
          </div>
          <p style={{ fontSize: '12.5px', color: '#78716c', margin: 0 }}>
            {isMaster ? 'Laporan audit rekonsiliasi fisik persediaan barang hotel di setiap gudang penyimpanan (Read-Only).' : 'Daftar audit rekonsiliasi fisik persediaan barang hotel di setiap gudang penyimpanan.'}
          </p>
        </div>

        {!isMaster && (
          <button
            type="button"
            onClick={() => handleOpenForm()}
            className="btn-dark"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '13px',
              padding: '10px 20px',
              borderRadius: '10px'
            }}
          >
            <Plus size={16} />
            <span>Tambah Stock Opname Massal</span>
          </button>
        )}
      </div>

      {/* Main Table Container */}
      <div className="table-container" style={{ border: '1.5px solid #ebd9b0', borderRadius: '14px', overflow: 'hidden' }}>
        <div className="table-toolbar" style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          background: 'linear-gradient(180deg, #fdfbf7 0%, #ffffff 100%)',
          borderBottom: '1px solid #ebd9b0',
          padding: '14px 20px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#785711' }}>GUDANG:</span>
            <select
              className="form-select"
              value={selectedWarehouse}
              onChange={(e) => setSelectedWarehouse(e.target.value)}
              style={{ fontSize: '12.5px', padding: '6px 12px', border: '1.5px solid #ebd9b0', borderRadius: '8px' }}
            >
              <option value="ALL">Semua Fasilitas Gudang</option>
              <option value="1">White House (WH-DG)</option>
              <option value="2">Warung Dangau (WH-RB)</option>
            </select>
          </div>
          
          <div style={{ position: 'relative', width: '280px' }}>
            <input
              type="text"
              className="form-input"
              placeholder="Cari No. Referensi SO..."
              style={{ width: '100%', paddingLeft: '34px', fontSize: '12.5px', borderRadius: '9999px', border: '1.5px solid #ebd9b0' }}
              value={globalSearch || ''}
              onChange={(e) => setGlobalSearch(e.target.value)}
            />
            <Search size={14} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#b8860b' }} />
          </div>
        </div>

        <table className="data-table" style={{ margin: 0 }}>
          <thead>
            <tr style={{ background: '#fbf7ee', borderBottom: '1.5px solid #ebd9b0' }}>
              <th style={{ color: '#785711', fontSize: '11.5px', fontWeight: 700 }}>TANGGAL AUDIT</th>
              <th style={{ color: '#785711', fontSize: '11.5px', fontWeight: 700 }}>NO. REFERENSI SO</th>
              <th style={{ color: '#785711', fontSize: '11.5px', fontWeight: 700 }}>GUDANG</th>
              <th style={{ color: '#785711', fontSize: '11.5px', fontWeight: 700 }}>PETUGAS AUDITOR</th>
              <th style={{ color: '#785711', fontSize: '11.5px', fontWeight: 700, textAlign: 'center' }}>JUMLAH BARANG</th>
              <th style={{ color: '#785711', fontSize: '11.5px', fontWeight: 700, textAlign: 'center' }}>STATUS</th>
              <th style={{ color: '#785711', fontSize: '11.5px', fontWeight: 700, textAlign: 'center' }}>AKSI</th>
            </tr>
          </thead>
          <tbody>
            {filteredHistory.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', padding: '36px', color: '#78716c', fontSize: '13px' }}>
                  Belum ada riwayat stock opname tercatat.
                </td>
              </tr>
            ) : (
              filteredHistory.map(row => (
                <tr key={row.id}>
                  <td style={{ color: '#78716c', fontSize: '12.5px' }}>
                    {new Date(row.opname_date || row.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </td>
                  <td style={{ fontWeight: 800, color: '#b8860b', fontSize: '13px' }}>{row.opname_number}</td>
                  <td style={{ fontWeight: 600, color: '#1c1917' }}>{row.warehouse_name}</td>
                  <td style={{ color: '#44403c' }}>{row.created_by_name}</td>
                  <td style={{ textAlign: 'center' }}>
                    <span style={{
                      fontSize: '11.5px',
                      fontWeight: 700,
                      backgroundColor: '#fbf7ee',
                      color: '#785711',
                      border: '1px solid #ebd9b0',
                      padding: '2px 8px',
                      borderRadius: '6px'
                    }}>
                      {row.items?.length || 0} Barang
                    </span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="badge-done" style={{ backgroundColor: '#dcfce7', color: '#15803d', border: '1px solid #bbf7d0' }}>
                      {row.status}
                    </span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button
                      type="button"
                      onClick={() => handleOpenDetailModal(row.id)}
                      style={{
                        fontSize: '11.5px',
                        fontWeight: 700,
                        backgroundColor: '#ffffff',
                        color: '#785711',
                        border: '1px solid #ebd9b0',
                        padding: '4px 10px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <Eye size={13} />
                      <span>Rincian</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Detail Stock Opname Items */}
      {selectedDetailSO && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '720px', borderRadius: '14px', border: '1.5px solid #ebd9b0' }}>
            <div className="modal-header" style={{
              background: 'linear-gradient(180deg, #fdfbf7 0%, #ffffff 100%)',
              borderBottom: '1px solid #ebd9b0',
              padding: '16px 20px'
            }}>
              <div>
                <h3 className="modal-title" style={{ fontSize: '16px', fontWeight: 800, color: '#1c1917' }}>
                  Rincian Audit {selectedDetailSO.opname_number}
                </h3>
                <div style={{ fontSize: '12px', color: '#78716c', marginTop: '2px' }}>
                  {selectedDetailSO.warehouse_name} &bull; Auditor: {selectedDetailSO.created_by_name} &bull; {new Date(selectedDetailSO.opname_date || selectedDetailSO.created_at).toLocaleDateString('id-ID')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetailSO(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}
              >
                <X size={18} color="#64748b" />
              </button>
            </div>

            <div className="modal-body" style={{ padding: '20px' }}>
              <div style={{
                background: '#fcfbf8',
                border: '1px solid #ebd9b0',
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '12.5px',
                color: '#44403c',
                marginBottom: '16px'
              }}>
                <span style={{ fontWeight: 700, color: '#785711' }}>Catatan Dokumen:</span> {selectedDetailSO.notes || 'Audit Fisik Persediaan'}
              </div>

              <table className="data-table" style={{ margin: 0 }}>
                <thead>
                  <tr style={{ background: '#fbf7ee' }}>
                    <th style={{ fontSize: '11.5px', color: '#785711' }}>Barang & SKU</th>
                    <th style={{ fontSize: '11.5px', color: '#785711', textAlign: 'center' }}>Sistem</th>
                    <th style={{ fontSize: '11.5px', color: '#785711', textAlign: 'center' }}>Fisik</th>
                    <th style={{ fontSize: '11.5px', color: '#785711', textAlign: 'center' }}>Selisih</th>
                    <th style={{ fontSize: '11.5px', color: '#785711' }}>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedDetailSO.items?.map((it, idx) => {
                    const diff = parseFloat(it.difference || 0);
                    return (
                      <tr key={idx}>
                        <td>
                          <div style={{ fontWeight: 700, color: '#1c1917', fontSize: '12.5px' }}>{it.item_name}</div>
                          <div style={{ fontSize: '10.5px', color: '#78716c' }}>SKU: {it.sku}</div>
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: 600 }}>{it.system_stock} {it.unit_name}</td>
                        <td style={{ textAlign: 'center', fontWeight: 700, color: '#1c1917' }}>{it.physical_stock} {it.unit_name}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{
                            fontSize: '11px',
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: '9999px',
                            backgroundColor: diff === 0 ? '#f1f5f9' : diff > 0 ? '#dcfce7' : '#fee2e2',
                            color: diff === 0 ? '#475569' : diff > 0 ? '#15803d' : '#b91c1c'
                          }}>
                            {diff > 0 ? `+${diff}` : diff}
                          </span>
                        </td>
                        <td style={{ fontSize: '12px', color: '#78716c', fontStyle: 'italic' }}>
                          {it.reason || '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="modal-footer" style={{ padding: '14px 20px', borderTop: '1px solid #ebd9b0', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setSelectedDetailSO(null)}
                className="btn-dark"
                style={{ padding: '8px 18px', fontSize: '12.5px', borderRadius: '8px' }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StokOpname;
