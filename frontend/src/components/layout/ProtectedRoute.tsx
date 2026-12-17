import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getDefaultRouteForRole, useAuth } from '../../contexts/AuthContext';
import { UserRole } from '../../types/domain';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { ShieldAlert } from 'lucide-react';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRoles,
  children,
}) => {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <Card className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold text-navy-900 dark:text-white">
            Access Restricted
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Your signed-in role (<span className="font-mono font-semibold">{user.role}</span>) does
            not have permission to view <span className="font-mono">{location.pathname}</span>.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            In production, Spring Boot enforces identical role authorization on every REST endpoint.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Button
              variant="primary"
              onClick={() => {
                window.location.href = getDefaultRouteForRole(user.role);
              }}
            >
              Go to My Dashboard
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
};

