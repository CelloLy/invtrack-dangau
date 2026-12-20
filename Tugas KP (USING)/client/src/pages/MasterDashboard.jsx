import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { 
  CreditCard, 
  FileText, 
  Check, 
  X, 
  AlertTriangle, 
  Clock, 
  Package, 
  LogIn, 
  LogOut as LogOutIcon, 
  ArrowRight, 
  ShieldAlert, 
  AlertCircle,
  Eye,
  Search,
  SlidersHorizontal,
  Printer,
  Boxes
} from 'lucide-react';
import { Link } from 'react-router-dom';
import MasterPrintReportModal from '../components/MasterPrintReportModal';
import RejectPRModal from '../components/RejectPRModal';

const MasterDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { user, isMaster, isAdmin, isGudang, selectedWarehouse, globalSearch, triggerTempBadge } = useAuth();
  const isPetugasStock = isGudang || user?.role_name === 'Petugas Gudang' || user?.role_name === 'Petugas Stock';

  // Master Official Print Report Modal State
  const [showPrintModal, setShowPrintModal] = useState(false);

  // Review Modal & Reject Modal State
  const [reviewModalItem, setReviewModalItem] = useState(null);
  const [rejectModalItem, setRejectModalItem] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);
  const [stockTab, setStockTab] = useState('emergency'); // 'emergency', 'expiring', 'low'
  const [adminPrTab, setAdminPrTab] = useState('pending'); // 'pending' or 'all'

  // Master Inventory List State
  const [inventoryList, setInventoryList] = useState([]);
  const [invCategoryFilter, setInvCategoryFilter] = useState('ALL');
  const [invStatusFilter, setInvStatusFilter] = useState('ALL');
  const [invWarehouseFilter, setInvWarehouseFilter] = useState('ALL');
  const [invSearchQuery, setInvSearchQuery] = useState('');
  const [selectedItemDetail, setSelectedItemDetail] = useState(null);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const params = selectedWarehouse && selectedWarehouse !== 'ALL' ? { warehouse_id: selectedWarehouse } : {};
      const [dashRes, invRes] = await Promise.all([
        api.get('/dashboard/master', { params }),
        api.get('/inventory', { params })
      ]);
      setData(dashRes.data);
      if (Array.isArray(invRes.data)) {
        setInventoryList(invRes.data);
      }
    } catch (err) {
      console.error('Error loading dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [selectedWarehouse]);

  // Handle Approve Action for PR (Connected to PostgreSQL DB -> Auto Creates PO & Enters Pesanan Pembelian)
  const handleApprovePR = async (prId, prNumber) => {
    try {
      const res = await api.put(`/purchase-requests/${prId}/approve`);
      if (triggerTempBadge) {
        triggerTempBadge('1', 5000);
      }
      setToastMsg(`Permintaan ${prNumber || ''} Disetujui! Stok otomatis bertambah.`);
      if (reviewModalItem && reviewModalItem.id === prId) {
        setReviewModalItem(null);
      }
      await fetchDashboardData();
    } catch (err) {
      console.error('Approve PR error:', err);
      const errMsg = err.response?.data?.message || err.message || 'Gagal menyetujui permintaan.';
      setToastMsg(`Gagal: ${errMsg}`);
    } finally {
      setTimeout(() => setToastMsg(null), 3500);
    }
  };

  // Handle Reject Action for PR
  const handleRejectPR = async (prId, prNumber) => {
    try {
      await api.put(`/purchase-requests/${prId}/reject`);
      setToastMsg(`Permintaan ${prNumber || ''} Ditolak`);
      if (reviewModalItem && reviewModalItem.id === prId) {
        setReviewModalItem(null);
      }
      await fetchDashboardData();
    } catch (err) {
      console.error('Reject PR error:', err);
      const errMsg = err.response?.data?.message || err.message || 'Gagal menolak permintaan.';
      setToastMsg(`Gagal: ${errMsg}`);
    } finally {
      setTimeout(() => setToastMsg(null), 3500);
    }
  };

  // Open Review Detail Modal
  const handleOpenReviewModal = (item) => {
    setReviewModalItem(item);
  };

  if (loading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
        Memuat Dasbor InvTrack Pro...
      </div>
    );
  }

  // Extract warehouse totals from DB data
  const whWhiteHouse = data?.warehouses_summary?.find((w) => w.warehouse_code === 'WH-DG' || w.warehouse_name.toLowerCase().includes('white')) || { total_value: 104610000, total_units: 861 };
  const whWarungDangau = data?.warehouses_summary?.find((w) => w.warehouse_code === 'WH-RB' || w.warehouse_name.toLowerCase().includes('dangau')) || { total_value: 104610000, total_units: 861 };

  const whWhiteHouseValue = parseFloat(whWhiteHouse.total_value || 104610000);
  const whWhiteHouseUnits = parseFloat(whWhiteHouse.total_units || 861);

  const whWarungDangauValue = parseFloat(whWarungDangau.total_value || 104610000);
  const whWarungDangauUnits = parseFloat(whWarungDangau.total_units || 861);

  // Synchronized Purchase Orders from DB
  const defaultRecentOrders = [
    { id: 1, po_number: 'PO-2026-0891', supplier_name: 'Distributor Utama F&B', date: '31 Agu 2026', amount: 8200000.00, status: 'Terkirim' },
    { id: 2, po_number: 'PO-2026-0890', supplier_name: 'PT Mitra Bangunan Abadi', date: '2 Sep 2026', amount: 12450000.00, status: 'Diproses' },
  ];

  const recentOrdersList = data?.recent_orders?.length > 0
    ? data.recent_orders.map((po) => ({
        id: po.id,
        po_number: po.po_number,
        supplier_name: po.supplier_name,
        date: new Date(po.po_date || po.created_at || Date.now()).toLocaleDateString('id-ID', { month: 'short', day: 'numeric', year: 'numeric' }),
        amount: parseFloat(po.total_amount || 0),
        status: po.status === 'Diterima' ? 'Terkirim' : 'Diproses'
      }))
    : defaultRecentOrders;

  // Synchronized Pending PR Approvals from DB
  const defaultPendingApprovals = [
    {
      id: 1,
      pr_number: 'PR-2026-001',
      date: '28-08-2026',
      priority: 'Tinggi',
      role: 'Petugas Gudang',
      warehouse_name: 'White House',
      notes: 'Restok darurat bahan pokok harian',
      items: [
        { item_name: 'Pelumas Industri 5L', sku: 'PRD-8820-WHT', quantity: '20', unit_name: 'BTL', urgency: 'Tinggi' },
        { item_name: 'Sarung Tangan Kerja', sku: 'PRD-8821-WHT', quantity: '50', unit_name: 'PRS', urgency: 'Sedang' }
      ]
    },
    {
      id: 2,
      pr_number: 'PR-2026-002',
      date: '28-08-2026',
      priority: 'Sedang',
      role: 'Petugas Gudang',
      warehouse_name: 'Warung Dangau',
      notes: 'Pengajuan rutin persediaan bulanan',
      items: [
        { item_name: 'Kabel Supreme NYM 3x2.5mm', sku: 'PRD-9901-DNG', quantity: '10', unit_name: 'Roll', urgency: 'Sedang' }
      ]
    },
  ];

  const pendingList = Array.isArray(data?.pending_requests)
    ? data.pending_requests.map((pr) => {
        const hasTinggi = pr.items && pr.items.some(i => i.urgency === 'Tinggi');
        const firstUrgency = pr.items && pr.items[0] ? pr.items[0].urgency : null;
        return {
          id: pr.id,
          pr_number: pr.pr_number,
          date: new Date(pr.created_at || Date.now()).toLocaleDateString('id-ID'),
          priority: hasTinggi ? 'Tinggi' : (firstUrgency || 'Sedang'),
          role: pr.requester_name || 'Petugas Gudang',
          requester_phone: pr.requester_phone || '+62 812-5509-8112',
          warehouse_name: pr.warehouse_name || 'Gudang Dangau',
          notes: pr.notes || 'Pengajuan barang persediaan',
          rejection_reason: pr.rejection_reason || '',
          items: pr.items || []
        };
      })
    : defaultPendingApprovals;

  const filteredRecentOrders = recentOrdersList.filter(po =>
    po.po_number.toLowerCase().includes(globalSearch.toLowerCase()) ||
    po.supplier_name.toLowerCase().includes(globalSearch.toLowerCase())
  );

  const filteredPendingList = pendingList.filter(pr =>
    (pr.pr_number && pr.pr_number.toLowerCase().includes(globalSearch.toLowerCase())) ||
    pr.role.toLowerCase().includes(globalSearch.toLowerCase())
  );

  // All recent PR requests for Admin/Master history view
  const allRequestsList = Array.isArray(data?.all_requests)
    ? data.all_requests.map((pr) => {
        const hasTinggi = pr.items && pr.items.some(i => i.urgency === 'Tinggi');
        const firstUrgency = pr.items && pr.items[0] ? pr.items[0].urgency : null;
        return {
          id: pr.id,
          pr_number: pr.pr_number,
          date: new Date(pr.created_at || Date.now()).toLocaleDateString('id-ID'),
          priority: hasTinggi ? 'Tinggi' : (firstUrgency || 'Sedang'),
          role: pr.requester_name || 'Petugas Gudang',
          requester_phone: pr.requester_phone || '+62 812-5509-8112',
          warehouse_name: pr.warehouse_name || 'Gudang Dangau',
          notes: pr.notes || 'Pengajuan barang persediaan',
          status: pr.status || 'Menunggu',
          rejection_reason: pr.rejection_reason || '',
          items: pr.items || []
        };
      })
    : pendingList;

  const filteredAllRequests = allRequestsList.filter(pr =>
    (pr.pr_number && pr.pr_number.toLowerCase().includes(globalSearch.toLowerCase())) ||
    pr.role.toLowerCase().includes(globalSearch.toLowerCase()) ||
    (pr.notes && pr.notes.toLowerCase().includes(globalSearch.toLowerCase()))
  );

  const recentReceiptsList = data?.recent_receipts || [];
  const recentIssuesList = data?.recent_issues || [];

  const filteredReceipts = recentReceiptsList.filter(gr => 
    (gr.gr_number && gr.gr_number.toLowerCase().includes(globalSearch.toLowerCase())) ||
    (gr.supplier_name && gr.supplier_name.toLowerCase().includes(globalSearch.toLowerCase()))
  );

  const filteredIssues = recentIssuesList.filter(gi => 
    (gi.gi_number && gi.gi_number.toLowerCase().includes(globalSearch.toLowerCase())) ||
    (gi.outlet_name && gi.outlet_name.toLowerCase().includes(globalSearch.toLowerCase()))
  );

  // Dynamic actions count badge matching exact pending list length
  const actionsCount = pendingList.length;

  // Petugas Stock Data
  const emergencyStockList = data?.emergency_stock_items || [];
  const expiringList = data?.expiring_items || [];
  const lowStockList = data?.low_stock_items || [];

  const filteredEmergencyList = emergencyStockList.filter(item =>
    item.item_name.toLowerCase().includes(globalSearch.toLowerCase()) ||
    item.sku.toLowerCase().includes(globalSearch.toLowerCase()) ||
    (item.warehouse_code && item.warehouse_code.toLowerCase().includes(globalSearch.toLowerCase())) ||
    (item.warehouse_name && item.warehouse_name.toLowerCase().includes(globalSearch.toLowerCase()))
  );

  const filteredExpiringList = expiringList.filter(item =>
    item.item_name.toLowerCase().includes(globalSearch.toLowerCase()) ||
    item.sku.toLowerCase().includes(globalSearch.toLowerCase()) ||
    (item.warehouse_code && item.warehouse_code.toLowerCase().includes(globalSearch.toLowerCase())) ||
    (item.warehouse_name && item.warehouse_name.toLowerCase().includes(globalSearch.toLowerCase()))
  );

  const filteredLowStockList = lowStockList.filter(item =>
    item.item_name.toLowerCase().includes(globalSearch.toLowerCase()) ||
    item.sku.toLowerCase().includes(globalSearch.toLowerCase()) ||
    (item.warehouse_code && item.warehouse_code.toLowerCase().includes(globalSearch.toLowerCase())) ||
    (item.warehouse_name && item.warehouse_name.toLowerCase().includes(globalSearch.toLowerCase()))
  );

  // Calculations for Master List Stok Barang
  const categoriesList = Array.from(new Set(inventoryList.map(i => i.category_name).filter(Boolean)));

  const filteredInventory = inventoryList.filter(item => {
    const query = (invSearchQuery || globalSearch || '').toLowerCase();
    const matchSearch = query === '' ||
      item.item_name.toLowerCase().includes(query) ||
      item.sku.toLowerCase().includes(query) ||
      (item.category_name && item.category_name.toLowerCase().includes(query));

    const matchCategory = invCategoryFilter === 'ALL' || item.category_name === invCategoryFilter;

    const whTarget = invWarehouseFilter !== 'ALL' ? invWarehouseFilter : selectedWarehouse;
    const matchWarehouse = whTarget === 'ALL' || String(item.warehouse_id) === String(whTarget);

    const curr = parseFloat(item.current_stock || 0);
    const min = parseFloat(item.minimum_stock || 10);
    const crit = parseFloat(item.critical_stock || 5);

    let status = 'Aman';
    if (curr <= crit) status = 'Kritis';
    else if (curr <= min) status = 'Menipis';

    const matchStatus = invStatusFilter === 'ALL' || status === invStatusFilter;

    return matchSearch && matchCategory && matchWarehouse && matchStatus;
  });

  const totalMasterItems = filteredInventory.length;
  const totalMasterUnits = filteredInventory.reduce((acc, i) => acc + parseFloat(i.current_stock || 0), 0);
  const totalMasterValuation = filteredInventory.reduce((acc, i) => acc + (parseFloat(i.current_stock || 0) * parseFloat(i.unit_price || 0)), 0);
  const totalCriticalItems = filteredInventory.filter(i => {
    const curr = parseFloat(i.current_stock || 0);
    const min = parseFloat(i.minimum_stock || 10);
    return curr <= min;
  }).length;

  return (
    <div>
      <div className="screen-dashboard-content">
        {/* Toast Alert Notification */}
      {toastMsg && (
        <div style={{
          padding: '12px 20px',
          marginBottom: '16px',
          borderRadius: '8px',
          backgroundColor: toastMsg.includes('Disetujui') ? '#dcfce7' : '#fee2e2',
          color: toastMsg.includes('Disetujui') ? '#15803d' : '#b91c1c',
          fontWeight: 700,
          fontSize: '14px',
          border: `1px solid ${toastMsg.includes('Disetujui') ? '#bbf7d0' : '#fecaca'}`,
          boxShadow: '0 2px 8px rgba(0,0,0,0.05)'
        }}>
          {toastMsg}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAMPILAN OPERASIONAL PETUGAS STOCK / GUDANG                             */}
      {/* ========================================================================= */}
      {isPetugasStock ? (
        <div>
          {/* Aksi Cepat Operasional Gudang */}
          <div
            className="card"
            style={{
              marginBottom: '20px',
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '14px',
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0'
            }}
          >
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', margin: 0, fontFamily: 'var(--font-heading)' }}>
                Operasional Gudang & Persediaan
              </h2>
              <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '3px' }}>
                Pengelolaan mutasi stok fisik, penerimaan, pengeluaran, dan monitoring barang
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <Link
                to="/barang-masuk"
                className="btn-dark"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', padding: '8px 14px', textDecoration: 'none' }}
              >
                <LogIn size={14} />
                <span>Catat Barang Masuk</span>
              </Link>
              <Link
                to="/barang-keluar"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  padding: '8px 14px',
                  textDecoration: 'none',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  fontWeight: 600
                }}
              >
                <LogOutIcon size={14} />
                <span>Catat Barang Keluar</span>
              </Link>
              <Link
                to="/permintaan-pembelian"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  padding: '8px 14px',
                  textDecoration: 'none',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  fontWeight: 600
                }}
              >
                <FileText size={14} />
                <span>Pengajuan PR</span>
              </Link>
              <Link
                to="/stok-opname"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  padding: '8px 14px',
                  textDecoration: 'none',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  fontWeight: 600
                }}
              >
                <Package size={14} />
                <span>Stok Opname</span>
              </Link>
            </div>
          </div>

          {/* 4 Kartu Metrik Operasional */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '20px' }}>
            {/* Card 1: Total Stok Fisik */}
            <div className="card" style={{ padding: '16px 18px', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>Total Stok Fisik</span>
                <div style={{ padding: '6px', backgroundColor: '#f1f5f9', borderRadius: '6px' }}>
                  <Package size={16} color="#0f172a" />
                </div>
              </div>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', lineHeight: 1.2 }}>
                {(whWhiteHouseUnits + whWarungDangauUnits).toLocaleString('id-ID')}{' '}
                <span style={{ fontSize: '13px', fontWeight: 500, color: '#64748b' }}>Unit</span>
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                WH-DG: {whWhiteHouseUnits.toLocaleString('id-ID')} • WH-RB: {whWarungDangauUnits.toLocaleString('id-ID')}
              </div>
            </div>

            {/* Card 2: Stok Perlu Reorder */}
            <div className="card" style={{ padding: '16px 18px', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>Stok Perlu Reorder</span>
                <div style={{ padding: '6px', backgroundColor: emergencyStockList.length > 0 ? '#fef2f2' : '#f1f5f9', borderRadius: '6px' }}>
                  <AlertTriangle size={16} color={emergencyStockList.length > 0 ? '#b91c1c' : '#64748b'} />
                </div>
              </div>
              <div style={{ fontSize: '24px', fontWeight: 700, color: emergencyStockList.length > 0 ? '#b91c1c' : '#0f172a', lineHeight: 1.2 }}>
                {emergencyStockList.length}{' '}
                <span style={{ fontSize: '13px', fontWeight: 500, color: '#64748b' }}>Item</span>
              </div>
              <div style={{ fontSize: '12px', color: emergencyStockList.length > 0 ? '#b91c1c' : '#64748b', marginTop: '6px' }}>
                {emergencyStockList.length > 0 ? 'Stok berada di bawah batas minimum' : 'Semua stok dalam batas aman'}
              </div>
            </div>

            {/* Card 3: Mendekati Kedaluwarsa */}
            <div className="card" style={{ padding: '16px 18px', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>Mendekati Kedaluwarsa</span>
                <div style={{ padding: '6px', backgroundColor: expiringList.length > 0 ? '#fffbeb' : '#f1f5f9', borderRadius: '6px' }}>
                  <Clock size={16} color={expiringList.length > 0 ? '#b45309' : '#64748b'} />
                </div>
              </div>
              <div style={{ fontSize: '24px', fontWeight: 700, color: expiringList.length > 0 ? '#b45309' : '#0f172a', lineHeight: 1.2 }}>
                {expiringList.length}{' '}
                <span style={{ fontSize: '13px', fontWeight: 500, color: '#64748b' }}>Item</span>
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                Masa simpan kurang dari 60 hari
              </div>
            </div>

            {/* Card 4: Aktivitas Mutasi */}
            <div className="card" style={{ padding: '16px 18px', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>Mutasi Terkini</span>
                <div style={{ padding: '6px', backgroundColor: '#f1f5f9', borderRadius: '6px' }}>
                  <LogIn size={16} color="#0f172a" />
                </div>
              </div>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', lineHeight: 1.2 }}>
                {filteredReceipts.length + filteredIssues.length}{' '}
                <span style={{ fontSize: '13px', fontWeight: 500, color: '#64748b' }}>Transaksi</span>
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                {filteredReceipts.length} Masuk • {filteredIssues.length} Keluar
              </div>
            </div>
          </div>

          {/* Panel Utama: Monitoring Persediaan & Perhatian Stok */}
          <div className="card" style={{ padding: '0', overflow: 'hidden', marginBottom: '20px', border: '1px solid #e2e8f0' }}>
            {/* Header Tab Switcher */}
            <div style={{
              padding: '14px 20px',
              borderBottom: '1px solid #e2e8f0',
              backgroundColor: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setStockTab('emergency')}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '6px',
                    border: '1px solid',
                    borderColor: stockTab === 'emergency' ? '#0f172a' : '#e2e8f0',
                    backgroundColor: stockTab === 'emergency' ? '#0f172a' : '#ffffff',
                    color: stockTab === 'emergency' ? '#ffffff' : '#475569',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <span>Stok Kritis / Reorder</span>
                  <span style={{
                    backgroundColor: stockTab === 'emergency' ? '#ffffff26' : '#fee2e2',
                    color: stockTab === 'emergency' ? '#ffffff' : '#991b1b',
                    fontSize: '11px',
                    padding: '1px 6px',
                    borderRadius: '10px',
                    fontWeight: 700
                  }}>
                    {filteredEmergencyList.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setStockTab('expiring')}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '6px',
                    border: '1px solid',
                    borderColor: stockTab === 'expiring' ? '#0f172a' : '#e2e8f0',
                    backgroundColor: stockTab === 'expiring' ? '#0f172a' : '#ffffff',
                    color: stockTab === 'expiring' ? '#ffffff' : '#475569',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <span>Mendekati Kedaluwarsa</span>
                  <span style={{
                    backgroundColor: stockTab === 'expiring' ? '#ffffff26' : '#ffedd5',
                    color: stockTab === 'expiring' ? '#ffffff' : '#c2410c',
                    fontSize: '11px',
                    padding: '1px 6px',
                    borderRadius: '10px',
                    fontWeight: 700
                  }}>
                    {filteredExpiringList.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setStockTab('low')}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '6px',
                    border: '1px solid',
                    borderColor: stockTab === 'low' ? '#0f172a' : '#e2e8f0',
                    backgroundColor: stockTab === 'low' ? '#0f172a' : '#ffffff',
                    color: stockTab === 'low' ? '#ffffff' : '#475569',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <span>Semua Stok Rendah</span>
                  <span style={{
                    backgroundColor: stockTab === 'low' ? '#ffffff26' : '#f1f5f9',
                    color: stockTab === 'low' ? '#ffffff' : '#475569',
                    fontSize: '11px',
                    padding: '1px 6px',
                    borderRadius: '10px',
                    fontWeight: 700
                  }}>
                    {filteredLowStockList.length}
                  </span>
                </button>
              </div>

              <div>
                {stockTab === 'expiring' ? (
                  <Link
                    to="/barang-keluar"
                    style={{
                      fontSize: '12px',
                      padding: '7px 12px',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      border: '1px solid #cbd5e1',
                      borderRadius: '6px',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      textDecoration: 'none'
                    }}
                  >
                    <LogOutIcon size={13} />
                    <span>Catat Pengeluaran (OUT)</span>
                  </Link>
                ) : (
                  <Link
                    to="/permintaan-pembelian"
                    style={{
                      fontSize: '12px',
                      padding: '7px 12px',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      border: '1px solid #cbd5e1',
                      borderRadius: '6px',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      textDecoration: 'none'
                    }}
                  >
                    <FileText size={13} />
                    <span>Buat Pengajuan PR</span>
                  </Link>
                )}
              </div>
            </div>

            {/* TAB CONTENT 1: Stok Kritis / Reorder */}
            {stockTab === 'emergency' && (
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table" style={{ margin: 0 }}>
                  <thead>
                    <tr>
                      <th>SKU & Nama Barang</th>
                      <th>Kategori</th>
                      <th>Gudang</th>
                      <th style={{ textAlign: 'center' }}>Stok Fisik</th>
                      <th style={{ textAlign: 'center' }}>Batas Minimal</th>
                      <th style={{ textAlign: 'center' }}>Defisit</th>
                      <th style={{ textAlign: 'center' }}>Status</th>
                      <th style={{ textAlign: 'center' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEmergencyList.map((item) => (
                      <tr key={`em-${item.inventory_id || item.id}`}>
                        <td>
                          <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '13px' }}>{item.item_name}</div>
                          <div style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace' }}>SKU: {item.sku}</div>
                        </td>
                        <td>
                          <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '4px', backgroundColor: '#f1f5f9', color: '#475569', fontWeight: 600 }}>
                            {item.category_name || '-'}
                          </span>
                        </td>
                        <td>
                          <span style={{ fontSize: '12px', fontWeight: 600, color: '#0f172a' }}>{item.warehouse_code}</span>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>{item.warehouse_name}</div>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{ fontSize: '13px', fontWeight: 700, color: '#b91c1c' }}>
                            {parseFloat(item.current_stock)}
                          </span>{' '}
                          <span style={{ fontSize: '11px', color: '#64748b' }}>{item.unit_name}</span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{ fontSize: '12.5px', fontWeight: 500, color: '#475569' }}>
                            {parseFloat(item.critical_stock)}
                          </span>{' '}
                          <span style={{ fontSize: '11px', color: '#64748b' }}>{item.unit_name}</span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{ fontSize: '12px', fontWeight: 600, color: '#b91c1c' }}>
                            -{Math.abs(parseFloat(item.defisit_stok || (item.critical_stock - item.current_stock))).toFixed(1)} {item.unit_name}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{ fontSize: '11px', fontWeight: 600, backgroundColor: '#fee2e2', color: '#991b1b', padding: '3px 8px', borderRadius: '4px' }}>
                            Kritis
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <Link
                            to="/permintaan-pembelian"
                            style={{
                              fontSize: '11px',
                              padding: '4px 10px',
                              textDecoration: 'none',
                              backgroundColor: '#ffffff',
                              color: '#0f172a',
                              border: '1px solid #cbd5e1',
                              borderRadius: '4px',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <span>Ajukan PR</span>
                            <ArrowRight size={11} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                    {filteredEmergencyList.length === 0 && (
                      <tr>
                        <td colSpan="8" style={{ textAlign: 'center', padding: '28px', color: '#64748b', fontSize: '13px' }}>
                          Tidak ada barang dengan status stok kritis. Semua persediaan dalam batas aman.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB CONTENT 2: Mendekati Kedaluwarsa */}
            {stockTab === 'expiring' && (
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table" style={{ margin: 0 }}>
                  <thead>
                    <tr>
                      <th>SKU & Nama Barang</th>
                      <th>Kategori</th>
                      <th>Gudang</th>
                      <th style={{ textAlign: 'center' }}>Stok Fisik</th>
                      <th style={{ textAlign: 'center' }}>Tgl Kedaluwarsa</th>
                      <th style={{ textAlign: 'center' }}>Sisa Waktu</th>
                      <th style={{ textAlign: 'center' }}>Status</th>
                      <th style={{ textAlign: 'center' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredExpiringList.map((item) => {
                      const daysLeft = parseInt(item.days_left, 10);
                      const isCriticalExp = daysLeft <= 7;
                      const isNearExp = daysLeft <= 30;

                      return (
                        <tr key={`exp-${item.inventory_id || item.item_id}`}>
                          <td>
                            <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '13px' }}>{item.item_name}</div>
                            <div style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace' }}>SKU: {item.sku}</div>
                          </td>
                          <td>
                            <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '4px', backgroundColor: '#f1f5f9', color: '#475569', fontWeight: 600 }}>
                              {item.category_name || '-'}
                            </span>
                          </td>
                          <td>
                            <span style={{ fontSize: '12px', fontWeight: 600, color: '#0f172a' }}>{item.warehouse_code}</span>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>{item.warehouse_name}</div>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>
                              {parseFloat(item.current_stock)}
                            </span>{' '}
                            <span style={{ fontSize: '11px', color: '#64748b' }}>{item.unit_name}</span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ fontSize: '12px', fontWeight: 500, color: '#334155' }}>
                              {new Date(item.expiry_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </div>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {daysLeft < 0 ? (
                              <span style={{ fontSize: '11px', fontWeight: 600, backgroundColor: '#fee2e2', color: '#991b1b', padding: '2px 8px', borderRadius: '4px' }}>
                                Kedaluwarsa
                              </span>
                            ) : isCriticalExp ? (
                              <span style={{ fontSize: '11px', fontWeight: 600, backgroundColor: '#fee2e2', color: '#991b1b', padding: '2px 8px', borderRadius: '4px' }}>
                                {daysLeft} Hari Lagi
                              </span>
                            ) : isNearExp ? (
                              <span style={{ fontSize: '11px', fontWeight: 600, backgroundColor: '#fef3c7', color: '#92400e', padding: '2px 8px', borderRadius: '4px' }}>
                                {daysLeft} Hari Lagi
                              </span>
                            ) : (
                              <span style={{ fontSize: '11px', fontWeight: 500, backgroundColor: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: '4px' }}>
                                {daysLeft} Hari Lagi
                              </span>
                            )}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{
                              fontSize: '11px',
                              fontWeight: 600,
                              color: isCriticalExp ? '#991b1b' : isNearExp ? '#92400e' : '#475569'
                            }}>
                              {isCriticalExp ? 'Mendesak' : isNearExp ? 'Perhatian' : 'Normal'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <Link
                              to="/barang-keluar"
                              style={{
                                fontSize: '11px',
                                padding: '4px 10px',
                                textDecoration: 'none',
                                backgroundColor: '#ffffff',
                                color: '#0f172a',
                                border: '1px solid #cbd5e1',
                                borderRadius: '4px',
                                fontWeight: 600,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                            >
                              <span>Keluarkan</span>
                              <ArrowRight size={11} />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredExpiringList.length === 0 && (
                      <tr>
                        <td colSpan="8" style={{ textAlign: 'center', padding: '28px', color: '#64748b', fontSize: '13px' }}>
                          Tidak ada stok barang yang mendekati masa kedaluwarsa.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB CONTENT 3: Semua Stok Rendah */}
            {stockTab === 'low' && (
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table" style={{ margin: 0 }}>
                  <thead>
                    <tr>
                      <th>SKU & Nama Barang</th>
                      <th>Kategori</th>
                      <th>Gudang</th>
                      <th style={{ textAlign: 'center' }}>Stok Saat Ini</th>
                      <th style={{ textAlign: 'center' }}>Batas Minimal</th>
                      <th style={{ textAlign: 'center' }}>Batas Kritis</th>
                      <th style={{ textAlign: 'center' }}>Status</th>
                      <th style={{ textAlign: 'center' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLowStockList.map((item) => (
                      <tr key={`low-${item.id}`}>
                        <td>
                          <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '13px' }}>{item.item_name}</div>
                          <div style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace' }}>SKU: {item.sku}</div>
                        </td>
                        <td>
                          <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '4px', backgroundColor: '#f1f5f9', color: '#475569', fontWeight: 600 }}>
                            {item.category_name || '-'}
                          </span>
                        </td>
                        <td>
                          <span style={{ fontSize: '12px', fontWeight: 600, color: '#0f172a' }}>{item.warehouse_code}</span>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>{item.warehouse_name}</div>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{ fontSize: '13px', fontWeight: 700, color: item.status_stok === 'Kritis' ? '#b91c1c' : '#d97706' }}>
                            {parseFloat(item.current_stock)}
                          </span>{' '}
                          <span style={{ fontSize: '11px', color: '#64748b' }}>{item.unit_name}</span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{ fontSize: '12.5px', fontWeight: 500, color: '#475569' }}>
                            {parseFloat(item.minimum_stock)}
                          </span>{' '}
                          <span style={{ fontSize: '11px', color: '#64748b' }}>{item.unit_name}</span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{ fontSize: '12.5px', fontWeight: 500, color: '#475569' }}>
                            {parseFloat(item.critical_stock)}
                          </span>{' '}
                          <span style={{ fontSize: '11px', color: '#64748b' }}>{item.unit_name}</span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: item.status_stok === 'Kritis' ? '#fee2e2' : '#fef3c7',
                            color: item.status_stok === 'Kritis' ? '#991b1b' : '#92400e',
                            padding: '3px 8px',
                            borderRadius: '4px'
                          }}>
                            {item.status_stok}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <Link
                            to="/permintaan-pembelian"
                            style={{
                              fontSize: '11px',
                              padding: '4px 10px',
                              textDecoration: 'none',
                              backgroundColor: '#ffffff',
                              color: '#0f172a',
                              border: '1px solid #cbd5e1',
                              borderRadius: '4px',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <span>Ajukan PR</span>
                            <ArrowRight size={11} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                    {filteredLowStockList.length === 0 && (
                      <tr>
                        <td colSpan="8" style={{ textAlign: 'center', padding: '28px', color: '#64748b', fontSize: '13px' }}>
                          Semua stok barang berada di atas batas minimum.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Riwayat Mutasi Barang Masuk & Keluar Terkini */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
            {/* Riwayat Barang Masuk */}
            <div className="card" style={{ padding: '0', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#ffffff' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <LogIn size={15} color="#0f172a" />
                  <h3 style={{ fontSize: '14.5px', fontWeight: 700, margin: 0, color: '#0f172a' }}>Penerimaan Barang Masuk (IN)</h3>
                </div>
                <Link to="/barang-masuk" style={{ fontSize: '12px', color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>
                  Lihat Semua &rarr;
                </Link>
              </div>
              <table className="data-table" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th>No. Dokumen</th>
                    <th>Tanggal</th>
                    <th>Gudang</th>
                    <th>Supplier</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReceipts.slice(0, 4).map((gr) => (
                    <tr key={gr.id}>
                      <td style={{ color: '#0f172a', fontSize: '12px', fontWeight: 600 }}>{gr.gr_number}</td>
                      <td style={{ fontSize: '12px' }}>{new Date(gr.receipt_date || Date.now()).toLocaleDateString('id-ID')}</td>
                      <td style={{ fontSize: '12px' }}>{gr.warehouse_code}</td>
                      <td style={{ fontSize: '12px' }}>{gr.supplier_name || '-'}</td>
                    </tr>
                  ))}
                  {filteredReceipts.length === 0 && (
                    <tr><td colSpan="4" style={{ textAlign: 'center', padding: '16px', color: '#94a3b8' }}>Belum ada data barang masuk.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Riwayat Barang Keluar */}
            <div className="card" style={{ padding: '0', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#ffffff' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <LogOutIcon size={15} color="#0f172a" />
                  <h3 style={{ fontSize: '14.5px', fontWeight: 700, margin: 0, color: '#0f172a' }}>Pengeluaran Barang Keluar (OUT)</h3>
                </div>
                <Link to="/barang-keluar" style={{ fontSize: '12px', color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>
                  Lihat Semua &rarr;
                </Link>
              </div>
              <table className="data-table" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th>No. Dokumen</th>
                    <th>Tanggal</th>
                    <th>Gudang</th>
                    <th>Tujuan Outlet</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredIssues.slice(0, 4).map((gi) => (
                    <tr key={gi.id}>
                      <td style={{ color: '#0f172a', fontSize: '12px', fontWeight: 600 }}>{gi.gi_number}</td>
                      <td style={{ fontSize: '12px' }}>{new Date(gi.issue_date || Date.now()).toLocaleDateString('id-ID')}</td>
                      <td style={{ fontSize: '12px' }}>{gi.warehouse_code}</td>
                      <td style={{ fontSize: '12px' }}>{gi.outlet_name || '-'}</td>
                    </tr>
                  ))}
                  {filteredIssues.length === 0 && (
                    <tr><td colSpan="4" style={{ textAlign: 'center', padding: '16px', color: '#94a3b8' }}>Belum ada data barang keluar.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : isMaster ? (
        /* ========================================================================= */
        /* TAMPILAN KHUSUS MASTER: LIST STOK PERSEDIAAN BARANG HOTEL DANGAU         */
        /* ========================================================================= */
        <div>
          {/* Header Banner Master Executive */}
          <div
            className="card"
            style={{
              marginBottom: '20px',
              padding: '18px 22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '14px',
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '8px'
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', margin: 0, fontFamily: 'var(--font-heading)' }}>
                  Laporan Persediaan & Inventori Terpadu
                </h2>
                <span style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  backgroundColor: '#f1f5f9',
                  color: '#475569',
                  border: '1px solid #cbd5e1',
                  padding: '2px 8px',
                  borderRadius: '4px'
                }}>
                  Accounting Manager (Master)
                </span>
              </div>
              <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '3px' }}>
                Pengawasan mutasi fisik, valuasi aset, ambang batas minimum/kritis, dan pencetakan laporan resmi seluruh gudang.
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setShowPrintModal(true)}
                className="btn-dark"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  fontSize: '12.5px',
                  padding: '9px 18px',
                  borderRadius: '6px',
                  cursor: 'pointer'
                }}
              >
                <Printer size={15} />
                <span>Cetak Laporan Resmi</span>
              </button>
            </div>
          </div>

          {/* 4 Stat Cards */}
          <div className="grid-cards" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px', marginBottom: '22px' }}>
            {/* Card 1: Total Jenis Barang */}
            <div className="card" style={{ border: '1.5px solid #ebd9b0', borderRadius: '14px', padding: '18px' }}>
              <div className="card-label-italic" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700, color: '#3d2f17', fontSize: '13px' }}>Total Jenis Barang</span>
                <div style={{ padding: '7px', border: '1px solid #ebd9b0', borderRadius: '9px', display: 'flex', alignItems: 'center', background: '#fbf7ee' }}>
                  <Package size={17} color="#b8860b" />
                </div>
              </div>
              <div className="card-value-lg" style={{ color: '#1c1917', fontSize: '24px', fontWeight: 800, marginTop: '8px' }}>
                {totalMasterItems.toLocaleString('id-ID')} <span style={{ fontSize: '13px', fontWeight: 600, color: '#78716c' }}>SKU Terdaftar</span>
              </div>
              <div style={{ fontSize: '12px', color: '#78716c', marginTop: '6px' }}>
                {categoriesList.length} kategori barang di seluruh gudang
              </div>
            </div>

            {/* Card 2: Total Fisik Tersimpan */}
            <div className="card" style={{ border: '1.5px solid #ebd9b0', borderRadius: '14px', padding: '18px' }}>
              <div className="card-label-italic" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700, color: '#3d2f17', fontSize: '13px' }}>Total Fisik Tersimpan</span>
                <div style={{ padding: '7px', border: '1px solid #ebd9b0', borderRadius: '9px', display: 'flex', alignItems: 'center', background: '#fbf7ee' }}>
                  <Boxes size={17} color="#b8860b" />
                </div>
              </div>
              <div className="card-value-lg" style={{ color: '#1c1917', fontSize: '24px', fontWeight: 800, marginTop: '8px' }}>
                {totalMasterUnits.toLocaleString('id-ID')} <span style={{ fontSize: '13px', fontWeight: 600, color: '#78716c' }}>Unit Fisik</span>
              </div>
              <div style={{ fontSize: '12px', color: '#78716c', marginTop: '6px' }}>
                Akumulasi seluruh kuantitas di gudang aktif
              </div>
            </div>

            {/* Card 3: Total Valuasi Persediaan */}
            <div className="card" style={{ border: '1.5px solid #ebd9b0', borderRadius: '14px', padding: '18px' }}>
              <div className="card-label-italic" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700, color: '#3d2f17', fontSize: '13px' }}>Total Valuasi Persediaan</span>
                <div style={{ padding: '7px', border: '1px solid #ebd9b0', borderRadius: '9px', display: 'flex', alignItems: 'center', background: '#fbf7ee' }}>
                  <CreditCard size={17} color="#b8860b" />
                </div>
              </div>
              <div className="card-value-lg" style={{ color: '#8a6515', fontSize: '24px', fontWeight: 800, marginTop: '8px' }}>
                Rp {Math.round(totalMasterValuation).toLocaleString('id-ID')}
              </div>
              <div style={{ fontSize: '12px', color: '#78716c', marginTop: '6px' }}>
                Nilai aset persediaan berjalan
              </div>
            </div>

            {/* Card 4: Perlu Restock Segera */}
            <div className="card" style={{ border: '1.5px solid #ebd9b0', borderRadius: '14px', padding: '18px' }}>
              <div className="card-label-italic" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700, color: '#3d2f17', fontSize: '13px' }}>Perlu Restock Segera</span>
                <div style={{ padding: '7px', border: '1px solid #fecaca', borderRadius: '9px', display: 'flex', alignItems: 'center', background: '#fef2f2' }}>
                  <AlertTriangle size={17} color="#dc2626" />
                </div>
              </div>
              <div className="card-value-lg" style={{ color: totalCriticalItems > 0 ? '#dc2626' : '#15803d', fontSize: '24px', fontWeight: 800, marginTop: '8px' }}>
                {totalCriticalItems.toLocaleString('id-ID')} <span style={{ fontSize: '13px', fontWeight: 600, color: '#78716c' }}>Item Menipis/Kritis</span>
              </div>
              <div style={{ fontSize: '12px', color: '#78716c', marginTop: '6px' }}>
                {totalCriticalItems > 0 ? 'Segera periksa item di bawah batas aman' : 'Semua stok dalam ambang batas aman'}
              </div>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div
            className="card"
            style={{
              marginBottom: '20px',
              padding: '16px 20px',
              border: '1.5px solid #ebd9b0',
              borderRadius: '14px',
              backgroundColor: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '280px', maxWidth: '420px' }}>
              <div style={{ position: 'relative', width: '100%' }}>
                <Search size={16} color="#8a6515" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  placeholder="Cari SKU, nama barang, atau kategori..."
                  value={invSearchQuery}
                  onChange={(e) => setInvSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px 8px 36px',
                    fontSize: '12.5px',
                    borderRadius: '8px',
                    border: '1.5px solid #ebd9b0',
                    outline: 'none',
                    backgroundColor: '#fdfbf7',
                    color: '#1c1917'
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <SlidersHorizontal size={14} color="#8a6515" />
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#785711' }}>Filter:</span>
              </div>

              {/* Gudang */}
              <select
                value={invWarehouseFilter}
                onChange={(e) => setInvWarehouseFilter(e.target.value)}
                style={{
                  padding: '7px 12px',
                  fontSize: '12px',
                  fontWeight: 600,
                  borderRadius: '8px',
                  border: '1.5px solid #ebd9b0',
                  backgroundColor: '#ffffff',
                  color: '#1c1917',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="ALL">Semua Gudang</option>
                <option value="1">Gudang Utama (WH-DG)</option>
                <option value="2">Warung Dangau (WH-RB)</option>
              </select>

              {/* Kategori */}
              <select
                value={invCategoryFilter}
                onChange={(e) => setInvCategoryFilter(e.target.value)}
                style={{
                  padding: '7px 12px',
                  fontSize: '12px',
                  fontWeight: 600,
                  borderRadius: '8px',
                  border: '1.5px solid #ebd9b0',
                  backgroundColor: '#ffffff',
                  color: '#1c1917',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="ALL">Semua Kategori</option>
                {categoriesList.map((cat, idx) => (
                  <option key={idx} value={cat}>{cat}</option>
                ))}
              </select>

              {/* Status Stok */}
              <select
                value={invStatusFilter}
                onChange={(e) => setInvStatusFilter(e.target.value)}
                style={{
                  padding: '7px 12px',
                  fontSize: '12px',
                  fontWeight: 600,
                  borderRadius: '8px',
                  border: '1.5px solid #ebd9b0',
                  backgroundColor: '#ffffff',
                  color: '#1c1917',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="ALL">Semua Status</option>
                <option value="Aman">Stok Aman</option>
                <option value="Menipis">Stok Menipis</option>
                <option value="Kritis">Stok Kritis</option>
              </select>

              {(invSearchQuery || invCategoryFilter !== 'ALL' || invStatusFilter !== 'ALL' || invWarehouseFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setInvSearchQuery('');
                    setInvCategoryFilter('ALL');
                    setInvStatusFilter('ALL');
                    setInvWarehouseFilter('ALL');
                  }}
                  style={{
                    padding: '7px 12px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    borderRadius: '8px',
                    border: '1px solid #ebd9b0',
                    backgroundColor: '#fbf7ee',
                    color: '#8a6515',
                    cursor: 'pointer'
                  }}
                >
                  Reset Filter
                </button>
              )}
            </div>
          </div>

          {/* Table List Stok Barang */}
          <div className="card" style={{ border: '1.5px solid #ebd9b0', borderRadius: '14px', padding: 0, overflow: 'hidden', backgroundColor: '#ffffff', marginBottom: '22px' }}>
            <div style={{
              padding: '16px 20px',
              borderBottom: '1.5px solid #ebd9b0',
              background: 'linear-gradient(180deg, #fdfbf7 0%, #ffffff 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Package size={17} color="#8a6515" />
                <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#1c1917', margin: 0 }}>
                  Daftar Master Stok Persediaan ({filteredInventory.length} Barang)
                </h3>
              </div>
              <div style={{ fontSize: '12px', color: '#78716c' }}>
                Menampilkan data inventori aktif
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="data-table" style={{ margin: 0 }}>
                <thead>
                  <tr style={{ background: '#fbf7ee', borderBottom: '1.5px solid #ebd9b0' }}>
                    <th style={{ color: '#785711', fontSize: '11.5px', width: '40px', textAlign: 'center' }}>No</th>
                    <th style={{ color: '#785711', fontSize: '11.5px' }}>SKU</th>
                    <th style={{ color: '#785711', fontSize: '11.5px' }}>Nama Barang</th>
                    <th style={{ color: '#785711', fontSize: '11.5px' }}>Kategori</th>
                    <th style={{ color: '#785711', fontSize: '11.5px' }}>Gudang</th>
                    <th style={{ color: '#785711', fontSize: '11.5px', textAlign: 'right' }}>Stok Fisik</th>
                    <th style={{ color: '#785711', fontSize: '11.5px' }}>Satuan</th>
                    <th style={{ color: '#785711', fontSize: '11.5px', textAlign: 'center' }}>Batas Min / Kritis</th>
                    <th style={{ color: '#785711', fontSize: '11.5px', textAlign: 'center' }}>Status</th>
                    <th style={{ color: '#785711', fontSize: '11.5px', textAlign: 'right' }}>Harga Satuan</th>
                    <th style={{ color: '#785711', fontSize: '11.5px', textAlign: 'right' }}>Total Nilai (Rp)</th>
                    <th style={{ color: '#785711', fontSize: '11.5px', textAlign: 'center' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInventory.map((item, index) => {
                    const curr = parseFloat(item.current_stock || 0);
                    const min = parseFloat(item.minimum_stock || 10);
                    const crit = parseFloat(item.critical_stock || 5);
                    const price = parseFloat(item.unit_price || 0);
                    const totalVal = curr * price;

                    let status = 'Aman';
                    let badgeBg = '#dcfce7';
                    let badgeColor = '#15803d';
                    let badgeBorder = '#bbf7d0';

                    if (curr <= crit) {
                      status = 'Kritis';
                      badgeBg = '#fee2e2';
                      badgeColor = '#b91c1c';
                      badgeBorder = '#fecaca';
                    } else if (curr <= min) {
                      status = 'Menipis';
                      badgeBg = '#fef3c7';
                      badgeColor = '#92400e';
                      badgeBorder = '#fde68a';
                    }

                    return (
                      <tr key={item.id || index} style={{ transition: 'background-color 0.15s ease' }}>
                        <td style={{ textAlign: 'center', fontSize: '11.5px', color: '#78716c' }}>{index + 1}</td>
                        <td style={{ fontWeight: 700, color: '#8a6515', fontSize: '12px' }}>{item.sku}</td>
                        <td style={{ fontWeight: 600, color: '#1c1917', fontSize: '12.5px' }}>{item.item_name}</td>
                        <td style={{ fontSize: '12px', color: '#57534e' }}>{item.category_name || '-'}</td>
                        <td style={{ fontSize: '12px', color: '#57534e' }}>
                          <span style={{ fontWeight: 600, color: '#3d2f17' }}>{item.warehouse_code}</span>
                          <span style={{ fontSize: '11px', color: '#78716c', marginLeft: '4px' }}>({item.warehouse_name})</span>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 800, fontSize: '13px', color: curr <= min ? '#dc2626' : '#1c1917' }}>
                          {curr.toLocaleString('id-ID')}
                        </td>
                        <td style={{ fontSize: '12px', color: '#57534e' }}>{item.unit_name || 'Pcs'}</td>
                        <td style={{ textAlign: 'center', fontSize: '11.5px', color: '#78716c' }}>
                          Min: {min} / Kritis: {crit}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '3px 9px',
                            borderRadius: '9999px',
                            backgroundColor: badgeBg,
                            color: badgeColor,
                            border: `1px solid ${badgeBorder}`
                          }}>
                            {status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right', fontSize: '12px', color: '#57534e' }}>
                          Rp {price.toLocaleString('id-ID')}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700, fontSize: '12.5px', color: '#8a6515' }}>
                          Rp {Math.round(totalVal).toLocaleString('id-ID')}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => setSelectedItemDetail(item)}
                            style={{
                              backgroundColor: '#ffffff',
                              color: '#8a6515',
                              border: '1.5px solid #ebd9b0',
                              padding: '5px 12px',
                              borderRadius: '7px',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <Eye size={12} color="#8a6515" />
                            <span>Detail</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredInventory.length === 0 && (
                    <tr>
                      <td colSpan="12" style={{ textAlign: 'center', padding: '36px 20px', color: '#94a3b8' }}>
                        <div style={{ fontSize: '28px', marginBottom: '8px' }}>🔍</div>
                        <div style={{ fontSize: '14px', fontWeight: 700, color: '#1c1917' }}>Tidak ada data barang yang sesuai</div>
                        <div style={{ fontSize: '12px', color: '#78716c', marginTop: '4px' }}>Coba ubah kata kunci pencarian atau reset filter.</div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* ========================================================================= */
        /* TAMPILAN KHUSUS ACCOUNTING (ADMIN)                                       */
        /* ========================================================================= */
        <div>
          {/* Operasional Pengadaan & Logistik (Admin Navigation Bar) */}
          <div
            className="card"
            style={{
              marginBottom: '20px',
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '14px',
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '8px'
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', margin: 0, fontFamily: 'var(--font-heading)' }}>
                  Operasional Pengadaan & Logistik
                </h2>
                <span style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  backgroundColor: '#f1f5f9',
                  color: '#475569',
                  border: '1px solid #cbd5e1',
                  padding: '2px 8px',
                  borderRadius: '4px'
                }}>
                  Admin Accounting
                </span>
              </div>
              <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '3px' }}>
                Pencatatan Purchase Order (PO), penerimaan barang masuk, dan pengeluaran barang persediaan.
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <Link
                to="/pesanan-pembelian"
                className="btn-dark"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  padding: '8px 14px',
                  textDecoration: 'none',
                  borderRadius: '6px'
                }}
              >
                <Package size={14} />
                <span>Pesanan Pembelian (PO)</span>
              </Link>
              <Link
                to="/barang-masuk"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  padding: '8px 14px',
                  textDecoration: 'none',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  fontWeight: 600
                }}
              >
                <LogIn size={14} />
                <span>Catat Barang Masuk</span>
              </Link>
              <Link
                to="/barang-keluar"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  padding: '8px 14px',
                  textDecoration: 'none',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  fontWeight: 600
                }}
              >
                <LogOutIcon size={14} />
                <span>Catat Barang Keluar</span>
              </Link>
            </div>
          </div>

          {/* 2 Top Metric Cards (Valuasi Rupiah & Unit Inventori) */}
          <div className="grid-cards" style={{ marginBottom: '20px' }}>
            <div className="card" style={{ padding: '16px 18px', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
              <div className="card-label-italic">
                <span style={{ fontWeight: 600, color: '#334155' }}>Total Inventori White House (WH-DG)</span>
                <div style={{ padding: '6px', border: '1px solid #e2e8f0', borderRadius: '6px', display: 'flex', alignItems: 'center', background: '#f8fafc' }}>
                  <CreditCard size={16} color="#0f172a" />
                </div>
              </div>
              <div className="card-value-lg" style={{ color: '#0f172a' }}>
                Rp {whWhiteHouseValue.toLocaleString('id-ID')}
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                {whWhiteHouseUnits.toLocaleString('id-ID')} unit barang tercatat pada gudang utama
              </div>
            </div>

            <div className="card" style={{ padding: '16px 18px', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
              <div className="card-label-italic">
                <span style={{ fontWeight: 600, color: '#334155' }}>Total Inventori Warung Dangau (WH-RB)</span>
                <div style={{ padding: '6px', border: '1px solid #e2e8f0', borderRadius: '6px', display: 'flex', alignItems: 'center', background: '#f8fafc' }}>
                  <CreditCard size={16} color="#0f172a" />
                </div>
              </div>
              <div className="card-value-lg" style={{ color: '#0f172a' }}>
                Rp {whWarungDangauValue.toLocaleString('id-ID')}
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                {whWarungDangauUnits.toLocaleString('id-ID')} unit barang tercatat pada off-site storage
              </div>
            </div>
          </div>

          {/* Persetujuan Permintaan Pembelian Card (Untuk Admin Accounting) */}
          <div className="card" style={{ marginBottom: '20px', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '0', overflow: 'hidden', backgroundColor: '#ffffff', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
            <div style={{
              padding: '16px 20px',
              borderBottom: '1px solid #e2e8f0',
              background: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '6px',
                  background: '#dbeafe',
                  color: '#1e40af',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <FileText size={16} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                      Persetujuan Permintaan Pembelian (Purchase Requests)
                    </h3>
                    <span style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      backgroundColor: pendingList.length > 0 ? '#fef3c7' : '#f1f5f9',
                      color: pendingList.length > 0 ? '#b45309' : '#64748b',
                      border: `1px solid ${pendingList.length > 0 ? '#fde68a' : '#e2e8f0'}`,
                      padding: '2px 8px',
                      borderRadius: '9999px'
                    }}>
                      {pendingList.length} Menunggu Persetujuan
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                    Tinjau dan setujui permohonan restock barang dari petugas gudang
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ display: 'flex', background: '#e2e8f0', borderRadius: '6px', padding: '2px' }}>
                  <button
                    type="button"
                    onClick={() => setAdminPrTab('pending')}
                    style={{
                      border: 'none',
                      background: adminPrTab === 'pending' ? '#ffffff' : 'transparent',
                      color: adminPrTab === 'pending' ? '#0f172a' : '#64748b',
                      fontWeight: adminPrTab === 'pending' ? 700 : 500,
                      fontSize: '12px',
                      padding: '5px 12px',
                      borderRadius: '4px',
                      cursor: 'pointer'
                    }}
                  >
                    Menunggu ({pendingList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminPrTab('all')}
                    style={{
                      border: 'none',
                      background: adminPrTab === 'all' ? '#ffffff' : 'transparent',
                      color: adminPrTab === 'all' ? '#0f172a' : '#64748b',
                      fontWeight: adminPrTab === 'all' ? 700 : 500,
                      fontSize: '12px',
                      padding: '5px 12px',
                      borderRadius: '4px',
                      cursor: 'pointer'
                    }}
                  >
                    Semua ({allRequestsList.length})
                  </button>
                </div>
              </div>
            </div>

            {/* Table of PRs */}
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table" style={{ margin: 0 }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ color: '#475569', fontSize: '11.5px', width: '125px' }}>No. Dokumen PR</th>
                    <th style={{ color: '#475569', fontSize: '11.5px', width: '85px' }}>Tanggal</th>
                    <th style={{ color: '#475569', fontSize: '11.5px', width: '135px' }}>Pemohon</th>
                    <th style={{ color: '#475569', fontSize: '11.5px', width: '120px' }}>Gudang Tujuan</th>
                    <th style={{ color: '#475569', fontSize: '11.5px' }}>Rincian Barang</th>
                    <th style={{ color: '#475569', fontSize: '11.5px', width: '80px', textAlign: 'center' }}>Urgensi</th>
                    <th style={{ color: '#475569', fontSize: '11.5px', width: '90px', textAlign: 'center' }}>Status</th>
                    <th style={{ color: '#475569', fontSize: '11.5px', width: '170px', textAlign: 'center' }}>Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  {(adminPrTab === 'pending' ? filteredPendingList : filteredAllRequests).map((pr) => (
                    <tr key={pr.id}>
                      <td style={{ fontWeight: 700, color: '#0f172a', fontSize: '12px' }}>{pr.pr_number}</td>
                      <td style={{ color: '#64748b', fontSize: '12px' }}>{pr.date}</td>
                      <td style={{ fontWeight: 600, color: '#334155', fontSize: '12px' }}>{pr.role}</td>
                      <td style={{ fontSize: '12px' }}>
                        <span style={{ padding: '2px 6px', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', fontWeight: 600, fontSize: '11px', color: '#1e293b' }}>
                          {pr.warehouse_name}
                        </span>
                      </td>
                      <td style={{ fontSize: '12px' }}>
                        {pr.items && pr.items.length > 0 ? (
                          pr.items.map((it, idx) => (
                            <span key={idx} style={{ display: 'inline-block', marginRight: '6px', fontWeight: 600, color: '#0f172a' }}>
                              {it.item_name} ({parseFloat(it.quantity)} {it.unit_name || 'Unit'})
                            </span>
                          ))
                        ) : (
                          <span style={{ color: '#64748b' }}>{pr.notes || 'Permintaan barang'}</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: '4px',
                          backgroundColor: pr.priority === 'Tinggi' ? '#fee2e2' : '#fef3c7',
                          color: pr.priority === 'Tinggi' ? '#b91c1c' : '#b45309',
                          border: `1px solid ${pr.priority === 'Tinggi' ? '#fecaca' : '#fde68a'}`
                        }}>
                          {pr.priority}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '4px',
                          backgroundColor: pr.status === 'Disetujui' ? '#dcfce7' : pr.status === 'Ditolak' ? '#fee2e2' : '#fef3c7',
                          color: pr.status === 'Disetujui' ? '#15803d' : pr.status === 'Ditolak' ? '#b91c1c' : '#b45309',
                          border: `1px solid ${pr.status === 'Disetujui' ? '#bbf7d0' : pr.status === 'Ditolak' ? '#fecaca' : '#fde68a'}`
                        }}>
                          {pr.status || 'Menunggu'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          {(pr.status === 'Menunggu' || !pr.status) ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApprovePR(pr.id, pr.pr_number)}
                                style={{
                                  backgroundColor: '#16a34a',
                                  color: '#ffffff',
                                  border: 'none',
                                  padding: '4px 9px',
                                  borderRadius: '5px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '3px'
                                }}
                                title="Setujui dan otomatis buat Pesanan Pembelian"
                              >
                                <Check size={12} />
                                <span>Setujui</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setRejectModalItem(pr)}
                                style={{
                                  backgroundColor: '#dc2626',
                                  color: '#ffffff',
                                  border: 'none',
                                  padding: '4px 9px',
                                  borderRadius: '5px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '3px'
                                }}
                                title="Tolak Pengajuan & Kirim WA"
                              >
                                <X size={12} />
                                <span>Tolak</span>
                              </button>
                            </>
                          ) : (
                            <span style={{ fontSize: '11.5px', color: '#64748b', fontStyle: 'italic' }}>
                              Telah Diproses
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenReviewModal(pr)}
                            style={{
                              backgroundColor: '#ffffff',
                              color: '#334155',
                              border: '1px solid #cbd5e1',
                              padding: '4px 7px',
                              borderRadius: '5px',
                              fontSize: '11px',
                              fontWeight: 600,
                              cursor: 'pointer'
                            }}
                            title="Tinjau Rincian"
                          >
                            <Eye size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {(adminPrTab === 'pending' ? filteredPendingList : filteredAllRequests).length === 0 && (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', padding: '24px', color: '#64748b', fontSize: '12.5px' }}>
                        {adminPrTab === 'pending' ? 'Tidak ada permohonan PR yang menunggu persetujuan.' : 'Belum ada riwayat permohonan PR.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Main Grid: Left Column & Right Column */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 0.85fr', gap: '20px', alignItems: 'start' }}>
            {/* Left Column: Pesanan Pembelian (PO) */}
            <div className="card" style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0', overflow: 'hidden' }}>
                {/* Header Card */}
                <div style={{
                  padding: '16px 20px',
                  borderBottom: '1px solid #e2e8f0',
                  background: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '6px',
                      background: '#f1f5f9',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#0f172a'
                    }}>
                      <Package size={16} />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                        Pesanan Pembelian (Purchase Orders)
                      </h3>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>
                        Daftar transaksi pesanan pembelian aktif kepada supplier
                      </div>
                    </div>
                  </div>

                  <Link
                    to="/pesanan-pembelian"
                    style={{
                      fontSize: '12px',
                      color: '#2563eb',
                      fontWeight: 600,
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <span>Kelola Semua PO</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>

                {/* Table Body for Admin */}
                <div style={{ padding: '0' }}>
                  <table className="data-table" style={{ margin: 0 }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                        <th style={{ color: '#475569', fontSize: '11.5px' }}>No. PO</th>
                        <th style={{ color: '#475569', fontSize: '11.5px' }}>Supplier / Vendor</th>
                        <th style={{ color: '#475569', fontSize: '11.5px' }}>Tanggal</th>
                        <th style={{ color: '#475569', fontSize: '11.5px', textAlign: 'right' }}>Total (Rp)</th>
                        <th style={{ color: '#475569', fontSize: '11.5px', textAlign: 'center' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRecentOrders.map((po) => (
                        <tr key={po.id}>
                          <td style={{ fontWeight: 600, color: '#0f172a', fontSize: '12px' }}>{po.po_number}</td>
                          <td style={{ fontWeight: 500, color: '#1e293b', fontSize: '12px' }}>{po.supplier_name}</td>
                          <td style={{ color: '#64748b', fontSize: '12px' }}>{po.date}</td>
                          <td style={{ textAlign: 'right', fontWeight: 600, color: '#0f172a', fontSize: '12px' }}>
                            Rp {parseFloat(po.amount || 0).toLocaleString('id-ID')}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{
                              fontSize: '11px',
                              fontWeight: 600,
                              padding: '2px 8px',
                              borderRadius: '4px',
                              backgroundColor: po.status === 'Terkirim' || po.status === 'Diterima' ? '#dcfce7' : '#fef3c7',
                              color: po.status === 'Terkirim' || po.status === 'Diterima' ? '#15803d' : '#92400e',
                              border: `1px solid ${po.status === 'Terkirim' || po.status === 'Diterima' ? '#bbf7d0' : '#fde68a'}`
                            }}>
                              {po.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {filteredRecentOrders.length === 0 && (
                        <tr>
                          <td colSpan="5" style={{ textAlign: 'center', padding: '24px', color: '#94a3b8', fontSize: '12.5px' }}>
                            Belum ada transaksi Pesanan Pembelian.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            {/* Right Column: Riwayat Barang Masuk & Keluar */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              {/* Riwayat Barang Masuk */}
              <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
                <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, fontStyle: 'italic' }}>Riwayat Barang Masuk (In)</h3>
                  <Link to="/barang-masuk" style={{ fontSize: '12px', fontStyle: 'italic', color: '#2563eb', textDecoration: 'none' }}>
                    Lihat Semua
                  </Link>
                </div>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ fontStyle: 'italic' }}>No. Dokumen</th>
                      <th style={{ fontStyle: 'italic' }}>Tanggal</th>
                      <th style={{ fontStyle: 'italic' }}>Gudang</th>
                      <th style={{ fontStyle: 'italic' }}>Supplier</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReceipts.slice(0, 3).map((gr) => (
                      <tr key={gr.id}>
                        <td style={{ color: '#64748b', fontSize: '12.5px', fontStyle: 'italic', fontWeight: 600 }}>{gr.gr_number}</td>
                        <td style={{ fontStyle: 'italic' }}>{new Date(gr.receipt_date || Date.now()).toLocaleDateString('id-ID')}</td>
                        <td style={{ fontStyle: 'italic' }}>{gr.warehouse_code}</td>
                        <td style={{ fontStyle: 'italic' }}>{gr.supplier_name || '-'}</td>
                      </tr>
                    ))}
                    {filteredReceipts.length === 0 && (
                      <tr><td colSpan="4" style={{ textAlign: 'center', padding: '16px', color: '#94a3b8', fontStyle: 'italic' }}>Belum ada data barang masuk.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Riwayat Barang Keluar */}
              <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
                <div style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, fontStyle: 'italic' }}>Riwayat Barang Keluar (Out)</h3>
                  <Link to="/barang-keluar" style={{ fontSize: '12px', fontStyle: 'italic', color: '#2563eb', textDecoration: 'none' }}>
                    Lihat Semua
                  </Link>
                </div>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ fontStyle: 'italic' }}>No. Dokumen</th>
                      <th style={{ fontStyle: 'italic' }}>Tanggal</th>
                      <th style={{ fontStyle: 'italic' }}>Gudang</th>
                      <th style={{ fontStyle: 'italic' }}>Tujuan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredIssues.slice(0, 3).map((gi) => (
                      <tr key={gi.id}>
                        <td style={{ color: '#64748b', fontSize: '12.5px', fontStyle: 'italic', fontWeight: 600 }}>{gi.gi_number}</td>
                        <td style={{ fontStyle: 'italic' }}>{new Date(gi.issue_date || Date.now()).toLocaleDateString('id-ID')}</td>
                        <td style={{ fontStyle: 'italic' }}>{gi.warehouse_code}</td>
                        <td style={{ fontStyle: 'italic' }}>{gi.outlet_name || '-'}</td>
                      </tr>
                    ))}
                    {filteredIssues.length === 0 && (
                      <tr><td colSpan="4" style={{ textAlign: 'center', padding: '16px', color: '#94a3b8', fontStyle: 'italic' }}>Belum ada data barang keluar.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Modal Detail Tinjauan Permintaan Pembelian */}
      {reviewModalItem && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '640px' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileText size={18} color="#0f172a" />
                <h3 className="modal-title">Detail Pengajuan - {reviewModalItem.pr_number || `PR-2026-00${reviewModalItem.id}`}</h3>
              </div>
              <button onClick={() => setReviewModalItem(null)} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}>
                &times;
              </button>
            </div>

            <div className="modal-body">
              {/* Request Metadata Info */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px', backgroundColor: '#f8fafc', padding: '14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>Pemohon</div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>{reviewModalItem.role}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>Gudang Tujuan</div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>{reviewModalItem.warehouse_name}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>Tanggal Ajuan</div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>{reviewModalItem.date}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>Prioritas Urgensi</div>
                  <span className="badge-priority" style={{ marginTop: '2px', display: 'inline-block' }}>
                    {reviewModalItem.priority}
                  </span>
                </div>
              </div>

              {/* Items List Table */}
              <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '10px', color: '#0f172a' }}>
                Daftar Rincian Barang yang Diajukan
              </h4>

              <table className="outbound-items-table" style={{ marginBottom: '16px' }}>
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Nama Barang / SKU</th>
                    <th style={{ textAlign: 'center' }}>Jumlah</th>
                    <th>Satuan</th>
                    <th style={{ textAlign: 'center' }}>Urgensi</th>
                  </tr>
                </thead>
                <tbody>
                  {reviewModalItem.items && reviewModalItem.items.length > 0 ? (
                    reviewModalItem.items.map((it, idx) => (
                      <tr key={idx}>
                        <td>{idx + 1}</td>
                        <td>
                          <div style={{ fontWeight: 700, color: '#0f172a' }}>{it.item_name}</div>
                          {it.sku && <div style={{ fontSize: '11px', color: '#64748b' }}>SKU: {it.sku}</div>}
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: 700, color: '#2563eb' }}>
                          {parseFloat(it.quantity || 1)}
                        </td>
                        <td>{it.unit_name || 'Pcs'}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{ fontSize: '11px', padding: '2px 6px', borderRadius: '4px', backgroundColor: it.urgency === 'Tinggi' ? '#ffe4e6' : '#f1f5f9', color: it.urgency === 'Tinggi' ? '#be123c' : '#475569', fontWeight: 600 }}>
                            {it.urgency || 'Sedang'}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" style={{ textAlign: 'center', padding: '16px', color: '#94a3b8' }}>
                        Detail rincian barang diajukan.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {/* Notes */}
              <div style={{ backgroundColor: '#f1f5f9', padding: '12px', borderRadius: '6px', fontSize: '12.5px', color: '#475569' }}>
                <strong>Catatan Pemohon:</strong> {reviewModalItem.notes || 'Pengajuan barang persediaan stok'}
              </div>
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between', borderTop: '1px solid #ebd9b0', padding: '14px 20px', display: 'flex', alignItems: 'center' }}>
              <div>
                {(reviewModalItem.status === 'Menunggu' || !reviewModalItem.status) && (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        const prToReject = reviewModalItem;
                        setReviewModalItem(null);
                        setRejectModalItem(prToReject);
                      }}
                      style={{
                        backgroundColor: '#dc2626',
                        color: '#ffffff',
                        border: 'none',
                        padding: '8px 14px',
                        borderRadius: '6px',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                      title="Tolak Permintaan & Kirim Pesan WhatsApp"
                    >
                      <X size={13} />
                      <span>Tolak & Kirim WA</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApprovePR(reviewModalItem.id, reviewModalItem.pr_number)}
                      style={{
                        backgroundColor: '#16a34a',
                        color: '#ffffff',
                        border: 'none',
                        padding: '8px 16px',
                        borderRadius: '6px',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <Check size={13} />
                      <span>Setujui Permintaan</span>
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setReviewModalItem(null)}
                className="btn-dark"
                style={{ padding: '8px 22px', fontSize: '13px', borderRadius: '8px' }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Detail Barang Persediaan untuk Master */}
      {selectedItemDetail && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '580px', border: '1.5px solid #ebd9b0', borderRadius: '16px' }}>
            <div className="modal-header" style={{ borderBottom: '1.5px solid #ebd9b0', background: 'linear-gradient(180deg, #fdfbf7 0%, #ffffff 100%)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Package size={18} color="#8a6515" />
                <h3 className="modal-title" style={{ color: '#1c1917', fontWeight: 800 }}>
                  Rincian Stok Barang &mdash; {selectedItemDetail.sku}
                </h3>
              </div>
              <button onClick={() => setSelectedItemDetail(null)} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#78716c' }}>
                &times;
              </button>
            </div>

            <div className="modal-body" style={{ padding: '20px' }}>
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontSize: '18px', fontWeight: 800, color: '#1c1917' }}>
                  {selectedItemDetail.item_name}
                </div>
                <div style={{ fontSize: '12.5px', color: '#78716c', marginTop: '2px' }}>
                  Kategori: <strong style={{ color: '#3d2f17' }}>{selectedItemDetail.category_name || '-'}</strong> &bull; Satuan: <strong style={{ color: '#3d2f17' }}>{selectedItemDetail.unit_name || 'Pcs'}</strong>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', backgroundColor: '#fcfbf8', padding: '16px', borderRadius: '12px', border: '1px solid #ebd9b0', marginBottom: '18px' }}>
                <div>
                  <div style={{ fontSize: '11px', color: '#78716c' }}>Lokasi Gudang</div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#1c1917', marginTop: '2px' }}>
                    {selectedItemDetail.warehouse_name} ({selectedItemDetail.warehouse_code})
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#78716c' }}>Harga Satuan</div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#8a6515', marginTop: '2px' }}>
                    Rp {parseFloat(selectedItemDetail.unit_price || 0).toLocaleString('id-ID')}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#78716c' }}>Stok Fisik Tersimpan</div>
                  <div style={{ fontSize: '16px', fontWeight: 800, color: parseFloat(selectedItemDetail.current_stock || 0) <= parseFloat(selectedItemDetail.minimum_stock || 10) ? '#dc2626' : '#15803d', marginTop: '2px' }}>
                    {parseFloat(selectedItemDetail.current_stock || 0).toLocaleString('id-ID')} {selectedItemDetail.unit_name}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#78716c' }}>Total Valuasi Aset</div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#8a6515', marginTop: '2px' }}>
                    Rp {Math.round(parseFloat(selectedItemDetail.current_stock || 0) * parseFloat(selectedItemDetail.unit_price || 0)).toLocaleString('id-ID')}
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', backgroundColor: '#ffffff', padding: '12px', borderRadius: '10px', border: '1px solid #ebd9b0', marginBottom: '18px' }}>
                <div>
                  <div style={{ fontSize: '11px', color: '#78716c' }}>Batas Minimum Restock</div>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#3d2f17' }}>
                    {selectedItemDetail.minimum_stock || 10} {selectedItemDetail.unit_name}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#78716c' }}>Batas Kritis Bahaya</div>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#dc2626' }}>
                    {selectedItemDetail.critical_stock || 5} {selectedItemDetail.unit_name}
                  </div>
                </div>
              </div>

              {selectedItemDetail.description && (
                <div style={{ fontSize: '12px', color: '#57534e', padding: '10px 14px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <strong>Keterangan:</strong> {selectedItemDetail.description}
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ justifyContent: 'flex-end', borderTop: '1px solid #ebd9b0', padding: '14px 20px' }}>
              <button
                type="button"
                onClick={() => setSelectedItemDetail(null)}
                className="btn-dark"
                style={{ padding: '8px 22px', fontSize: '13px', borderRadius: '8px' }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Modal Penolakan PR & Kirim Pesan WhatsApp */}
      <RejectPRModal
        isOpen={Boolean(rejectModalItem)}
        onClose={() => setRejectModalItem(null)}
        prItem={rejectModalItem}
        onSuccess={({ prNum, sentWa, phone }) => {
          setToastMsg(`Permintaan ${prNum} Ditolak${sentWa ? ` & WhatsApp ke ${phone} dibuka` : ''}.`);
          fetchDashboardData();
          setTimeout(() => setToastMsg(null), 4000);
        }}
      />

      {/* Modal Cetak Laporan Resmi Master */}
      <MasterPrintReportModal
        isOpen={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        inventoryList={filteredInventory}
        categoriesList={categoriesList}
        dashboardData={data}
      />
    </div>
  );
};

export default MasterDashboard;
