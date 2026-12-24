import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  getCurrentUser,
  getStoredToken,
  getStoredUser,
  loginUser,
  persistAuth,
  signupUser,
} from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => getStoredUser());

  const logout = useCallback(() => {
    setToken('');
    setUser(null);
    persistAuth('', null);
  }, []);

  // Validate any stored session token against GET /api/auth/me on load.
  // Only logs out on HTTP 401 (expired/invalid/deleted user), never on transient 503/network errors.
  useEffect(() => {
    if (!token) return;
    let active = true;

    const verifySession = async () => {
      try {
        const { data } = await getCurrentUser();
        if (active && data?.user) {
          setUser(data.user);
          persistAuth(token, data.user);
        }
      } catch (err) {
        if (active && err.status === 401) {
          logout();
        }
      }
    };

    verifySession();
    return () => {
      active = false;
    };
  }, [token, logout]);

  const login = useCallback(async (credentials) => {
    const { data } = await loginUser(credentials);
    setToken(data.token);
    setUser(data.user);
    persistAuth(data.token, data.user);
    return data.user;
  }, []);

  const signup = useCallback(async (payload) => {
    const { data } = await signupUser(payload);
    setToken(data.token);
    setUser(data.user);
    persistAuth(data.token, data.user);
    return data.user;
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token && user),
      login,
      signup,
      logout,
    }),
    [token, user, login, signup, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
