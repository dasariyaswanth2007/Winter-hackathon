import React, { useMemo, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Boxes,
  Building2,
  ClipboardList,
  GitMerge,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Moon,
  PackagePlus,
  QrCode,
  RefreshCw,
  ScanSearch,
  Settings,
  ShieldCheck,
  Snowflake,
  Sun,
  Truck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { usePlatform } from '../../contexts/PlatformContext';
import { useTheme } from '../../contexts/ThemeContext';
import { env } from '../../config/env';
import { UserRole } from '../../types/domain';
import { BrandLogo } from '../ui/BrandLogo';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/admin',
    label: 'Admin Dashboard',
    icon: <LayoutDashboard className="h-4 w-4" />,
    roles: ['ADMIN'],
  },
  {
    to: '/volunteer',
    label: 'Volunteer Hub',
    icon: <Truck className="h-4 w-4" />,
    roles: ['VOLUNTEER', 'ADMIN'],
  },
  {
    to: '/donations',
    label: 'Donations',
    icon: <PackagePlus className="h-4 w-4" />,
    roles: ['ADMIN', 'CENTRE_STAFF'],
  },
  {
    to: '/inventory',
    label: 'Inventory & Stock',
    icon: <Boxes className="h-4 w-4" />,
    roles: ['ADMIN', 'CENTRE_STAFF'],
  },
  {
    to: '/shelters',
    label: 'Shelters & Centres',
    icon: <Building2 className="h-4 w-4" />,
    roles: ['ADMIN', 'SHELTER_COORDINATOR'],
  },
  {
    to: '/requests',
    label: 'Shelter Requests',
    icon: <ClipboardList className="h-4 w-4" />,
    roles: ['ADMIN', 'SHELTER_COORDINATOR'],
  },
  {
    to: '/matching',
    label: 'Smart Matching',
    icon: <GitMerge className="h-4 w-4" />,
    roles: ['ADMIN'],
  },
  {
    to: '/tasks',
    label: 'Available Tasks',
    icon: <Activity className="h-4 w-4" />,
    roles: ['VOLUNTEER', 'ADMIN'],
  },
  {
    to: '/deliveries',
    label: 'Delivery Tracking',
    icon: <Truck className="h-4 w-4" />,
    roles: ['ADMIN', 'VOLUNTEER', 'SHELTER_COORDINATOR', 'CENTRE_STAFF'],
  },
  {
    to: '/qr-scanner',
    label: 'QR Traceability',
    icon: <QrCode className="h-4 w-4" />,
    roles: ['ADMIN', 'VOLUNTEER', 'CENTRE_STAFF', 'SHELTER_COORDINATOR'],
  },
  {
    to: '/intelligence',
    label: 'Winter Intelligence',
    icon: <Snowflake className="h-4 w-4" />,
    roles: ['ADMIN', 'SHELTER_COORDINATOR', 'CENTRE_STAFF'],
  },
  {
    to: '/ai-inspection',
    label: 'AI Quality Assistant',
    icon: <ScanSearch className="h-4 w-4" />,
    roles: ['ADMIN', 'CENTRE_STAFF'],
  },
  {
    to: '/analytics',
    label: 'Impact Analytics',
    icon: <BarChart3 className="h-4 w-4" />,
    roles: ['ADMIN', 'CENTRE_STAFF', 'SHELTER_COORDINATOR'],
  },
  {
    to: '/map',
    label: 'Interactive Map',
    icon: <MapPin className="h-4 w-4" />,
    roles: ['ADMIN', 'CENTRE_STAFF', 'SHELTER_COORDINATOR', 'VOLUNTEER'],
  },
  {
    to: '/notifications',
    label: 'Notifications',
    icon: <Bell className="h-4 w-4" />,
    roles: ['ADMIN', 'CENTRE_STAFF', 'SHELTER_COORDINATOR', 'VOLUNTEER'],
  },
  {
    to: '/profile',
    label: 'User Profile',
    icon: <UserIcon className="h-4 w-4" />,
    roles: ['ADMIN', 'CENTRE_STAFF', 'SHELTER_COORDINATOR', 'VOLUNTEER'],
  },
  {
    to: '/settings',
    label: 'Settings & AWS',
    icon: <Settings className="h-4 w-4" />,
    roles: ['ADMIN', 'CENTRE_STAFF', 'SHELTER_COORDINATOR', 'VOLUNTEER'],
  },
];

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrator',
  CENTRE_STAFF: 'Collection Centre Staff',
  SHELTER_COORDINATOR: 'Shelter Coordinator',
  VOLUNTEER: 'Volunteer Courier',
};

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout, authMode } = useAuth();
  const { state, loading, apiError, refreshState } = usePlatform();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = useMemo(() => {
    if (!user) return [];
    return NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  }, [user]);

  const unreadCount = useMemo(() => {
    if (!user) return 0;
    return state.notifications.filter(
      (n) =>
        !n.read &&
        (user.role === 'ADMIN' || n.recipientRole === user.role || n.recipientRole === 'ALL')
    ).length;
  }, [state.notifications, user]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-4 dark:border-slate-800">
          <Link to="/" onClick={() => setMobileOpen(false)}>
            <BrandLogo />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden dark:hover:bg-navy-800"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-3 py-3">
          <div className="mb-2 flex items-center justify-between px-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Operations
            </span>
            <Badge variant={env.apiMode === 'api' ? 'success' : 'info'}>
              {env.apiMode === 'api' ? 'REST API' : 'Local Store'}
            </Badge>
          </div>
          <nav className="space-y-0.5">
            {visibleNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-navy-900 text-white shadow-sm dark:bg-ice-500 dark:text-navy-950'
                      : 'text-slate-600 hover:bg-ice-50 hover:text-navy-900 dark:text-slate-300 dark:hover:bg-navy-800 dark:hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.to === '/notifications' && unreadCount > 0 && (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
        </div>
      </div>

      {user && (
        <div className="border-t border-slate-200/80 p-3 dark:border-slate-800">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-950/70">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white dark:bg-ice-500 dark:text-navy-950">
                {user.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-navy-900 dark:text-white">
                  {user.name}
                </p>
                <p className="truncate text-[11px] text-arctic-600 dark:text-arctic-400">
                  {ROLE_LABELS[user.role]}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-200 dark:hover:bg-navy-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-950">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200/80 bg-white lg:block dark:border-slate-800 dark:bg-navy-900">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 bg-white shadow-xl dark:bg-navy-900">
            <SidebarContent />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-navy-900/90">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-navy-800"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-2 text-xs text-slate-500 sm:flex dark:text-slate-400">
              <ShieldCheck className="h-4 w-4 text-arctic-600 dark:text-arctic-400" />
              <span>
                {authMode === 'cognito'
                  ? 'Amazon Cognito Auth Active'
                  : 'Local Persistence Mode'}
              </span>
              {user?.organisationName && (
                <>
                  <span>•</span>
                  <span className="font-medium text-navy-900 dark:text-ice-200">
                    {user.organisationName}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => refreshState()}
              disabled={loading}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-navy-800"
              aria-label="Refresh workspace data"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <Link
              to="/notifications"
              className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500" />
              )}
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800"
              aria-label="Toggle dark or light theme"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-7xl p-4 sm:p-6">
          {apiError && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Backend API unreachable ({env.apiBaseUrl}): {apiError}
                </span>
              </div>
              <Button size="sm" variant="outline" onClick={() => refreshState()}>
                Retry Connection
              </Button>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
};
