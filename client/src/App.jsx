import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

import Layout from './components/layout/Layout';
import Login from './pages/Login';
import MasterDashboard from './pages/MasterDashboard';
import BarangMasuk from './pages/BarangMasuk';
import BarangKeluar from './pages/BarangKeluar';
import PermintaanPembelian from './pages/PermintaanPembelian';
import PesananPembelian from './pages/PesananPembelian';
import StokOpname from './pages/StokOpname';
import MasterData from './pages/MasterData';
import KelolaAksesVisibilitas from './pages/KelolaAksesVisibilitas';
import InformasiStock from './pages/InformasiStock';

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || 'Terjadi kesalahan tampilan.' };
  }

  componentDidCatch(error, errorInfo) {
    console.error('AppErrorBoundary caught:', error, errorInfo);
  }

  handleResetSession = () => {
    try {
      sessionStorage.clear();
      localStorage.removeItem('invtrack_token');
      localStorage.removeItem('invtrack_user');
    } catch (e) {}
    window.location.href = '/login';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', backgroundColor: '#fcfbf9' }}>
          <div style={{ maxWidth: '420px', width: '100%', background: '#ffffff', border: '2px solid #0f172a', borderRadius: '14px', padding: '24px', textAlign: 'center', boxShadow: '0 8px 24px rgba(15, 23, 42, 0.1)' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>Gagal Memuat Tampilan</h2>
            <p style={{ fontSize: '13px', color: '#475569', marginBottom: '18px' }}>
              Aplikasi mendeteksi sesi atau cache lama di browser Anda. Silakan muat ulang halaman.
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => window.location.reload()} className="btn-dark" style={{ padding: '10px 16px', borderRadius: '8px', cursor: 'pointer' }}>
                Muat Ulang
              </button>
              <button type="button" onClick={this.handleResetSession} className="btn-outline" style={{ padding: '10px 16px', borderRadius: '8px', cursor: 'pointer' }}>
                Login Ulang
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Memuat Inventori Dangau...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
};

const RoleProtectedRoute = ({ children, restrictedRoles = [], moduleKey = null }) => {
  const { user, loading, canAccess } = useAuth();
  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Memuat Inventori Dangau...</div>;
  if (!user) return <Navigate to="/login" replace />;
  // Master is superuser and has unrestricted access to everything
  if (user.role_name === 'Master') return <Layout>{children}</Layout>;
  // Check explicit role restrictions
  if (restrictedRoles.includes(user.role_name)) return <Navigate to="/dashboard" replace />;
  // Check dynamic module visibility configured by Master
  if (moduleKey && !canAccess(moduleKey)) return <Navigate to="/dashboard" replace />;
  return <Layout>{children}</Layout>;
};

function App() {
  return (
    <AppErrorBoundary>
      <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <MasterDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/barang-masuk"
        element={
          <RoleProtectedRoute moduleKey="can_barang_masuk">
            <BarangMasuk />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/barang-keluar"
        element={
          <RoleProtectedRoute moduleKey="can_barang_keluar">
            <BarangKeluar />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/permintaan-pembelian"
        element={
          <RoleProtectedRoute moduleKey="can_permintaan_pembelian">
            <PermintaanPembelian />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/pesanan-pembelian"
        element={
          <RoleProtectedRoute moduleKey="can_pesanan_pembelian">
            <PesananPembelian />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/stok-opname"
        element={
          <RoleProtectedRoute moduleKey="can_stok_opname">
            <StokOpname />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/master-data"
        element={
          <RoleProtectedRoute restrictedRoles={['Petugas Gudang']}>
            <MasterData />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/kelola-akses"
        element={
          <RoleProtectedRoute restrictedRoles={['Admin', 'Petugas Gudang']}>
            <KelolaAksesVisibilitas />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/informasi-stok"
        element={
          <ProtectedRoute>
            <InformasiStock />
          </ProtectedRoute>
        }
      />

      <Route
        path="/informasi-stock"
        element={
          <ProtectedRoute>
            <InformasiStock />
          </ProtectedRoute>
        }
      />

      <Route
        path="/stok-barang"
        element={
          <ProtectedRoute>
            <InformasiStock />
          </ProtectedRoute>
        }
      />

      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AppErrorBoundary>
  );
}

export default App;
