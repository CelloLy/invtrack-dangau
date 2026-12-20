import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Search, Bell, HelpCircle, Store, User, LogOut, ShieldCheck, Mail, Building2, X } from 'lucide-react';

const Header = ({ title }) => {
  const {
    user,
    logout,
    selectedWarehouse,
    setSelectedWarehouse,
    globalSearch,
    setGlobalSearch
  } = useAuth();

  const [showProfileModal, setShowProfileModal] = useState(false);

  // Dynamic user display properties based on actual logged in role
  const userRole = user?.role_name || 'Admin';
  const userName = user?.name || (userRole === 'Master' ? 'Peran Master' : userRole === 'Admin' ? 'Accounting Manager' : 'Petugas Gudang');
  const userWarehouse = user?.warehouse_name ? `Gudang: ${user.warehouse_name}` : 'Gudang: White House';
  const avatarInitial = user?.name ? user.name.charAt(0).toUpperCase() : userRole.charAt(0).toUpperCase();

  return (
    <>
      <header className="top-header no-print">
        <div className="header-left">
          {title ? (
            <h2 className="header-page-title">{title}</h2>
          ) : (
            <div className="header-search">
              <Search className="header-search-icon" />
              <input
                type="text"
                placeholder="Cari..."
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="header-actions">
          {/* Search if Title is shown */}
          {title && (
            <div className="header-search">
              <Search className="header-search-icon" />
              <input
                type="text"
                placeholder="Cari SKU, PO,..."
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
              />
            </div>
          )}

          {/* Warehouse Dropdown Badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f8fafc', padding: '4px 10px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <Store size={15} color="#475569" />
            <select
              style={{ border: 'none', background: 'transparent', fontSize: '12px', fontWeight: '600', color: '#1e293b', outline: 'none', cursor: 'pointer' }}
              value={selectedWarehouse}
              onChange={(e) => setSelectedWarehouse(e.target.value)}
            >
              <option value="ALL">Warehouse: All Warehouses</option>
              <option value="1">Warehouse: White House</option>
              <option value="2">Warehouse: Warung Dangau</option>
            </select>
          </div>

          {/* Notification Bell */}
          <button style={{ background: 'none', border: 'none', cursor: 'pointer', position: 'relative', padding: '6px', display: 'flex', alignItems: 'center' }}>
            <Bell size={18} color="#475569" />
            <span
              style={{
                position: 'absolute',
                top: '4px',
                right: '4px',
                width: '8px',
                height: '8px',
                backgroundColor: '#ef4444',
                borderRadius: '50%',
              }}
            ></span>
          </button>

          {/* Help Circle */}
          <button style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '6px', display: 'flex', alignItems: 'center' }}>
            <HelpCircle size={18} color="#475569" />
          </button>

          {/* Dynamic Interactive User Profile Badge (Clickable) */}
          <div
            className="user-profile-badge"
            onClick={() => setShowProfileModal(true)}
            style={{ cursor: 'pointer', userSelect: 'none' }}
            title="Klik untuk melihat Detail Profil"
          >
            <div className="user-info">
              <span className="user-name">{userName}</span>
              <span className="user-role-label">{userWarehouse}</span>
            </div>
            <div className="user-avatar-placeholder">
              {avatarInitial}
            </div>
          </div>
        </div>
      </header>

      {/* Detail Profil Modal */}
      {showProfileModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '420px', borderRadius: '12px' }}>
            <div className="modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <User size={18} color="#0f172a" />
                <h3 className="modal-title" style={{ fontSize: '16px', fontWeight: 700 }}>Detail Profil Pengguna</h3>
              </div>
              <button
                onClick={() => setShowProfileModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}
              >
                <X size={18} color="#64748b" />
              </button>
            </div>

            <div className="modal-body" style={{ padding: '24px', textAlign: 'center' }}>
              {/* Large Avatar */}
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  backgroundColor: '#0b132b',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '24px',
                  fontWeight: '700',
                  margin: '0 auto 16px auto',
                  boxShadow: '0 4px 12px rgba(11, 19, 43, 0.2)'
                }}
              >
                {avatarInitial}
              </div>

              <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', marginBottom: '2px' }}>{userName}</h2>
              <span style={{ fontSize: '12px', color: '#2563eb', fontWeight: 600, backgroundColor: '#dbeafe', padding: '2px 10px', borderRadius: '12px' }}>
                {userRole}
              </span>

              {/* Profile Fields List */}
              <div style={{ textAlign: 'left', marginTop: '24px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <Mail size={16} color="#64748b" />
                  <div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>Email Terdaftar</div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>{user?.email || 'admin@dangau.com'}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <ShieldCheck size={16} color="#64748b" />
                  <div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>Peran Akses</div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>{userRole} (Akses Lengkap System)</div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <Building2 size={16} color="#64748b" />
                  <div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>Lokasi Gudang Utang</div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>{user?.warehouse_name || 'White House (WH-01)'}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                onClick={logout}
                className="btn-dark"
                style={{ backgroundColor: '#be123c', fontSize: '12px', padding: '8px 14px' }}
              >
                <LogOut size={14} />
                <span>Keluar Akun</span>
              </button>

              <button
                onClick={() => setShowProfileModal(false)}
                className="btn-outline-white"
                style={{ fontSize: '12px', padding: '8px 14px' }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Header;
