import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck, Cloud } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { apiService } from '../services/apiClient';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { formatDateTime } from '../utils/formatters';

export const NotificationsPage: React.FC = () => {
  const { user } = useAuth();
  const { state, refreshState, notify } = usePlatform();
  const [filterUnread, setFilterUnread] = useState(false);

  const visibleNotifications = useMemo(() => {
    if (!user) return [];
    return state.notifications.filter((n) => {
      const roleMatch =
        user.role === 'ADMIN' || n.recipientRole === user.role || n.recipientRole === 'ALL';
      const readMatch = !filterUnread || !n.read;
      return roleMatch && readMatch;
    });
  }, [state.notifications, user, filterUnread]);

  const handleMarkOne = async (id: string) => {
    if (!user) return;
    try {
      await apiService.markNotificationRead(user, id);
      await refreshState();
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Unable to update notification',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleMarkAll = async () => {
    if (!user) return;
    try {
      await apiService.markAllNotificationsRead(user);
      await refreshState();
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Unable to mark notifications read',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            Notification Centre
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real-time operational alerts with AWS SQS + Lambda + SNS asynchronous delivery architecture.
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            size="sm"
            variant={filterUnread ? 'primary' : 'outline'}
            onClick={() => setFilterUnread((v) => !v)}
          >
            {filterUnread ? 'Showing Unread' : 'Filter Unread'}
          </Button>
          {user && visibleNotifications.length > 0 && (
            <Button
              size="sm"
              variant="teal"
              leftIcon={<CheckCheck className="h-4 w-4" />}
              onClick={handleMarkAll}
            >
              Mark All Read
            </Button>
          )}
        </div>
      </div>

      <Card padding="sm" className="border-ice-200 bg-ice-50/70 dark:border-navy-700 dark:bg-navy-900">
        <div className="flex items-start gap-2.5 text-xs text-navy-900 dark:text-ice-200">
          <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-arctic-600" />
          <span>
            <strong>AWS Async Pipeline Status:</strong> In-app notifications are persisted
            immediately. External SMS/email fan-out via Amazon SQS → Lambda → SNS is only marked
            dispatched when the backend confirms SNS delivery.
          </span>
        </div>
      </Card>

      {visibleNotifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications to display"
          description="Operational alerts appear here as donations, shelter requests, allocations, and deliveries occur."
        />
      ) : (
        <div className="space-y-3">
          {visibleNotifications.map((n) => (
            <Card
              key={n.id}
              padding="sm"
              className={
                !n.read
                  ? 'border-l-4 border-l-arctic-600 bg-white dark:bg-navy-900'
                  : 'opacity-80'
              }
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={n.type === 'CRITICAL_SHORTAGE' ? 'danger' : 'info'}>
                      {n.type.replace(/_/g, ' ')}
                    </Badge>
                    <Badge variant="success">{n.deliveryState}</Badge>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTime(n.createdAt)}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-navy-900 dark:text-white">
                    {n.title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                </div>
                {!n.read && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleMarkOne(n.id)}
                  >
                    Mark Read
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

