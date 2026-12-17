import React, { useMemo, useState } from 'react';
import { QrCode, ScanLine, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { apiService } from '../services/apiClient';
import { JourneyStage } from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { formatDateTime, ITEM_CATEGORY_LABELS } from '../utils/formatters';

const JOURNEY_STAGES: { id: JourneyStage; label: string }[] = [
  { id: 'REGISTERED', label: 'Donation Registered' },
  { id: 'ALLOCATED', label: 'Allocated' },
  { id: 'VOLUNTEER_ASSIGNED', label: 'Volunteer Assigned' },
  { id: 'PICKED_UP', label: 'Picked Up' },
  { id: 'DELIVERED', label: 'Delivered' },
  { id: 'RECEIPT_CONFIRMED', label: 'Receipt Confirmed' },
];

export const QrScannerPage: React.FC = () => {
  const { user } = useAuth();
  const { state, notify, refreshState } = usePlatform();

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

  const [qrInput, setQrInput] = useState(
    scopedTasks.find((t) => t.status === 'CLAIMED' || t.status === 'PICKED_UP' || t.status === 'DELIVERED')
      ?.qrCodeValue || scopedTasks[0]?.qrCodeValue || ''
  );
  const [scanNote, setScanNote] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState(scopedTasks[0]?.id || '');

  const selectedTask = useMemo(
    () => scopedTasks.find((t) => t.id === selectedTaskId) || scopedTasks[0],
    [scopedTasks, selectedTaskId]
  );

  const journeyEvents = useMemo(() => {
    if (!selectedTask) return [];
    return state.qrRecords.filter(
      (r) =>
        r.taskId === selectedTask.id ||
        (r.donationId === selectedTask.donationId && r.stage === 'REGISTERED')
    );
  }, [state.qrRecords, selectedTask]);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !qrInput.trim()) return;
    try {
      const res = await apiService.scanQrAndAdvance(user, qrInput, scanNote);
      await refreshState();
      if (res.task) setSelectedTaskId(res.task.id);
      notify({
        variant: 'success',
        title: 'QR Checkpoint Verified',
        description: res.message,
      });
      setScanNote('');
    } catch (err) {
      notify({
        variant: 'error',
        title: 'QR Verification Rejected',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
          QR Donation Traceability & Scanner
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Role-verified QR checkpoint scanning from batch intake through shelter receipt confirmation.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Scanner Panel */}
        <Card className="lg:col-span-5">
          <CardHeader
            title="Scan / Verify Handover QR"
            subtitle="Unauthorized roles or unassigned volunteers are rejected"
            action={<ScanLine className="h-5 w-5 text-arctic-600" />}
          />

          <form onSubmit={handleScan} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Select Task QR to Simulate Scan
              </label>
              <select
                value={selectedTaskId}
                onChange={(e) => {
                  setSelectedTaskId(e.target.value);
                  const found = scopedTasks.find((t) => t.id === e.target.value);
                  if (found) setQrInput(found.qrCodeValue);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
              >
                {scopedTasks.length === 0 ? (
                  <option value="">No tasks assigned to your scope</option>
                ) : (
                  scopedTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.taskCode} — {t.status} ({t.volunteerName || 'Unassigned'})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                QR Payload String
              </label>
              <input
                type="text"
                required
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Enter or paste QR payload string..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Handover Notes (Optional)
              </label>
              <input
                type="text"
                value={scanNote}
                onChange={(e) => setScanNote(e.target.value)}
                placeholder="Seal intact, verified count..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>

            <Button type="submit" variant="teal" className="w-full" leftIcon={<QrCode className="h-4 w-4" />}>
              Verify QR & Advance Stage
            </Button>
          </form>

          {selectedTask && (
            <div className="mt-5 flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-navy-950">
              <div className="rounded-xl bg-white p-3">
                <QRCodeSVG value={selectedTask.qrCodeValue} size={140} />
              </div>
              <p className="mt-2 font-mono text-[11px] font-semibold text-navy-900 dark:text-white">
                {selectedTask.qrCodeValue}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {selectedTask.quantity} {ITEM_CATEGORY_LABELS[selectedTask.itemType]} •{' '}
                {selectedTask.pickupLocation} → {selectedTask.destination}
              </p>
            </div>
          )}
        </Card>

        {/* Donation Journey Timeline */}
        <Card className="lg:col-span-7">
          <CardHeader
            title={`Donation Journey • ${selectedTask?.taskCode || ''}`}
            subtitle="Complete chain of custody across collection centre, volunteer, and shelter"
            action={<ShieldCheck className="h-5 w-5 text-arctic-600" />}
          />

          <div className="space-y-4">
            {JOURNEY_STAGES.map((stage, idx) => {
              const event = journeyEvents.find((e) => e.stage === stage.id);
              const done = Boolean(event);
              return (
                <div key={stage.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                        done
                          ? 'bg-arctic-600 text-white'
                          : 'bg-slate-200 text-slate-500 dark:bg-navy-800'
                      }`}
                    >
                      {idx + 1}
                    </div>
                    {idx < JOURNEY_STAGES.length - 1 && (
                      <div
                        className={`mt-1 h-8 w-0.5 ${
                          done ? 'bg-arctic-500' : 'bg-slate-200 dark:bg-navy-800'
                        }`}
                      />
                    )}
                  </div>
                  <div className="flex-1 pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p
                        className={`text-sm font-semibold ${
                          done
                            ? 'text-navy-900 dark:text-white'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {stage.label}
                      </p>
                      {event ? (
                        <Badge variant="success">{formatDateTime(event.timestamp)}</Badge>
                      ) : (
                        <Badge variant="neutral">Pending</Badge>
                      )}
                    </div>
                    {event && (
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                        {event.notes} • Verified by <strong>{event.scannedByName}</strong> (
                        {event.scannedByRole})
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
};

