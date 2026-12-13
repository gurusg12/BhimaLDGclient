import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setAuthToken, setUnauthorizedHandler } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [firm, setFirm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  const clearSession = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setFirm(null);
  }, []);

  const refreshSession = useCallback(async () => {
    setLoading(true);
    try {
      const setupRes = await api.get('/auth/setup-status');
      const setupNeeded = Boolean(setupRes.data?.data?.needsSetup);
      setNeedsSetup(setupNeeded);

      if (setupNeeded) {
        clearSession();
        return;
      }

      const meRes = await api.get('/auth/me');
      const payload = meRes.data?.data;
      if (payload?.token) {
        setAuthToken(payload.token);
      }
      setUser(payload?.user || null);
      setFirm(payload?.firm || null);
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
    });
    refreshSession();
  }, [clearSession, refreshSession]);

  const applyAuthResponse = useCallback((payload) => {
    setAuthToken(payload.token);
    setUser(payload.user);
    setFirm(payload.firm || null);
    setNeedsSetup(false);
  }, []);

  const setupPlatform = useCallback(async (body) => {
    const res = await api.post('/auth/setup', body);
    applyAuthResponse(res.data.data);
    return res.data.data;
  }, [applyAuthResponse]);

  const loginSuperAdmin = useCallback(async (credentials) => {
    const res = await api.post('/auth/super-admin/login', credentials);
    applyAuthResponse(res.data.data);
    return res.data.data;
  }, [applyAuthResponse]);

  const loginFirm = useCallback(async (credentials) => {
    const res = await api.post('/auth/firm/login', credentials);
    applyAuthResponse(res.data.data);
    return res.data.data;
  }, [applyAuthResponse]);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear client state even if session already expired
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const hasPermission = useCallback(
    (perm) => {
      if (!user) return false;
      if (user.type === 'super_admin') return true;
      const perms = user.permissions || [];
      return perms.includes('*') || perms.includes(perm);
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        firm,
        loading,
        needsSetup,
        setupPlatform,
        loginSuperAdmin,
        loginFirm,
        logout,
        refreshSession,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
