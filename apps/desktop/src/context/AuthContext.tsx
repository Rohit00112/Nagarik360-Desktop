import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { User, PermissionMap } from '../lib/types';
import { getBaseApiUrl, getIpcHeaders } from '../lib/api';

const IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15-minute unattended police desk auto-lock

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  updateSession: (newToken: string, updatedUser: User) => void;
  hasPermission: (key: string) => boolean;
  canManageUsers: boolean;
  canRegisterVisitors: boolean;
  canAssignRequests: boolean;
  canUpdateAnyRequest: boolean;
}

function decodeJwtClaims(token: string): { sub?: string; role?: string; exp?: number } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  const clearAuthError = () => setAuthError(null);

  const updateSession = useCallback((newToken: string, updatedUser: User) => {
    setToken(newToken);
    setUser(updatedUser);
    localStorage.setItem('nagarik360_token', newToken);
    localStorage.setItem('nagarik360_user', JSON.stringify(updatedUser));
    lastActivityRef.current = Date.now();
  }, []);

  const logoutWithReason = useCallback((reasonMessage?: string) => {
    const activeToken = localStorage.getItem('nagarik360_token');
    if (activeToken) {
      fetch(`${getBaseApiUrl()}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          ...getIpcHeaders(),
          Authorization: `Bearer ${activeToken}`,
        },
        signal: AbortSignal.timeout(2500),
      }).catch(() => {});
    }
    localStorage.removeItem('nagarik360_token');
    localStorage.removeItem('nagarik360_user');
    setToken(null);
    setUser(null);
    setAuthError(typeof reasonMessage === 'string' ? reasonMessage : null);
  }, []);

  const logout = useCallback(() => {
    logoutWithReason();
  }, [logoutWithReason]);

  useEffect(() => {
    const onUnauthorized = () => {
      localStorage.removeItem('nagarik360_token');
      localStorage.removeItem('nagarik360_user');
      setToken(null);
      setUser(null);
      setAuthError('सत्रको म्याद समाप्त भयो। कृपया पुनः लगइन गर्नुहोस्। (Session expired, please sign in again.)');
    };
    window.addEventListener('nagarik360:unauthorized', onUnauthorized);
    return () => window.removeEventListener('nagarik360:unauthorized', onUnauthorized);
  }, []);

  // Workstation 15-minute inactivity auto-lock
  useEffect(() => {
    if (!user) return;
    lastActivityRef.current = Date.now();

    const bumpActivity = () => {
      lastActivityRef.current = Date.now();
    };
    const events: Array<keyof WindowEventMap> = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, bumpActivity, { passive: true }));

    const timer = window.setInterval(() => {
      if (Date.now() - lastActivityRef.current >= IDLE_TIMEOUT_MS) {
        logoutWithReason(
          'निष्क्रियताका कारण कार्यकक्ष सुरक्षित रूपमा लक गरियो। कृपया पुनः लगइन गर्नुहोस्। (Workstation auto-locked due to inactivity.)'
        );
      }
    }, 15000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, bumpActivity));
      window.clearInterval(timer);
    };
  }, [user, logoutWithReason]);

  useEffect(() => {
    const init = async () => {
      const savedToken = localStorage.getItem('nagarik360_token');
      const savedUser = localStorage.getItem('nagarik360_user');

      if (
        savedToken === 'demo_token_admin_shift' ||
        (savedToken && savedToken.startsWith('mock_token_'))
      ) {
        localStorage.removeItem('nagarik360_token');
        localStorage.removeItem('nagarik360_user');
        setUser(null);
        setToken(null);
        setIsLoading(false);
        return;
      }

      if (savedToken && savedUser) {
        const claims = decodeJwtClaims(savedToken);
        const nowSec = Math.floor(Date.now() / 1000);
        if (!claims || !claims.exp || claims.exp <= nowSec) {
          localStorage.removeItem('nagarik360_token');
          localStorage.removeItem('nagarik360_user');
          setToken(null);
          setUser(null);
          setIsLoading(false);
          return;
        }

        try {
          const parsed: User = JSON.parse(savedUser);
          // Reject tampered localStorage user records that disagree with JWT claims
          if (parsed.id !== claims.sub || parsed.role !== claims.role) {
            localStorage.removeItem('nagarik360_token');
            localStorage.removeItem('nagarik360_user');
            setToken(null);
            setUser(null);
            setIsLoading(false);
            return;
          }

          const meRes = await fetch(`${getBaseApiUrl()}/api/v1/auth/me`, {
            headers: {
              ...getIpcHeaders(),
              Authorization: `Bearer ${savedToken}`,
            },
            signal: AbortSignal.timeout(3000),
          }).catch(() => null);

          if (meRes && meRes.ok) {
            const liveUser = await meRes.json();
            updateSession(savedToken, liveUser);
          } else if (meRes && (meRes.status === 401 || meRes.status === 403)) {
            localStorage.removeItem('nagarik360_token');
            localStorage.removeItem('nagarik360_user');
            setToken(null);
            setUser(null);
          } else {
            setToken(savedToken);
            setUser(parsed);
          }
        } catch {
          localStorage.removeItem('nagarik360_token');
          localStorage.removeItem('nagarik360_user');
          setToken(null);
          setUser(null);
        }
      }

      setIsLoading(false);
    };
    init();
  }, [updateSession]);

  const login = async (username: string, password: string): Promise<boolean> => {
    setAuthError(null);
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setAuthError('कृपया प्रयोगकर्ता नाम र पासवर्ड दुवै प्रविष्ट गर्नुहोस्। (Username and password required)');
      return false;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`${getBaseApiUrl()}/api/v1/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getIpcHeaders(),
        },
        body: JSON.stringify({ username: trimmedUser, password }),
        signal: AbortSignal.timeout(5000),
      });

      if (res.ok) {
        const data = await res.json();
        updateSession(data.access_token, data.user);
        setIsLoading(false);
        return true;
      }

      const errData = await res.json().catch(() => ({}));
      setAuthError(
        errData.detail || 'गलत प्रयोगकर्ता नाम वा पासवर्ड (Invalid username or password)'
      );
      setIsLoading(false);
      return false;
    } catch {
      setAuthError(
        'केन्द्रीय सर्भरसँग जडान हुन सकेन। कृपया केही क्षणमा पुनः प्रयास गर्नुहोस्। (Unable to connect to the server. Please try again.)'
      );
      setIsLoading(false);
      return false;
    }
  };

  const hasPermission = (key: string): boolean => {
    if (!user) return false;
    if (user.role === 'super_admin') return true;
    const perms: PermissionMap = user.permissions || {};
    return Boolean(perms[key]);
  };

  const canManageUsers = hasPermission('can_manage_users');
  const canRegisterVisitors = hasPermission('can_register_visitor');
  const canAssignRequests =
    user?.role === 'super_admin' || user?.role === 'office_chief' || user?.role === 'department_head';
  const canUpdateAnyRequest = user?.role === 'super_admin' || user?.role === 'office_chief';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading,
        authError,
        clearAuthError,
        login,
        logout,
        updateSession,
        hasPermission,
        canManageUsers,
        canRegisterVisitors,
        canAssignRequests,
        canUpdateAnyRequest,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
