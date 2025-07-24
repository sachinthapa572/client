import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../utils/api';

interface User {
  id: string;
  email: string;
  role: string;
  firstName: string;
  lastName: string;
  twoFactorEnabled?: boolean;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (userData: RegisterData) => Promise<void>;
  logout: () => void;
  updateProfile: (data: any) => Promise<void>;
}

interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role?: string;
  dateOfBirth?: string;
  phone?: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      loadUserProfile();
    } else {
      setLoading(false);
    }
  }, []);

  const loadUserProfile = async () => {
    try {
      const response = await api.get('/auth/profile');
      setUser({
        id: response.data.id,
        email: response.data.email,
        role: response.data.role,
        firstName: response.data.first_name,
        lastName: response.data.last_name,
        twoFactorEnabled: response.data.two_factor_enabled,
      });
    } catch (error) {
      localStorage.removeItem('auth_token');
    } finally {
      setLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    const response = await api.post('/auth/login', { email, password });
    const { token, user: userData } = response.data;
    
    localStorage.setItem('auth_token', token);
    setUser(userData);
  };

  const register = async (userData: RegisterData) => {
    const response = await api.post('/auth/register', userData);
    const { token, user: newUser } = response.data;
    
    localStorage.setItem('auth_token', token);
    setUser(newUser);
  };

  const logout = () => {
    localStorage.removeItem('auth_token');
    setUser(null);
    window.location.href = '/login';
  };

  const updateProfile = async (data: any) => {
    await api.put('/auth/profile', data);
    await loadUserProfile();
  };

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    updateProfile,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export { AuthContext }