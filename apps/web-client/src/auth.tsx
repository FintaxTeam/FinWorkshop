import { createContext,useContext,useEffect,useRef,useState,type ReactNode } from 'react';
import axios from 'axios';
import { api,clearAdminWorkshopContext,type User } from './api';

type AuthContextValue = { user: User | null; loading: boolean; login: (email: string, password: string) => Promise<void>; logout: () => void };
const AuthContext = createContext<AuthContextValue | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    try { const cached = localStorage.getItem('fintax_user'); return cached ? JSON.parse(cached) as User : null; } catch { return null; }
  });
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('fintax_token') && !localStorage.getItem('fintax_user')));
  const authEpoch = useRef(0);
  const logout = () => { authEpoch.current += 1; localStorage.removeItem('fintax_token'); localStorage.removeItem('fintax_user'); clearAdminWorkshopContext(); setUser(null); };
  useEffect(() => {
    const handleExpired = () => setUser(null);
    window.addEventListener('fintax:unauthorized', handleExpired);
    if (localStorage.getItem('fintax_token')) {
      const startEpoch = authEpoch.current;
      api.get('/auth/me')
        .then(({ data }) => {
          if (authEpoch.current !== startEpoch) return;
          setUser(data.user);
          localStorage.setItem('fintax_user', JSON.stringify(data.user));
        })
        .catch(() => {
          if (authEpoch.current !== startEpoch) return;
          logout();
        })
        .finally(() => {
          if (authEpoch.current === startEpoch) setLoading(false);
        });
    }
    return () => window.removeEventListener('fintax:unauthorized', handleExpired);
  }, []);
  const login = async (email: string, password: string) => {
    authEpoch.current += 1;
    let response;
    try {
      response = await api.post('/auth/login', { email, password });
    } catch (err) {
      const isRetryable = !axios.isAxiosError(err) || !err.response || err.response.status >= 500;
      if (!isRetryable) throw err;
      await new Promise((resolve) => setTimeout(resolve, 220));
      response = await api.post('/auth/login', { email, password });
    }
    const { data } = response;
    localStorage.setItem('fintax_token', data.token);
    localStorage.setItem('fintax_user', JSON.stringify(data.user));
    setUser(data.user);
    setLoading(false);
  };
  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth phải nằm trong AuthProvider');
  return context;
}
