import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import {
  LayoutGrid,
  LogIn,
  LogOut,
  FileText,
  ShoppingCart,
  Package,
  Settings,
  Building2,
  Box
} from 'lucide-react';

const Sidebar = () => {
  const { logout, selectedWarehouse, tempBadge, isGudang, isAdmin, isMaster } = useAuth();
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const fetchPendingCount = async () => {
      try {
        const res = await api.get('/purchase-requests?status=Menunggu');
        if (Array.isArray(res.data)) {
          setPendingCount(res.data.length);
        }
      } catch (err) {
        console.warn('Error fetching pending PR count for sidebar:', err);
      }
    };

    fetchPendingCount();
    const interval = setInterval(fetchPendingCount, 4000);
    return () => clearInterval(interval);
  }, [selectedWarehouse]);

  const activeBadge = tempBadge || (pendingCount > 0 ? String(pendingCount) : null);

  const navItems = isMaster
    ? [
        { label: 'List Stok Barang', path: '/dashboard', icon: Package }
      ]
    : [
        { label: 'Beranda', path: '/dashboard', icon: LayoutGrid },
        ...(isAdmin || isGudang ? [{ label: 'Barang Masuk', path: '/barang-masuk', icon: LogIn }] : []),
        ...(isAdmin || isGudang ? [{ label: 'Barang Keluar', path: '/barang-keluar', icon: LogOut }] : []),
        ...(isGudang ? [{ label: 'Permintaan Pembelian', path: '/permintaan-pembelian', icon: FileText, badge: activeBadge }] : []),
        ...(isAdmin ? [{ label: 'Pesanan Pembelian', path: '/pesanan-pembelian', icon: ShoppingCart }] : []),
        ...(isAdmin || isGudang ? [{ label: 'Stok Opname', path: '/stok-opname', icon: Package }] : []),
      ];

  return (
    <aside className="sidebar no-print">
      {/* Brand Header with Official Dangau Hotel Logo */}
      <div className="sidebar-header" style={{ padding: '20px 16px', borderBottom: '1px solid rgba(212, 175, 55, 0.2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            padding: '5px 7px',
            borderRadius: '10px',
            background: '#0a0907',
            border: '1.5px solid rgba(212, 175, 55, 0.55)',
            boxShadow: '0 4px 14px rgba(212, 175, 55, 0.18)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <img 
              src="/logo-dangau.jpg" 
              alt="Dangau Logo" 
              style={{ height: '32px', width: 'auto', objectFit: 'contain' }}
            />
          </div>
          <div>
            <div style={{
              fontFamily: 'var(--font-heading)',
              color: '#f8fafc',
              fontSize: '14.5px',
              fontWeight: 800,
              letterSpacing: '0.04em',
              lineHeight: 1.2
            }}>
              DANGAU HOTEL
            </div>
            <div style={{
              color: '#d4af37',
              fontSize: '10.5px',
              fontWeight: 600,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              marginTop: '2px'
            }}>
              Kubu Raya • Inventory
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Menu */}
      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <Icon size={18} />
              <span>{item.label}</span>
              {item.badge && <span className="nav-badge">{item.badge}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer Controls */}
      <div className="sidebar-footer">
        {!isMaster && (
          <NavLink to="/master-data" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <Settings size={18} />
            <span>Pengaturan</span>
          </NavLink>
        )}

        <button
          onClick={logout}
          className="nav-item"
          style={{ width: '100%', border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left' }}
        >
          <LogOut size={18} />
          <span>Keluar</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
