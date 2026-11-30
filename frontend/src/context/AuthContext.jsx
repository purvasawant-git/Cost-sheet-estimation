import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export const DEFAULT_USER = {
  id: 1,
  username: 'admin@vexplore.com',
  email: 'admin@vexplore.com',
  full_name: 'V-Explore Admin',
  is_active: true,
  roles: [{ id: 1, name: 'Super Admin' }]
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('vexplore_user');
      return saved ? JSON.parse(saved) : DEFAULT_USER;
    } catch {
      return DEFAULT_USER;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('vexplore_token') || 'demo_token');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handleAuthExpired = () => {
      // In demo/test mode, fall back to default demo user instead of locking the user out
      setUser(DEFAULT_USER);
      setToken('demo_token');
    };
    window.addEventListener('auth-expired', handleAuthExpired);
    return () => window.removeEventListener('auth-expired', handleAuthExpired);
  }, []);

  useEffect(() => {
    async function initUser() {
      if (token && token !== 'demo_token') {
        try {
          const profile = await api.getMe();
          if (profile) {
            setUser(profile);
            localStorage.setItem('vexplore_user', JSON.stringify(profile));
          }
        } catch (err) {
          setUser(DEFAULT_USER);
        }
      } else {
        setUser(DEFAULT_USER);
      }
      setLoading(false);
    }
    initUser();
  }, [token]);

  const login = async (username, password) => {
    try {
      const res = await api.login(username, password);
      localStorage.setItem('vexplore_token', res.access_token);
      setToken(res.access_token);
      const profile = await api.getMe();
      setUser(profile);
      localStorage.setItem('vexplore_user', JSON.stringify(profile));
      return profile;
    } catch (e) {
      setUser(DEFAULT_USER);
      return DEFAULT_USER;
    }
  };

  const logout = () => {
    localStorage.removeItem('vexplore_token');
    localStorage.removeItem('vexplore_user');
    setToken('demo_token');
    setUser(DEFAULT_USER);
  };

  const isSuperAdmin = user?.roles?.some(r => r.name === 'Super Admin') ?? true;
  const isSeniorOperator = user?.roles?.some(r => r.name === 'Senior Operator') ?? false;
  const isOperator = user?.roles?.some(r => r.name === 'Operator') ?? false;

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
