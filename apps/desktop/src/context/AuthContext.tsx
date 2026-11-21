import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '../lib/types';
import { getBaseApiUrl } from '../lib/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  switchRole: (role: UserRole) => void;
  canManageUsers: boolean;
  canRegisterVisitors: boolean;
  canAssignRequests: boolean;
  canUpdateAnyRequest: boolean;
}

const DEFAULT_USERS: Record<UserRole, User> = {
  super_admin: {
    id: "usr-admin",
    username: "admin",
    email: "admin@police.gov.np",
    full_name_en: "Santosh Neupane",
    full_name_ne: "सन्तोष न्यौपाने",
    rank_designation: "प्रमुख प्रशासकीय अधिकृत",
    role: "super_admin",
    badge_number: "POL-ADM-001",
    department_name: "प्रशासन शाखा"
  },
  reception_staff: {
    id: "usr-reception",
    username: "reception",
    email: "reception@police.gov.np",
    full_name_en: "Sunita Shrestha",
    full_name_ne: "सुनिता श्रेष्ठ",
    rank_designation: "सहायक निरीक्षक / नागरिक सहायता",
    role: "reception_staff",
    badge_number: "POL-REC-002",
    department_name: "नागरिक सहायता कक्ष"
  },
  department_head: {
    id: "usr-head",
    username: "lekhadhikari",
    email: "lekha@police.gov.np",
    full_name_en: "Rajendra Sharma",
    full_name_ne: "राजेन्द्र शर्मा",
    rank_designation: "लेखा अधिकृत",
    role: "department_head",
    badge_number: "POL-ACT-003",
    department_name: "लेखा शाखा"
  },
  department_officer: {
    id: "usr-officer",
    username: "dsp_ram",
    email: "ram@police.gov.np",
    full_name_en: "Ram Prasad Parajuli",
    full_name_ne: "राम प्रसाद पराजुली",
    rank_designation: "प्रहरी नायव उपरीक्षक (प्र.ना.उ.)",
    role: "department_officer",
    badge_number: "POL-DSP-004",
    department_name: "अनुसन्धान तथा अपराध नियन्त्रण शाखा"
  },
  auditor: {
    id: "usr-auditor",
    username: "auditor",
    email: "audit@police.gov.np",
    full_name_en: "Nripesh Silwal",
    full_name_ne: "नृपेश सिलवाल",
    rank_designation: "आन्तरिक लेखापरीक्षक",
    role: "auditor",
    badge_number: "POL-AUD-005",
    department_name: "निरीक्षण तथा अडिट शाखा"
  }
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const savedToken = localStorage.getItem('nagarik360_token');
    const savedUser = localStorage.getItem('nagarik360_user');
    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem('nagarik360_user');
      }
    } else {
      // Default to Super Admin for immediate desktop preview
      const defaultUser = DEFAULT_USERS.super_admin;
      setUser(defaultUser);
      setToken("demo_token_admin_shift");
      localStorage.setItem('nagarik360_user', JSON.stringify(defaultUser));
      localStorage.setItem('nagarik360_token', "demo_token_admin_shift");
    }
    setIsLoading(false);
  }, []);

  const login = async (username: string, password: string): Promise<boolean> => {
    setIsLoading(true);
    try {
      const res = await fetch(`${getBaseApiUrl()}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
        signal: AbortSignal.timeout(4000)
      });

      if (res.ok) {
        const data = await res.json();
        setToken(data.access_token);
        setUser(data.user);
        localStorage.setItem('nagarik360_token', data.access_token);
        localStorage.setItem('nagarik360_user', JSON.stringify(data.user));
        setIsLoading(false);
        return true;
      }
    } catch (e) {
      console.warn("Backend auth failed, checking demo credentials:", e);
    }

    // Demo fallback for offline/test login
    let matchedUser: User | null = null;
    if (username === 'admin') matchedUser = DEFAULT_USERS.super_admin;
    else if (username === 'reception') matchedUser = DEFAULT_USERS.reception_staff;
    else if (username === 'lekhadhikari') matchedUser = DEFAULT_USERS.department_head;
    else if (username === 'dsp_ram') matchedUser = DEFAULT_USERS.department_officer;
    else matchedUser = DEFAULT_USERS.super_admin;

    setUser(matchedUser);
    const mockToken = `mock_token_${matchedUser.role}`;
    setToken(mockToken);
    localStorage.setItem('nagarik360_token', mockToken);
    localStorage.setItem('nagarik360_user', JSON.stringify(matchedUser));
    setIsLoading(false);
    return true;
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('nagarik360_token');
    localStorage.removeItem('nagarik360_user');
  };

  const switchRole = (role: UserRole) => {
    const newUser = DEFAULT_USERS[role] || DEFAULT_USERS.super_admin;
    setUser(newUser);
    localStorage.setItem('nagarik360_user', JSON.stringify(newUser));
  };

  const canManageUsers = user?.role === 'super_admin';
  const canRegisterVisitors = user?.role === 'super_admin' || user?.role === 'reception_staff';
  const canAssignRequests = user?.role === 'super_admin' || user?.role === 'department_head';
  const canUpdateAnyRequest = user?.role === 'super_admin';

  return (
    <AuthContext.Provider value={{
      user,
      token,
      isAuthenticated: !!user,
      isLoading,
      login,
      logout,
      switchRole,
      canManageUsers,
      canRegisterVisitors,
      canAssignRequests,
      canUpdateAnyRequest
    }}>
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
