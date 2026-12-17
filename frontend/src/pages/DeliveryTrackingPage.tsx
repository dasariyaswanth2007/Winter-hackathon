import React, { useMemo, useState } from 'react';
import { Truck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { TaskStatus } from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import {
  formatDateTime,
  ITEM_CATEGORY_LABELS,
  priorityBadgeVariant,
  TASK_STATUS_LABELS,
} from '../utils/formatters';

const STATUS_FLOW: TaskStatus[] = [
  'AVAILABLE',
  'CLAIMED',
  'PICKED_UP',
  'IN_TRANSIT',
  'DELIVERED',
  'RECEIPT_CONFIRMED',
];

export const DeliveryTrackingPage: React.FC = () => {
  const { user } = useAuth();
  const { state } = usePlatform();
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'ALL'>('ALL');

  const scopedTasks = useMemo(() => {
    return state.tasks.filter((t) => {
      if (user?.role === 'CENTRE_STAFF' && user.organisationId) {
        return t.pickupCentreId === user.organisationId;
      }
      if (user?.role === 'SHELTER_COORDINATOR' && user.organisationId) {
        return t.destinationShelterId === user.organisationId;
      }
      if (user?.role === 'VOLUNTEER' && user.id) {
        return t.volunteerId === user.id;
      }
      return true;
    });
  }, [state.tasks, user]);

  const tasks = useMemo(() => {
    if (statusFilter === 'ALL') return scopedTasks;
    return scopedTasks.filter((t) => t.status === statusFilter);
  }, [scopedTasks, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            Delivery Tracking & Handover Pipeline
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            End-to-end delivery lifecycle: Available → Claimed → Picked Up → In Transit → Delivered → Receipt Confirmed.
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TaskStatus | 'ALL')}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
        >
          <option value="ALL">All Statuses ({scopedTasks.length})</option>
          {STATUS_FLOW.map((s) => (
            <option key={s} value={s}>
              {TASK_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-4">
        {tasks.length === 0 ? (
          <EmptyState
            icon={<Truck className="h-6 w-6" />}
            title="No delivery tasks found"
            description="Delivery tasks are created automatically when an administrator approves a supply-demand allocation."
          />
        ) : (
          tasks.map((task) => {
            const currentIdx = STATUS_FLOW.indexOf(task.status);
            return (
              <Card key={task.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-arctic-600 dark:text-arctic-400">
                        {task.taskCode}
                      </span>
                      <Badge variant={priorityBadgeVariant(task.urgency)}>{task.urgency}</Badge>
                      <Badge
                        variant={
                          task.status === 'RECEIPT_CONFIRMED'
                            ? 'success'
                            : task.status === 'DELIVERED'
                              ? 'teal'
                              : task.status === 'AVAILABLE'
                                ? 'warning'
                                : 'info'
                        }
                      >
                        {TASK_STATUS_LABELS[task.status]}
                      </Badge>
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-navy-900 dark:text-white">
                      {task.quantity} {ITEM_CATEGORY_LABELS[task.itemType]} • {task.pickupLocation}{' '}
                      → {task.destination}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Volunteer: <strong>{task.volunteerName || 'Unassigned'}</strong> • Distance:{' '}
                      {task.distanceKm} km • Batch {task.batchCode}
                    </p>
                  </div>

                  <div className="text-right text-[11px] text-slate-500">
                    {task.claimedAt && <p>Claimed: {formatDateTime(task.claimedAt)}</p>}
                    {task.pickedUpAt && <p>Picked Up: {formatDateTime(task.pickedUpAt)}</p>}
                    {task.deliveredAt && <p>Delivered: {formatDateTime(task.deliveredAt)}</p>}
                    {task.confirmedAt && (
                      <p className="font-semibold text-emerald-600">
                        Confirmed: {formatDateTime(task.confirmedAt)}
                      </p>
                    )}
                  </div>
                </div>

                {/* 6-Stage Delivery Stepper */}
                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-6 dark:border-slate-800">
                  {STATUS_FLOW.map((stage, idx) => {
                    const completed = idx <= currentIdx;
                    return (
                      <div key={stage} className="flex items-center gap-1.5">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${completed
                              ? 'bg-arctic-600 text-white'
                              : 'bg-slate-200 text-slate-500 dark:bg-navy-800'
                            }`}
                        >
                          <Truck className="h-3 w-3" />
                        </span>
                        <span
                          className={`truncate text-[11px] font-medium ${completed
                              ? 'text-navy-900 dark:text-white'
                              : 'text-slate-400 dark:text-slate-500'
                            }`}
                        >
                          {TASK_STATUS_LABELS[stage]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
};

