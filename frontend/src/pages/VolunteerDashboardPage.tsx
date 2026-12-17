import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, MapPin, PackageCheck, Truck, Upload } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { apiService } from '../services/apiClient';
import { DeliveryTask, VolunteerProfile } from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import {
  formatDateTime,
  ITEM_CATEGORY_LABELS,
  priorityBadgeVariant,
  TASK_STATUS_LABELS,
} from '../utils/formatters';

const AREA_OPTIONS = [
  'North District',
  'Central District',
  'East District',
  'West End',
  'South Harbor',
  'Lower East',
  'Midtown East',
];

export const VolunteerDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { state, notify, refreshState } = usePlatform();

  const myProfile = useMemo(
    () => state.volunteers.find((v) => v.userId === user?.id),
    [state.volunteers, user?.id]
  );

  const [isAvailable, setIsAvailable] = useState(myProfile?.isAvailable ?? true);
  const [preferredAreas, setPreferredAreas] = useState<string[]>(
    myProfile?.preferredAreas ?? ['Central District']
  );
  const [vehicleType, setVehicleType] = useState<VolunteerProfile['vehicleType']>(
    myProfile?.vehicleType ?? 'CAR'
  );
  const [proofTaskId, setProofTaskId] = useState<string | null>(null);
  const [proofUrl, setProofUrl] = useState<string>('');

  const myActiveTasks = useMemo(() => {
    return state.tasks.filter(
      (t) =>
        (user?.role === 'ADMIN' || t.volunteerId === user?.id) &&
        t.status !== 'RECEIPT_CONFIRMED' &&
        t.status !== 'AVAILABLE'
    );
  }, [state.tasks, user]);

  const myCompletedTasks = useMemo(() => {
    return state.tasks.filter(
      (t) =>
        (user?.role === 'ADMIN' || t.volunteerId === user?.id) &&
        t.status === 'RECEIPT_CONFIRMED'
    );
  }, [state.tasks, user]);

  const availableCount = state.tasks.filter((t) => t.status === 'AVAILABLE').length;

  const saveAvailability = async () => {
    if (!user) return;
    await apiService.updateVolunteerAvailability(user, {
      isAvailable,
      preferredAreas,
      vehicleType,
    });
    await refreshState();
    notify({ variant: 'success', title: 'Volunteer preferences saved' });
  };

  const toggleArea = (area: string) => {
    setPreferredAreas((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
    );
  };

  const handleAdvanceStatus = async (
    task: DeliveryTask,
    nextStatus: 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED'
  ) => {
    if (!user) return;
    try {
      await apiService.updateTaskStatus(
        user,
        task.id,
        nextStatus,
        proofTaskId === task.id && proofUrl ? proofUrl : undefined
      );
      await refreshState();
      notify({
        variant: 'success',
        title: `${task.taskCode} updated to ${TASK_STATUS_LABELS[nextStatus]}`,
      });
      setProofTaskId(null);
      setProofUrl('');
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Status update failed',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleRelease = async (task: DeliveryTask) => {
    if (!user) return;
    try {
      await apiService.releaseTask(user, task.id);
      await refreshState();
      notify({
        variant: 'warning',
        title: `Released ${task.taskCode}`,
        description: 'Task returned to the available volunteer queue.',
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Release blocked',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleProofFile = (taskId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProofTaskId(taskId);
        setProofUrl(reader.result);
        notify({ variant: 'info', title: 'Delivery proof image attached' });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            Volunteer Courier Workspace
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage availability, claim open relief dispatches, upload handover proof, and track completed runs.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/tasks">
            <Button variant="teal" size="sm">
              Browse Available Tasks ({availableCount})
            </Button>
          </Link>
          <Link to="/qr-scanner">
            <Button variant="outline" size="sm">
              Open QR Scanner
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="My Active Assignments"
          value={myActiveTasks.length}
          detail="Claimed / Picked Up / Transit"
          icon={<Truck className="h-5 w-5" />}
          accent="navy"
        />
        <StatCard
          label="Completed Deliveries"
          value={myProfile?.completedDeliveries ?? myCompletedTasks.length}
          detail="Confirmed by shelter intake"
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="emerald"
        />
        <StatCard
          label="Open Tasks Nearby"
          value={availableCount}
          detail="Ready for atomic claim"
          icon={<PackageCheck className="h-5 w-5" />}
          accent="teal"
        />
      </div>

      {/* Availability & Service Area Card */}
      <Card>
        <CardHeader
          title="Courier Availability & Service Zones"
          subtitle="Smart volunteer recommendations use these settings without exposing personal contact details"
          action={
            <Button size="sm" variant="primary" onClick={saveAvailability}>
              Save Preferences
            </Button>
          }
        />
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Dispatch Availability
            </label>
            <button
              type="button"
              onClick={() => setIsAvailable((v) => !v)}
              className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-xs font-semibold ${
                isAvailable
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-300'
              }`}
            >
              {isAvailable ? 'Available for Winter Runs' : 'Currently Off Duty'}
            </button>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Vehicle Capacity
            </label>
            <select
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value as VolunteerProfile['vehicleType'])}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            >
              <option value="BIKE">Cargo Bike / Small Pack</option>
              <option value="CAR">Sedan / Hatchback</option>
              <option value="VAN">Cargo Van / SUV</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Preferred Service Areas
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {AREA_OPTIONS.map((area) => {
                const active = preferredAreas.includes(area);
                return (
                  <button
                    key={area}
                    type="button"
                    onClick={() => toggleArea(area)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      active
                        ? 'bg-arctic-600 text-white'
                        : 'bg-slate-100 text-slate-600 dark:bg-navy-800 dark:text-slate-300'
                    }`}
                  >
                    {area}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Card>

      {/* Assigned Tasks */}
      <Card>
        <CardHeader
          title="Assigned & Active Delivery Tasks"
          subtitle="Advance delivery milestones or upload pickup/drop-off proof"
        />
        {myActiveTasks.length === 0 ? (
          <p className="text-xs text-slate-500">
            No active assigned tasks. Visit Available Tasks to claim one.
          </p>
        ) : (
          <div className="space-y-4">
            {myActiveTasks.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-arctic-600">
                        {t.taskCode}
                      </span>
                      <Badge variant={priorityBadgeVariant(t.urgency)}>{t.urgency}</Badge>
                      <Badge variant="info">{TASK_STATUS_LABELS[t.status]}</Badge>
                    </div>
                    <h4 className="mt-1 text-sm font-semibold text-navy-900 dark:text-white">
                      {t.quantity} {ITEM_CATEGORY_LABELS[t.itemType]} • {t.pickupLocation} →{' '}
                      {t.destination}
                    </h4>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5 text-arctic-600" />
                      {t.pickupArea} to {t.destinationArea} ({t.distanceKm} km) • Batch {t.batchCode}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-navy-800">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload Proof</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleProofFile(t.id, e)}
                      />
                    </label>

                    {t.status === 'CLAIMED' && (
                      <>
                        <Button
                          size="sm"
                          variant="teal"
                          onClick={() => handleAdvanceStatus(t, 'PICKED_UP')}
                        >
                          Mark Picked Up
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRelease(t)}
                        >
                          Release Task
                        </Button>
                      </>
                    )}
                    {t.status === 'PICKED_UP' && (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => handleAdvanceStatus(t, 'IN_TRANSIT')}
                        >
                          Mark In Transit
                        </Button>
                        <Button
                          size="sm"
                          variant="teal"
                          onClick={() => handleAdvanceStatus(t, 'DELIVERED')}
                        >
                          Mark Delivered
                        </Button>
                      </>
                    )}
                    {t.status === 'IN_TRANSIT' && (
                      <Button
                        size="sm"
                        variant="teal"
                        onClick={() => handleAdvanceStatus(t, 'DELIVERED')}
                      >
                        Mark Delivered
                      </Button>
                    )}
                  </div>
                </div>
                {proofTaskId === t.id && proofUrl && (
                  <p className="mt-2 text-xs text-emerald-600">
                    Proof photo staged for next status update.
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Completed History */}
      <Card>
        <CardHeader
          title="Completed Volunteer Activity History"
          subtitle="Deliveries confirmed by recipient shelters"
        />
        {myCompletedTasks.length === 0 ? (
          <p className="text-xs text-slate-500">No confirmed deliveries yet.</p>
        ) : (
          <div className="space-y-2">
            {myCompletedTasks.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-navy-950"
              >
                <span>
                  <strong className="font-mono">{t.taskCode}</strong> • {t.quantity}{' '}
                  {ITEM_CATEGORY_LABELS[t.itemType]} to {t.destination}
                </span>
                <span className="text-emerald-600">
                  Confirmed {formatDateTime(t.confirmedAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

