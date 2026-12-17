import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, MapPin, PackageCheck, Shield } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { apiService } from '../services/apiClient';
import { DeliveryTask } from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { StatCard } from '../components/ui/StatCard';
import { ITEM_CATEGORY_LABELS, TASK_STATUS_LABELS } from '../utils/formatters';

export const SheltersPage: React.FC = () => {
  const { user } = useAuth();
  const { state, notify, refreshState } = usePlatform();

  const [confirmTask, setConfirmTask] = useState<DeliveryTask | null>(null);
  const [receivedQty, setReceivedQty] = useState('');
  const [issueNotes, setIssueNotes] = useState('');

  const shelters = useMemo(() => {
    const all = state.organisations.filter((o) => o.type === 'SHELTER');
    if (user?.role === 'SHELTER_COORDINATOR' && user.organisationId) {
      return all.filter((s) => s.id === user.organisationId);
    }
    return all;
  }, [state.organisations, user]);

  const myShelterId = user?.role === 'SHELTER_COORDINATOR' ? user.organisationId : undefined;
  const myShelter = shelters.find((s) => s.id === myShelterId) || shelters[0];

  const awaitingConfirmation = useMemo(() => {
    return state.tasks.filter(
      (t) =>
        t.status === 'DELIVERED' &&
        (user?.role === 'ADMIN' || !myShelterId || t.destinationShelterId === myShelterId)
    );
  }, [state.tasks, user?.role, myShelterId]);

  const myRequests = useMemo(() => {
    if (user?.role === 'SHELTER_COORDINATOR' && myShelterId) {
      return state.requests.filter((r) => r.shelterId === myShelterId);
    }
    return state.requests;
  }, [state.requests, user?.role, myShelterId]);

  const handleConfirmReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !confirmTask) return;
    try {
      await apiService.confirmDeliveryReceipt(user, confirmTask.id, {
        receivedQuantity: Number(receivedQty),
        damagedOrMissingNotes: issueNotes.trim() || undefined,
      });
      await refreshState();
      notify({
        variant: 'success',
        title: `Receipt confirmed for ${confirmTask.taskCode}`,
        description: `${receivedQty} units added to shelter inventory.`,
      });
      setConfirmTask(null);
      setIssueNotes('');
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Confirmation failed',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            {user?.role === 'SHELTER_COORDINATOR'
              ? `Shelter Portal • ${myShelter?.name || 'Coordinator'}`
              : 'Shelters & Receiving Operations'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage shelter readiness, track incoming deliveries, and confirm received winter supplies.
          </p>
        </div>
        <Link to="/requests">
          <Button variant="primary" size="sm">
            Manage Shelter Requests →
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active Shelters"
          value={shelters.filter((s) => s.approvalStatus === 'APPROVED').length}
          detail={`${shelters.filter((s) => s.approvalStatus === 'PENDING').length} pending`}
          icon={<Building2 className="h-5 w-5" />}
          accent="navy"
        />
        <StatCard
          label="Open Requests"
          value={myRequests.filter((r) => r.status !== 'FULFILLED' && r.status !== 'CANCELLED').length}
          detail="Awaiting fulfillment"
          icon={<PackageCheck className="h-5 w-5" />}
          accent="amber"
        />
        <StatCard
          label="Awaiting Receipt Confirmation"
          value={awaitingConfirmation.length}
          detail="Delivered to shelter gate"
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="teal"
        />
        <StatCard
          label="Verified Beneficiaries Assisted"
          value={shelters.reduce((s, o) => s + (o.verifiedBeneficiariesAssisted || 0), 0)}
          detail="Verified shelter intake records"
          icon={<Shield className="h-5 w-5" />}
          accent="emerald"
        />
      </div>

      {/* Pending Delivery Receipt Confirmations */}
      <Card>
        <CardHeader
          title="Deliveries Awaiting Receipt Confirmation"
          subtitle="Verify delivered item count and report any damaged or missing units"
        />
        {awaitingConfirmation.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No deliveries currently waiting for receipt confirmation.
          </p>
        ) : (
          <div className="space-y-3">
            {awaitingConfirmation.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-teal-200 bg-teal-50/40 p-4 dark:border-teal-800 dark:bg-teal-950/30"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-navy-900 dark:text-white">
                      {t.taskCode}
                    </span>
                    <Badge variant="teal">{TASK_STATUS_LABELS[t.status]}</Badge>
                  </div>
                  <p className="mt-1 text-sm font-medium text-navy-900 dark:text-white">
                    {t.quantity} {ITEM_CATEGORY_LABELS[t.itemType]} → {t.destination}
                  </p>
                  <p className="text-xs text-slate-500">
                    Delivered by {t.volunteerName || 'Courier'} • Batch {t.batchCode}
                  </p>
                </div>
                <Button
                  variant="teal"
                  size="sm"
                  onClick={() => {
                    setConfirmTask(t);
                    setReceivedQty(String(t.quantity));
                    setIssueNotes('');
                  }}
                >
                  Confirm Receipt
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Shelter Directory */}
      <Card>
        <CardHeader
          title={
            user?.role === 'SHELTER_COORDINATOR'
              ? 'My Shelter Profile & Capacity'
              : 'Registered Shelters & NGOs'
          }
          subtitle={
            user?.role === 'SHELTER_COORDINATOR'
              ? 'Your organisation details and verified stock status'
              : 'Protected refuge street addresses are concealed unless authorized'
          }
        />
        <div className="grid gap-4 md:grid-cols-2">
          {shelters.map((s) => {
            const canViewAddress =
              !s.isPrivateAddress || user?.role === 'ADMIN' || user?.organisationId === s.id;
            return (
              <div
                key={s.id}
                className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-navy-900 dark:text-white">
                      {s.name}
                    </h4>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5 text-arctic-600" />
                      {canViewAddress ? s.address : `${s.publicAreaLabel} (Address Restricted)`}
                    </p>
                  </div>
                  <Badge
                    variant={
                      s.approvalStatus === 'APPROVED'
                        ? 'success'
                        : s.approvalStatus === 'PENDING'
                          ? 'warning'
                          : 'danger'
                    }
                  >
                    {s.approvalStatus}
                  </Badge>
                </div>
                <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300">
                  <span>
                    Current Stock: <strong>{s.currentShelterStock ?? 0}</strong>
                  </span>
                  <span>
                    Target Capacity: <strong>{s.capacityOrStockTarget}</strong>
                  </span>
                  <span>
                    Beneficiaries Assisted: <strong>{s.verifiedBeneficiariesAssisted ?? 0}</strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Modal
        open={confirmTask !== null}
        onClose={() => setConfirmTask(null)}
        title={`Confirm Delivery Receipt • ${confirmTask?.taskCode || ''}`}
        subtitle="Confirm physical count received at shelter intake"
      >
        {confirmTask && (
          <form onSubmit={handleConfirmReceipt} className="space-y-4">
            <div>
              <label className="block text-xs font-medium">
                Confirmed Received Quantity (Expected: {confirmTask.quantity}) *
              </label>
              <input
                type="number"
                min={0}
                max={confirmTask.quantity}
                required
                value={receivedQty}
                onChange={(e) => setReceivedQty(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">
                Missing or Damaged Item Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={issueNotes}
                onChange={(e) => setIssueNotes(e.target.value)}
                placeholder="Leave blank if all items arrived intact..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setConfirmTask(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="teal">
                Confirm & Update Stock
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

