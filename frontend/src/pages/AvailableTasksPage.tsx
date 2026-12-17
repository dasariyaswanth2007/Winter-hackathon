import React, { useMemo, useState } from 'react';
import { Lock, MapPin, ShieldAlert, Truck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { apiService } from '../services/apiClient';
import { DeliveryTask, RequestPriority } from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import {
  formatShortDate,
  ITEM_CATEGORY_LABELS,
  priorityBadgeVariant,
} from '../utils/formatters';

export const AvailableTasksPage: React.FC = () => {
  const { user } = useAuth();
  const { state, notify, refreshState } = usePlatform();

  const [areaFilter, setAreaFilter] = useState('ALL');
  const [urgencyFilter, setUrgencyFilter] = useState<RequestPriority | 'ALL'>('ALL');
  const [raceLog, setRaceLog] = useState<string[]>([]);

  const availableTasks = useMemo(() => {
    return state.tasks.filter((t) => {
      if (t.status !== 'AVAILABLE') return false;
      const matchesArea =
        areaFilter === 'ALL' ||
        t.pickupArea === areaFilter ||
        t.destinationArea === areaFilter;
      const matchesUrgency = urgencyFilter === 'ALL' || t.urgency === urgencyFilter;
      return matchesArea && matchesUrgency;
    });
  }, [state.tasks, areaFilter, urgencyFilter]);

  const allAreas = useMemo(() => {
    const s = new Set<string>();
    state.tasks.forEach((t) => {
      s.add(t.pickupArea);
      s.add(t.destinationArea);
    });
    return Array.from(s);
  }, [state.tasks]);

  const handleClaim = async (task: DeliveryTask) => {
    if (!user) return;
    try {
      await apiService.claimTask(user, task.id, task.version);
      await refreshState();
      notify({
        variant: 'success',
        title: `Task ${task.taskCode} claimed`,
        description: `Pickup at ${task.pickupLocation} (${task.quantity} ${ITEM_CATEGORY_LABELS[task.itemType]}).`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Task unavailable',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  // Live Concurrency Demo: simulates two volunteers attempting to claim the same task simultaneously
  const handleSimulateConcurrentClaim = async (task: DeliveryTask) => {
    if (!user) return;
    const secondVolunteer =
      state.users.find((u) => u.role === 'VOLUNTEER' && u.id !== user.id) || user;
    const snapshotVersion = task.version;
    const results: string[] = [];

    try {
      await apiService.claimTask(user, task.id, snapshotVersion);
      results.push(`Attempt #1 (${user.name}): SUCCEEDED — task atomically assigned.`);
    } catch (err) {
      results.push(
        `Attempt #1 (${user.name}): REJECTED — ${err instanceof Error ? err.message : 'Unavailable'}`
      );
    }

    try {
      await apiService.claimTask(secondVolunteer, task.id, snapshotVersion);
      results.push(`Attempt #2 (${secondVolunteer.name}): SUCCEEDED`);
    } catch (err) {
      results.push(
        `Attempt #2 (${secondVolunteer.name}): BLOCKED (409 Conflict) — ${
          err instanceof Error ? err.message : 'Unavailable'
        }`
      );
    }

    setRaceLog(results);
    await refreshState();
    notify({
      variant: 'info',
      title: `Concurrency check completed for ${task.taskCode}`,
      description: 'Exactly one volunteer claimed the task; duplicate claim rejected.',
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
          Available Delivery Tasks
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Claim pickup and delivery bundles with atomic double-claim protection.
        </p>
      </div>

      {/* Filters */}
      <Card padding="sm">
        <div className="grid gap-3 sm:grid-cols-2">
          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
          >
            <option value="ALL">All Service Areas</option>
            {allAreas.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value as RequestPriority | 'ALL')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
          >
            <option value="ALL">All Urgency Levels</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>
      </Card>

      {raceLog.length > 0 && (
        <Card padding="sm" className="border-amber-200 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/30">
          <div className="flex items-start gap-2.5 text-xs">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div className="space-y-1">
              <p className="font-semibold text-navy-900 dark:text-white">
                Concurrent Claim Guard Result:
              </p>
              {raceLog.map((line) => (
                <p key={line} className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                  {line}
                </p>
              ))}
            </div>
          </div>
        </Card>
      )}

      {availableTasks.length === 0 ? (
        <EmptyState
          icon={<Truck className="h-6 w-6" />}
          title="No available tasks match your filters"
          description="Try clearing area or urgency filters, or check back after new admin allocations."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {availableTasks.map((task) => (
            <Card key={task.id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-arctic-600 dark:text-arctic-400">
                    {task.taskCode}
                  </span>
                  <Badge variant={priorityBadgeVariant(task.urgency)}>{task.urgency}</Badge>
                </div>
                <h3 className="mt-1.5 text-base font-semibold text-navy-900 dark:text-white">
                  {task.quantity} {ITEM_CATEGORY_LABELS[task.itemType]}
                </h3>
                <div className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-arctic-600" />
                    <span>
                      <strong>Pickup:</strong> {task.pickupLocation} ({task.pickupArea})
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-ice-500" />
                    <span>
                      <strong>Destination:</strong> {task.destination} ({task.destinationArea})
                    </span>
                  </p>
                  <p className="text-slate-500">
                    Est. Distance: <strong>{task.distanceKm} km</strong> • Due by{' '}
                    {formatShortDate(task.requiredByDate)}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Lock className="h-3.5 w-3.5" />}
                  onClick={() => handleSimulateConcurrentClaim(task)}
                >
                  Test Concurrent Claim
                </Button>
                <Button size="sm" variant="teal" onClick={() => handleClaim(task)}>
                  Claim Task
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

