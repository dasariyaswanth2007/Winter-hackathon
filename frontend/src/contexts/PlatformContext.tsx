import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { env } from '../config/env';
import { apiService } from '../services/apiClient';
import { platformEngine, PlatformState } from '../services/platformStore';

export interface ToastItem {
  id: string;
  variant: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

interface PlatformContextValue {
  state: PlatformState;
  loading: boolean;
  apiError: string | null;
  toasts: ToastItem[];
  notify: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  refreshState: () => Promise<void>;
  clearLocalData: () => void;
}

const PlatformContext = createContext<PlatformContextValue | undefined>(undefined);

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PlatformState>(() => ({ ...platformEngine.getState() }));
  const [loading, setLoading] = useState<boolean>(env.apiMode === 'api');
  const [apiError, setApiError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const refreshState = useCallback(async () => {
    if (env.apiMode === 'local') {
      setState({ ...platformEngine.getState() });
      setApiError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const snapshot = await apiService.getSnapshot();
      setState(snapshot);
      setApiError(null);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : `Unable to reach backend API at ${env.apiBaseUrl}`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshState();
    if (env.apiMode === 'local') {
      const unsubscribe = platformEngine.subscribe(() => {
        setState({ ...platformEngine.getState() });
      });
      return unsubscribe;
    }
  }, [refreshState]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const clearLocalData = useCallback(() => {
    platformEngine.clearAllLocalData();
    setState({ ...platformEngine.getState() });
    notify({
      variant: 'info',
      title: 'Local workspace cleared',
      description: 'All local browser records have been removed.',
    });
  }, [notify]);

  return (
    <PlatformContext.Provider
      value={{
        state,
        loading,
        apiError,
        toasts,
        notify,
        dismissToast,
        refreshState,
        clearLocalData,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
};

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used inside PlatformProvider');
  return ctx;
}
