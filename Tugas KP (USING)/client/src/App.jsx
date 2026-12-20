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

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Memuat InvTrack Pro...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
};

const RoleProtectedRoute = ({ children, restrictedRoles = [] }) => {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Memuat InvTrack Pro...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (restrictedRoles.includes(user.role_name)) return <Navigate to="/dashboard" replace />;
  return <Layout>{children}</Layout>;
};

function App() {
  return (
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
          <RoleProtectedRoute restrictedRoles={['Master']}>
            <BarangMasuk />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/barang-keluar"
        element={
          <RoleProtectedRoute restrictedRoles={['Master']}>
            <BarangKeluar />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/permintaan-pembelian"
        element={
          <RoleProtectedRoute restrictedRoles={['Admin', 'Master']}>
            <PermintaanPembelian />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/pesanan-pembelian"
        element={
          <RoleProtectedRoute restrictedRoles={['Petugas Gudang', 'Master']}>
            <PesananPembelian />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/stok-opname"
        element={
          <RoleProtectedRoute restrictedRoles={['Master']}>
            <StokOpname />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/master-data"
        element={
          <RoleProtectedRoute restrictedRoles={['Master']}>
            <MasterData />
          </RoleProtectedRoute>
        }
      />

      <Route
        path="/stok-barang"
        element={
          <ProtectedRoute>
            <MasterDashboard />
          </ProtectedRoute>
        }
      />

      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default App;
