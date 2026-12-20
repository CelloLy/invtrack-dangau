import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Calendar,
  Search,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Barcode,
  Home,
  Save,
  Clock,
  Plus,
  Truck,
  Check
} from 'lucide-react';
import Pagination from '../components/Pagination';

const BarangMasuk = () => {
  const { isMaster, selectedWarehouse, globalSearch, setGlobalSearch } = useAuth();
  const [viewMode, setViewMode] = useState('list'); // 'list' (Image 2) or 'form' (Image 3)

  const [receipts, setReceipts] = useState([]);
  const [itemsList, setItemsList] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters state (Image 2)
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filterSupplier, setFilterSupplier] = useState('');

  const searchSKU = globalSearch;
  const setSearchSKU = setGlobalSearch;

  // Form State
  const [formData, setFormData] = useState({
    po_id: '',
    receipt_date: new Date().toISOString().split('T')[0],
    item_name: '',
    item_id: '',
    quantity: '',
    unit_name: 'PCS',
    warehouse_id: '1',
    supplier_id: '',
    notes: '',
    attachment_url: ''
  });

  const [submitting, setSubmitting] = useState(false);
  const [alertMsg, setAlertMsg] = useState(null);

  // Other input states
  const [isOtherUnit, setIsOtherUnit] = useState(false);
  const [isOtherSupplier, setIsOtherSupplier] = useState(false);
  const [newSupplierName, setNewSupplierName] = useState('');

  const fetchData = async () => {
    try {
      setLoading(true);
      const whParam = selectedWarehouse !== 'ALL' ? `?warehouse_id=${selectedWarehouse}` : '';
      const [grRes, itemsRes, whRes, supRes, poRes] = await Promise.all([
        api.get(`/goods-receipts${whParam}`),
        api.get('/items'),
        api.get('/warehouses'),
        api.get('/suppliers'),
        api.get('/purchase-orders')
      ]);

      setReceipts(grRes.data);
      setItemsList(itemsRes.data);
      setWarehouses(whRes.data);
      setSuppliers(supRes.data);
      setPurchaseOrders(poRes.data);
      if (whRes.data.length > 0 && !formData.warehouse_id) {
        setFormData(prev => ({ ...prev, warehouse_id: whRes.data[0].id.toString() }));
      }
    } catch (err) {
      console.error('Error loading goods receipts data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedWarehouse]);

  // Table Data Mapping
  const defaultTableRows = [
    { id: 1, date: '2023-10-27 08:30', warehouse: 'Gudang Dangau', item_name: 'Besi Beton 12mm Polos', qty: '500', unit: 'Btg', source: 'PT Mitra Bangunan Abadi' },
    { id: 2, date: '2023-10-27 09:15', warehouse: 'Gudang Rumah Bos', item_name: 'Semen Gresik 40kg', qty: '1,200', unit: 'Sak', source: 'Distributor Utama' },
    { id: 3, date: '2023-10-26 14:20', warehouse: 'Gudang Dangau', item_name: 'Pipa PVC AW 4" Wavin', qty: '250', unit: 'Btg', source: 'PT Tirta Makmur' },
  ];

  const tableDataList = receipts.length > 0
    ? receipts.map(gr => ({
      id: gr.id,
      date: new Date(gr.receipt_date).toISOString().replace('T', ' ').substring(0, 16),
      warehouse: gr.warehouse_name || (gr.warehouse_code === 'WH-DG' ? 'Gudang Dangau' : 'Gudang Rumah Bos'),
      item_name: gr.items && gr.items[0] ? gr.items[0].item_name : 'Barang Masuk',
      qty: gr.items && gr.items[0] ? parseFloat(gr.items[0].quantity).toLocaleString('id-ID') : '1',
      unit: gr.items && gr.items[0] ? gr.items[0].unit_name : 'Pcs',
      source: gr.supplier_name || 'Penerimaan Langsung'
    }))
    : defaultTableRows;

  // Filtered rows
  const filteredRows = tableDataList.filter(row => {
    const matchesSearch = row.item_name.toLowerCase().includes(searchSKU.toLowerCase()) ||
      row.source.toLowerCase().includes(searchSKU.toLowerCase());
    const matchesSupplier = !filterSupplier || row.source.toLowerCase().includes(filterSupplier.toLowerCase());

    let matchesDate = true;
    if (startDate || endDate) {
      // row.date format is like '2023-10-27 08:30'
      const rowDate = new Date(row.date);
      rowDate.setHours(0, 0, 0, 0);

      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        if (rowDate < start) matchesDate = false;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(0, 0, 0, 0);
        if (rowDate > end) matchesDate = false;
      }
    }

    return matchesSearch && matchesSupplier && matchesDate;
  });

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 10;

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchSKU, filterSupplier, startDate, endDate]);

  const indexOfLastRow = currentPage * rowsPerPage;
  const indexOfFirstRow = indexOfLastRow - rowsPerPage;
  const currentRows = filteredRows.slice(indexOfFirstRow, indexOfLastRow);

  const handleApplyFilter = () => {
    // Filter is already applied dynamically.
  };

  // Recent items side card
  const recentReceiptsSideList = receipts.length > 0
    ? receipts.slice(0, 4).map(gr => ({
      id: gr.id,
      item_name: gr.items && gr.items[0] ? gr.items[0].item_name : 'Barang Masuk',
      wh: gr.warehouse_code || 'WH-DG',
      qty: `+${gr.items && gr.items[0] ? parseFloat(gr.items[0].quantity).toLocaleString('id-ID') : 0} ${gr.items && gr.items[0]?.unit_name || ''}`
    }))
    : [
      { id: 1, item_name: 'Pelumas Industri', wh: 'WH-DG', qty: '+50 BOX' },
      { id: 2, item_name: 'Baja Bearing 12mm', wh: 'WH-RB', qty: '+2000 PCS' },
      { id: 3, item_name: 'Karton Bergelombang', wh: 'WH-DG', qty: '+5 PLT' },
      { id: 4, item_name: 'Sarung Tangan', wh: 'WH-DG', qty: '+100 PR' },
    ];

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    if (!formData.item_name.trim()) {
      setAlertMsg({ type: 'error', text: 'Nama barang wajib diisi!' });
      return;
    }
    const qty = parseFloat(formData.quantity);
    if (isNaN(qty) || qty <= 0) {
      setAlertMsg({ type: 'error', text: 'Jumlah barang harus lebih besar dari 0!' });
      return;
    }
    if (!formData.attachment_url) {
      setAlertMsg({ type: 'error', text: 'Dokumentasi surat jalan atau foto bukti wajib dilampirkan!' });
      return;
    }

    try {
      setSubmitting(true);
      setAlertMsg(null);

      const cleanName = formData.item_name.trim();

      // Find or match item in database
      let targetItem = itemsList.find(i =>
        (formData.item_id && i.id.toString() === formData.item_id.toString()) ||
        i.item_name.toLowerCase() === cleanName.toLowerCase() ||
        i.sku.toLowerCase() === cleanName.toLowerCase()
      );

      // If item does not exist yet, create it automatically in database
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

      let finalSupplierId = formData.supplier_id ? parseInt(formData.supplier_id, 10) : (suppliers[0]?.id || 1);

      if (isOtherSupplier && newSupplierName.trim()) {
        const supRes = await api.post('/suppliers', {
          supplier_name: newSupplierName.trim(),
          contact_info: '-',
          address: '-'
        });
        finalSupplierId = supRes.data?.supplier?.id || supRes.data?.id || 1;
      }

      const payload = {
        po_id: formData.po_id ? parseInt(formData.po_id, 10) : null,
        warehouse_id: parseInt(formData.warehouse_id, 10) || 1,
        supplier_id: finalSupplierId,
        receipt_date: formData.receipt_date,
        notes: formData.notes || 'Penerimaan barang masuk',
        attachment_url: formData.attachment_url || '',
        items: [
          {
            item_id: targetItem.id,
            quantity: qty
          }
        ]
      };

      await api.post('/goods-receipts', payload);

      setAlertMsg({
        type: 'success',
        text: 'Data berhasil disimpan dan stok telah diperbarui'
      });

      await fetchData();
      handleResetForm();

      setTimeout(() => {
        setViewMode('list');
        setAlertMsg(null);
      }, 1500);

    } catch (err) {
      console.error('Error submit goods receipt:', err);
      let errMsg = err.response?.data?.message || err.message || 'Gagal menyimpan penerimaan barang.';
      if (errMsg.toLowerCase().includes('token') || errMsg.toLowerCase().includes('kadaluarsa')) {
        errMsg = 'Sesi login Anda telah berakhir. Mengalihkan ke halaman login...';
      }
      setAlertMsg({ type: 'error', text: errMsg });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setFormData({
      po_id: '',
      receipt_date: new Date().toISOString().split('T')[0],
      item_name: '',
      item_id: '',
      quantity: '',
      unit_name: 'PCS',
      warehouse_id: warehouses[0]?.id?.toString() || '1',
      supplier_id: suppliers[0]?.id?.toString() || '',
      notes: '',
      attachment_url: ''
    });
    setIsOtherUnit(false);
    setIsOtherSupplier(false);
    setNewSupplierName('');
  };

  const handleSelectPO = (poId) => {
    if (!poId) {
      setFormData(prev => ({ ...prev, po_id: '' }));
      return;
    }
    const selectedPo = purchaseOrders.find(p => p.id.toString() === poId.toString());
    if (selectedPo) {
      const firstItem = selectedPo.items && selectedPo.items[0];
      setFormData(prev => ({
        ...prev,
        po_id: poId,
        supplier_id: selectedPo.supplier_id ? selectedPo.supplier_id.toString() : prev.supplier_id,
        warehouse_id: selectedPo.warehouse_id ? selectedPo.warehouse_id.toString() : prev.warehouse_id,
        item_name: firstItem ? firstItem.item_name : prev.item_name,
        item_id: firstItem && firstItem.item_id ? firstItem.item_id.toString() : prev.item_id,
        quantity: firstItem ? parseFloat(firstItem.quantity).toString() : prev.quantity,
        unit_name: firstItem && firstItem.unit_name ? firstItem.unit_name : prev.unit_name,
        notes: `Penerimaan dari ${selectedPo.po_number}${selectedPo.notes ? ' (' + selectedPo.notes + ')' : ''}`
      }));
    }
  };

  // Render Form View
  if (viewMode === 'form') {
    return (
      <div>
        {/* Page Title Header */}
        <div className="page-header-block">
          <div>
            <h1 className="page-title">Penerimaan Barang</h1>
            <p className="page-description">Daftarkan barang baru yang masuk ke fasilitas gudang.</p>
          </div>
          <div style={{ fontSize: '13px', color: '#64748b', fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Calendar size={14} />
            <span>Tanggal Sistem: {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          </div>
        </div>

        {/* Alert Notification */}
        {alertMsg && (
          <div style={{
            padding: '12px 16px',
            marginBottom: '16px',
            borderRadius: '8px',
            fontWeight: 600,
            fontSize: '14px',
            backgroundColor: alertMsg.type === 'success' ? '#dcfce7' : '#fee2e2',
            color: alertMsg.type === 'success' ? '#15803d' : '#b91c1c',
            border: `1px solid ${alertMsg.type === 'success' ? '#bbf7d0' : '#fecaca'}`
          }}>
            {alertMsg.text}
          </div>
        )}

        {/* 2 Column Layout */}
        <div className="form-2col-layout">
          {/* Left Column: Detail Penerimaan Card */}
          <div className="card">
            <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '16px' }}>Detail Penerimaan</h3>

            <form onSubmit={handleSubmitForm}>
              {/* Optional PO Selector */}
              <div className="form-group-custom" style={{ marginBottom: '16px' }}>
                <label className="form-label-custom">NOMOR PESANAN PEMBELIAN / PO (OPSIONAL)</label>
                <select
                  className="form-input-custom"
                  style={{ width: '100%', cursor: 'pointer', backgroundColor: '#f8fafc', fontWeight: 600 }}
                  value={formData.po_id}
                  onChange={(e) => handleSelectPO(e.target.value)}
                >
                  <option value="">-- Penerimaan Langsung (Tanpa PO) --</option>
                  {purchaseOrders
                    .filter(po => po.status !== 'Diterima' && po.status !== 'Dibatalkan')
                    .map(po => (
                      <option key={po.id} value={po.id}>
                        {po.po_number} - {po.supplier_name} ({po.status || 'Dipesan'})
                      </option>
                    ))}
                </select>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                  💡 Jika barang berasal dari PO yang sudah diterbitkan, pilih PO di atas agar data terisi otomatis dan status PO berubah menjadi 'Diterima'.
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px', marginBottom: '16px' }}>
                <div>
                  <label className="form-label-custom">NAMA BARANG *</label>
                  <div className="form-input-icon-wrapper" style={{ position: 'relative' }}>
                    <Barcode className="form-input-icon" size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b', pointerEvents: 'none', zIndex: 10 }} />
                    <input
                      type="text"
                      list="items-datalist-options"
                      className="form-input-custom"
                      style={{ paddingLeft: '36px', width: '100%' }}
                      placeholder="Ketik atau pilih nama barang..."
                      value={formData.item_name}
                      onChange={(e) => {
                        const val = e.target.value;
                        const matchedItem = itemsList.find(i => i.item_name === val);
                        setFormData({
                          ...formData,
                          item_name: val,
                          item_id: matchedItem ? matchedItem.id.toString() : ''
                        });
                      }}
                      required
                    />
                    <datalist id="items-datalist-options">
                      {itemsList.map(item => (
                        <option key={item.id} value={item.item_name}>
                          Stok: {item.total_stock}
                        </option>
                      ))}
                    </datalist>
                  </div>
                </div>

                <div>
                  <label className="form-label-custom">TANGGAL PENERIMAAN *</label>
                  <input
                    type="date"
                    className="form-input-custom"
                    style={{ width: '100%' }}
                    value={formData.receipt_date}
                    max={new Date().toISOString().split('T')[0]}
                    onChange={(e) => setFormData({ ...formData, receipt_date: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }} className="form-group-custom">
                <div>
                  <label className="form-label-custom">JUMLAH *</label>
                  <input
                    type="number"
                    step="any"
                    className="form-input-custom"
                    style={{ textAlign: 'right' }}
                    placeholder="0"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="form-label-custom">SATUAN</label>
                  {isOtherUnit ? (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        className="form-input-custom"
                        style={{ flex: 1 }}
                        placeholder="Ketik satuan baru..."
                        value={formData.unit_name}
                        onChange={(e) => setFormData({ ...formData, unit_name: e.target.value })}
                        autoFocus
                      />
                      <button type="button" onClick={() => { setIsOtherUnit(false); setFormData({ ...formData, unit_name: 'PCS' }) }} className="btn-outline-white" style={{ padding: '0 12px' }}>Batal</button>
                    </div>
                  ) : (
                    <select
                      className="form-input-custom"
                      value={formData.unit_name}
                      onChange={(e) => {
                        if (e.target.value === 'Other') {
                          setIsOtherUnit(true);
                          setFormData({ ...formData, unit_name: '' });
                        } else {
                          setFormData({ ...formData, unit_name: e.target.value });
                        }
                      }}
                    >
                      <option value="PCS">PCS - Pieces</option>
                      <option value="Btg">Btg - Batang</option>
                      <option value="Sak">Sak - Sak</option>
                      <option value="Box">Box - Box</option>
                      <option value="KG">KG - Kilogram</option>
                      <option value="Pail">Pail - Pail</option>
                      <option value="Roll">Roll - Roll</option>
                      <option value="Btl">Btl - Botol</option>
                      <option value="Other">+ Lainnya (Ketik Sendiri)</option>
                    </select>
                  )}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }} className="form-group-custom">
                <div>
                  <label className="form-label-custom">GUDANG TUJUAN *</label>
                  <div className="form-input-icon-wrapper" style={{ position: 'relative' }}>
                    <Home className="form-input-icon" size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b', pointerEvents: 'none', zIndex: 10 }} />
                    <select
                      className="form-input-custom"
                      style={{ paddingLeft: '36px', width: '100%', cursor: 'pointer' }}
                      value={formData.warehouse_id}
                      onChange={(e) => setFormData({ ...formData, warehouse_id: e.target.value })}
                    >
                      {warehouses && warehouses.length > 0 ? (
                        warehouses.map(w => (
                          <option key={w.id} value={w.id.toString()}>
                            {w.warehouse_code}: {w.warehouse_name}
                          </option>
                        ))
                      ) : (
                        <>
                          <option value="1">WH-DG: Gudang Dangau</option>
                          <option value="2">WH-RB: Gudang Rumah Bos</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="form-label-custom">SUPPLIER / SUMBER *</label>
                  {isOtherSupplier ? (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        className="form-input-custom"
                        style={{ flex: 1 }}
                        placeholder="Ketik nama supplier baru..."
                        value={newSupplierName}
                        onChange={(e) => setNewSupplierName(e.target.value)}
                        autoFocus
                      />
                      <button type="button" onClick={() => { setIsOtherSupplier(false); setNewSupplierName(''); setFormData({ ...formData, supplier_id: '' }) }} className="btn-outline-white" style={{ padding: '0 12px' }}>Batal</button>
                    </div>
                  ) : (
                    <div className="form-input-icon-wrapper" style={{ position: 'relative' }}>
                      <Truck className="form-input-icon" size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b', pointerEvents: 'none', zIndex: 10 }} />
                      <select
                        className="form-input-custom"
                        style={{ paddingLeft: '36px', width: '100%', cursor: 'pointer' }}
                        value={formData.supplier_id}
                        onChange={(e) => {
                          if (e.target.value === 'Other') {
                            setIsOtherSupplier(true);
                            setFormData({ ...formData, supplier_id: 'NEW' });
                          } else {
                            setFormData({ ...formData, supplier_id: e.target.value });
                          }
                        }}
                      >
                        <option value="">Pilih Supplier...</option>
                        {suppliers && suppliers.length > 0 && suppliers.map(s => (
                          <option key={s.id} value={s.id.toString()}>
                            {s.supplier_name}
                          </option>
                        ))}
                        <option value="Other">+ Lainnya (Ketik Sendiri)</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>

              <div className="form-group-custom">
                <label className="form-label-custom">CATATAN PENERIMAAN</label>
                <textarea
                  className="form-input-custom"
                  rows="4"
                  placeholder="Catatan kondisi, referensi PO, atau detail pengiriman..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                ></textarea>
              </div>

              <div className="form-group-custom">
                <label className="form-label-custom">DOKUMENTASI SURAT JALAN / FOTO BUKTI (Wajib) *</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <input
                    type="file"
                    className="form-input-custom"
                    accept="image/*,.pdf"
                    multiple
                    required
                    onChange={(e) => {
                      const files = Array.from(e.target.files);
                      if (files.length > 0) {
                        const fileNames = files.map(f => f.name).join(', ');
                        setFormData({ ...formData, attachment_url: fileNames });
                      } else {
                        setFormData({ ...formData, attachment_url: '' });
                      }
                    }}
                    style={{ padding: '8px', fontSize: '13px', border: '1px dashed #cbd5e1', cursor: 'pointer', flex: 1 }}
                  />
                  {formData.attachment_url && (
                    <span style={{ fontSize: '12px', color: '#16a34a', fontWeight: 600, display: 'flex', alignItems: 'center', whiteSpace: 'nowrap' }}>
                      <Check size={14} style={{ marginRight: '4px' }} />
                      {formData.attachment_url.includes(',') ? 'Beberapa file dilampirkan' : 'Dilampirkan'}
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                <button type="button" onClick={handleResetForm} className="btn-outline-white">
                  Bersihkan Formulir
                </button>
                <button type="submit" disabled={submitting} className="btn-dark">
                  <Save size={16} />
                  <span>{submitting ? 'Menyimpan...' : 'Kirim Penerimaan'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Right Column: Penerimaan Terbaru Side Card */}
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={16} color="#0f172a" />
                <h3 style={{ fontSize: '15px', fontWeight: 700 }}>Penerimaan Terbaru</h3>
              </div>
              <button
                onClick={() => setViewMode('list')}
                style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '12px', cursor: 'pointer', fontStyle: 'italic' }}
              >
                Lihat Semua
              </button>
            </div>

            <div>
              {recentReceiptsSideList.map(item => (
                <div key={item.id} className="recent-list-item">
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 500, color: '#334155' }}>{item.item_name}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span className="badge-wh-pill" style={{ backgroundColor: '#dbeafe', color: '#1d4ed8', fontSize: '10px', fontWeight: 700, padding: '2px 6px', marginRight: '8px' }}>
                      {item.wh}
                    </span>
                    <span style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>{item.qty}</span>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: '24px', textAlign: 'center', fontSize: '11px', color: '#94a3b8', borderTop: '1px solid #f1f5f9', paddingTop: '12px' }}>
              Terakhir diperbarui: Baru saja
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Render Image 2: Table List View
  return (
    <div>
      {/* Page Title & Button */}
      <div className="page-header-block">
        <div>
          <h1 className="page-title">Riwayat Barang Masuk (IN)</h1>
          <p className="page-description">Kelola dan pantau riwayat penerimaan barang masuk.</p>
        </div>

        {!isMaster && (
          <button onClick={() => setViewMode('form')} className="btn-dark">
            <Plus size={16} />
            <span>Tambah Penerimaan</span>
          </button>
        )}
      </div>

      {/* Filter Toolbar Box (Image 2) */}
      <div className="table-filters-container">
        <div className="filter-group" style={{ display: 'flex', gap: '10px' }}>
          <div style={{ flex: 1 }}>
            <label className="filter-label">DARI TANGGAL</label>
            <input
              type="date"
              className="form-input"
              style={{ width: '100%', paddingLeft: '12px' }}
              value={startDate}
              max={new Date().toISOString().split('T')[0]}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label className="filter-label">SAMPAI TANGGAL</label>
            <input
              type="date"
              className="form-input"
              style={{ width: '100%', paddingLeft: '12px' }}
              value={endDate}
              max={new Date().toISOString().split('T')[0]}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
        </div>

        <div className="filter-group">
          <label className="filter-label">PEMASOK / SUMBER</label>
          <select
            className="form-select"
            value={filterSupplier}
            onChange={(e) => setFilterSupplier(e.target.value)}
          >
            <option value="">Semua Pemasok</option>
            {suppliers.map(s => (
              <option key={s.id} value={s.supplier_name}>{s.supplier_name}</option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label className="filter-label">NAMA BARANG</label>
          <div style={{ position: 'relative' }}>
            <input
              type="text"
              className="form-input"
              placeholder="Cari nama barang..."
              style={{ width: '100%', paddingLeft: '32px' }}
              value={searchSKU}
              onChange={(e) => setSearchSKU(e.target.value)}
            />
            <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
          </div>
        </div>

        <div className="filter-group">
          <button className="btn-gray" onClick={handleApplyFilter}>
            <SlidersHorizontal size={14} />
            <span>Terapkan Filter</span>
          </button>
        </div>
      </div>

      {/* Main Table Container */}
      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>TANGGAL</th>
              <th>DITERIMA DI GUDANG</th>
              <th>NAMA BARANG</th>
              <th>JUMLAH</th>
              <th>SATUAN</th>
              <th>SUMBER</th>
            </tr>
          </thead>
          <tbody>
            {currentRows.map((row) => (
              <tr key={row.id}>
                <td style={{ color: '#64748b', fontSize: '12.5px' }}>{row.date}</td>
                <td>
                  <span className="badge-wh-pill">{row.warehouse}</span>
                </td>
                <td style={{ fontWeight: 600, color: '#0f172a' }}>{row.item_name}</td>
                <td style={{ fontWeight: 700 }}>{row.qty}</td>
                <td style={{ color: '#64748b' }}>{row.unit}</td>
                <td style={{ color: '#475569' }}>{row.source}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Pagination Bar */}
        <Pagination
          currentPage={currentPage}
          totalItems={filteredRows.length}
          itemsPerPage={rowsPerPage}
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
};

export default BarangMasuk;
