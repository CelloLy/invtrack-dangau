import React from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import { useAuth } from '../../context/AuthContext';
import { Eye } from 'lucide-react';

const Layout = ({ children, headerTitle }) => {
  const { isMaster } = useAuth();

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-wrapper">
        <Header title={headerTitle} />

        {/* Master Read-Only Notice Banner */}
        {isMaster && (
          <div className="master-readonly-banner no-print">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Eye size={16} color="#b8860b" />
              <span>
                <strong>Mode Monitoring & Laporan Master:</strong> Pengawasan laporan terpusat untuk seluruh gudang Dangau Hotel (Akses Khusus Laporan).
              </span>
            </div>
            <span style={{
              fontSize: '11px',
              fontWeight: 800,
              backgroundColor: '#ffffff',
              color: '#8a6515',
              border: '1px solid #ebd9b0',
              padding: '2px 8px',
              borderRadius: '9999px',
              letterSpacing: '0.04em'
            }}>
              LAPORAN / READ-ONLY
            </span>
          </div>
        )}

        <main className="content-body">
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;
