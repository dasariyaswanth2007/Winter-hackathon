import React, { createContext, useContext, useEffect, useState } from 'react';
import { env, isCognitoConfigured } from '../config/env';
import { apiService } from '../services/apiClient';
import { OrganisationType, User, UserRole, VolunteerProfile } from '../types/domain';
import { usePlatform } from './PlatformContext';

const AUTH_SESSION_KEY = 'blanket_run_auth_user_v1';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  authMode: 'local' | 'cognito';
  cognitoConfigured: boolean;
  loginWithEmail: (email: string, password: string) => Promise<User>;
  registerAccount: (input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    organisationName?: string;
    organisationType?: OrganisationType;
    address?: string;
    city?: string;
    latitude?: number;
    longitude?: number;
    capacityOrStockTarget?: number;
    isPrivateAddress?: boolean;
    serviceAreas?: string[];
    vehicleType?: VolunteerProfile['vehicleType'];
  }) => Promise<User>;
  requestPasswordReset: (email: string) => Promise<string>;
  updateProfile: (patch: { name: string; serviceAreas?: string[] }) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'CENTRE_STAFF':
      return '/donations';
    case 'SHELTER_COORDINATOR':
      return '/shelters';
    case 'VOLUNTEER':
      return '/volunteer';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { refreshState } = usePlatform();
  const [user, setUser] = useState<User | null>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(AUTH_SESSION_KEY);
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {
          return null;
        }
      }
    }
    return null;
  });

  useEffect(() => {
    if (user) {
      window.localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(user));
    } else {
      window.localStorage.removeItem(AUTH_SESSION_KEY);
    }
  }, [user]);

  const loginWithEmail = async (email: string, password: string): Promise<User> => {
    if (!email.trim() || !password.trim()) {
      throw new Error('Email and password are required.');
    }
    if (env.authMode === 'cognito' && isCognitoConfigured) {
      // Exchange Cognito Hosted UI / Amplify token with backend
      const res = await apiService.login(email, password);
      if (res.token && typeof window !== 'undefined') {
        window.sessionStorage.setItem('blanket_run_jwt', res.token);
      }
      setUser(res.user);
      await refreshState();
      return res.user;
    }

    const res = await apiService.login(email, password);
    if (res.token && typeof window !== 'undefined') {
      window.sessionStorage.setItem('blanket_run_jwt', res.token);
    }
    setUser(res.user);
    await refreshState();
    return res.user;
  };

  const registerAccount = async (input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    organisationName?: string;
    organisationType?: OrganisationType;
    address?: string;
    city?: string;
    latitude?: number;
    longitude?: number;
    capacityOrStockTarget?: number;
    isPrivateAddress?: boolean;
    serviceAreas?: string[];
    vehicleType?: VolunteerProfile['vehicleType'];
  }): Promise<User> => {
    if (input.password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    const res = await apiService.registerUser(input);
    if (res.token && typeof window !== 'undefined') {
      window.sessionStorage.setItem('blanket_run_jwt', res.token);
    }
    setUser(res.user);
    await refreshState();
    return res.user;
  };

  const requestPasswordReset = async (email: string): Promise<string> => {
    if (!email.trim()) throw new Error('Enter your registered email address.');
    const res = await apiService.requestPasswordReset(email);
    return res.message;
  };

  const updateProfile = async (patch: { name: string; serviceAreas?: string[] }) => {
    if (!user) return;
    const updated = await apiService.updateProfile(user, patch);
    setUser(updated);
    await refreshState();
  };

  const logout = () => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('blanket_run_jwt');
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        authMode: env.authMode,
        cognitoConfigured: isCognitoConfigured,
        loginWithEmail,
        registerAccount,
        requestPasswordReset,
        updateProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
