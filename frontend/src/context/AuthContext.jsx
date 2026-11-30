import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('vexplore_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('vexplore_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleAuthExpired = () => {
      setUser(null);
      setToken(null);
    };
    window.addEventListener('auth-expired', handleAuthExpired);
    return () => window.removeEventListener('auth-expired', handleAuthExpired);
  }, []);

  useEffect(() => {
    async function initUser() {
      if (token) {
        try {
          const profile = await api.getMe();
          setUser(profile);
          localStorage.setItem('vexplore_user', JSON.stringify(profile));
        } catch (err) {
          logout();
        }
      }
      setLoading(false);
    }
    initUser();
  }, [token]);

  const login = async (username, password) => {
    const res = await api.login(username, password);
    localStorage.setItem('vexplore_token', res.access_token);
    setToken(res.access_token);
    const profile = await api.getMe();
    setUser(profile);
    localStorage.setItem('vexplore_user', JSON.stringify(profile));
    return profile;
  };

  const logout = () => {
    localStorage.removeItem('vexplore_token');
    localStorage.removeItem('vexplore_user');
    setToken(null);
    setUser(null);
  };

  const isSuperAdmin = user?.roles?.some(r => r.name === 'Super Admin');
  const isSeniorOperator = user?.roles?.some(r => r.name === 'Senior Operator');
  const isOperator = user?.roles?.some(r => r.name === 'Operator');

  // RBAC Privileges:
  // - Super Admin: Full system access, trip approvals, all user management, audit logs
  // - Senior Operator: Can create Operators, view audit logs, create trips
  // - Operator: Can create trips; CANNOT create users or view audit logs
  const canManageUsers = isSuperAdmin || isSeniorOperator;
  const canViewAuditLogs = isSuperAdmin || isSeniorOperator;

  return (
    <AuthContext.Provider value={{
      user,
      token,
      login,
      logout,
      isSuperAdmin,
      isSeniorOperator,
      isOperator,
      canManageUsers,
      canViewAuditLogs,
      loading
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
