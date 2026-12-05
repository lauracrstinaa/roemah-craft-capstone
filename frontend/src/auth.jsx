import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import api from './api';
import { Skeleton } from './components';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem('token'));

  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api.get('/auth/me').then((r) => setUser(r.data.data)).catch(() => localStorage.removeItem('token')).finally(() => setLoading(false));
  }, []);

  const login = async (username, password) => {
    const r = await api.post('/auth/login', { username, password });
    localStorage.setItem('token', r.data.data.token);
    setUser(r.data.data.user);
  };
  const logout = () => { localStorage.removeItem('token'); setUser(null); };

  return <AuthCtx.Provider value={{ user, loading, login, logout }}>{children}</AuthCtx.Provider>;
}

export function Protected({ children, ownerOnly }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-6"><Skeleton className="h-24" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (ownerOnly && user.role !== 'owner') {
    return <div className="card m-4 text-center font-semibold text-berry-600">Hanya pemilik yang bisa mengakses</div>;
  }
  return children;
}
