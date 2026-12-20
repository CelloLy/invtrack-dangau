import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedWarehouse, setSelectedWarehouse] = useState('ALL'); // ALL, 1 (WH-DG), 2 (WH-RB)
  const [globalSearch, setGlobalSearch] = useState(''); // Global search query

  useEffect(() => {
    const token = sessionStorage.getItem('invtrack_token') || localStorage.getItem('invtrack_token');
    const savedUser = sessionStorage.getItem('invtrack_user') || localStorage.getItem('invtrack_user');
    if (token && savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        sessionStorage.removeItem('invtrack_token');
        sessionStorage.removeItem('invtrack_user');
        localStorage.removeItem('invtrack_token');
        localStorage.removeItem('invtrack_user');
      }
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { token, user: userData } = res.data;
    sessionStorage.setItem('invtrack_token', token);
    sessionStorage.setItem('invtrack_user', JSON.stringify(userData));
    localStorage.setItem('invtrack_token', token);
    localStorage.setItem('invtrack_user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const logout = () => {
    sessionStorage.removeItem('invtrack_token');
    sessionStorage.removeItem('invtrack_user');
    localStorage.removeItem('invtrack_token');
    localStorage.removeItem('invtrack_user');
    setUser(null);
  };

  // Quick Role Switching Demo Helper for testing Master, Admin, & Petugas Gudang
  const switchRoleDemo = async (roleEmail) => {
    try {
      await login(roleEmail, 'password123');
    } catch (err) {
      console.error('Failed role switch demo:', err);
    }
  };

  const [tempBadge, setTempBadge] = useState(null);

  const triggerTempBadge = (val = '1', durationMs = 5000) => {
    setTempBadge(String(val));
    setTimeout(() => {
      setTempBadge(null);
    }, durationMs);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        switchRoleDemo,
        selectedWarehouse,
        setSelectedWarehouse,
        globalSearch,
        setGlobalSearch,
        tempBadge,
        triggerTempBadge,
        isMaster: user?.role_name === 'Master',
        isAdmin: user?.role_name === 'Admin',
        isGudang: user?.role_name === 'Petugas Gudang',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
