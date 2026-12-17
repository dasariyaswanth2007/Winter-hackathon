import React, { useMemo, useState } from 'react';
import { ClipboardPlus, Edit3, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { apiService } from '../services/apiClient';
import { ItemCategory, RequestPriority, ShelterRequest } from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import {
  formatShortDate,
  ITEM_CATEGORY_LABELS,
  priorityBadgeVariant,
} from '../utils/formatters';

export const ShelterRequestsPage: React.FC = () => {
  const { user } = useAuth();
  const { state, notify, refreshState } = usePlatform();

  const approvedShelters = useMemo(
    () =>
      state.organisations.filter(
        (o) => o.type === 'SHELTER' && o.approvalStatus === 'APPROVED'
      ),
    [state.organisations]
  );

  const [createOpen, setCreateOpen] = useState(false);
  const [shelterId, setShelterId] = useState(
    user?.organisationId && approvedShelters.some((s) => s.id === user.organisationId)
      ? user.organisationId
      : approvedShelters[0]?.id || 'SH-01'
  );
  const [itemType, setItemType] = useState<ItemCategory>('BLANKET');
  const [quantityRequested, setQuantityRequested] = useState('60');
  const [priority, setPriority] = useState<RequestPriority>('HIGH');
  const [requiredByDate, setRequiredByDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  });
  const [notes, setNotes] = useState('');

  const [editReq, setEditReq] = useState<ShelterRequest | null>(null);
  const [editQty, setEditQty] = useState('');
  const [editPriority, setEditPriority] = useState<RequestPriority>('HIGH');

  const visibleRequests = useMemo(() => {
    if (user?.role === 'SHELTER_COORDINATOR' && user.organisationId) {
      return state.requests.filter((r) => r.shelterId === user.organisationId);
    }
    return state.requests;
  }, [state.requests, user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const qty = Number(quantityRequested);
    if (!Number.isInteger(qty) || qty <= 0) {
      notify({ variant: 'error', title: 'Quantity must be a positive integer' });
      return;
    }
    try {
      const created = await apiService.createShelterRequest(user, {
        shelterId,
        itemType,
        quantityRequested: qty,
        priority,
        requiredByDate,
        notes,
      });
      await refreshState();
      notify({
        variant: 'success',
        title: `Request ${created.id} submitted`,
        description: `${created.quantityRequested} ${ITEM_CATEGORY_LABELS[created.itemType]} requested.`,
      });
      setCreateOpen(false);
      setNotes('');
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Unable to submit request',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editReq) return;
    try {
      await apiService.updateOrCancelShelterRequest(user, editReq.id, {
        quantityRequested: Number(editQty),
        priority: editPriority,
      });
      await refreshState();
      notify({ variant: 'success', title: `Updated ${editReq.id}` });
      setEditReq(null);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Update rejected',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleCancel = async (req: ShelterRequest) => {
    if (!user) return;
    try {
      await apiService.updateOrCancelShelterRequest(user, req.id, { cancel: true });
      await refreshState();
      notify({
        variant: 'warning',
        title: `Cancelled ${req.id}`,
        description: 'Any un-dispatched stock allocations were safely returned to inventory.',
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Cancel failed',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            Shelter Relief Requests
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track requested, allocated, dispatched, and received quantities separately with timeline visibility.
          </p>
        </div>
        <Button
          variant="primary"
          leftIcon={<ClipboardPlus className="h-4 w-4" />}
          onClick={() => setCreateOpen(true)}
        >
          Submit Shelter Request
        </Button>
      </div>

      {visibleRequests.length === 0 ? (
        <EmptyState
          icon={<ClipboardPlus className="h-6 w-6" />}
          title="No shelter requests yet"
          description="Submit a winter-relief request to enter the smart matching queue."
        />
      ) : (
        <div className="space-y-4">
          {visibleRequests.map((req) => {
            const timelineSteps = [
              { label: 'Requested', done: true },
              { label: 'Allocated', done: req.quantityAllocated > 0 },
              { label: 'Dispatched', done: req.quantityDispatched > 0 },
              { label: 'Confirmed', done: req.quantityReceived >= req.quantityRequested },
            ];
            return (
              <Card key={req.id}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-arctic-600 dark:text-arctic-400">
                        {req.id}
                      </span>
                      <Badge variant={priorityBadgeVariant(req.priority)}>{req.priority}</Badge>
                      <Badge
                        variant={
                          req.status === 'FULFILLED'
                            ? 'success'
                            : req.status === 'CANCELLED'
                              ? 'danger'
                              : 'info'
                        }
                      >
                        {req.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-navy-900 dark:text-white">
                      {req.quantityRequested} {ITEM_CATEGORY_LABELS[req.itemType]} • {req.shelterName}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Zone: {req.areaLabel} • Required by {formatShortDate(req.requiredByDate)}
                    </p>
                    {req.notes && (
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{req.notes}</p>
                    )}
                    {req.damagedOrMissingNotes && (
                      <p className="mt-1 text-xs font-medium text-rose-600">
                        Issue Reported: {req.damagedOrMissingNotes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {req.status !== 'FULFILLED' && req.status !== 'CANCELLED' && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                          onClick={() => {
                            setEditReq(req);
                            setEditQty(String(req.quantityRequested));
                            setEditPriority(req.priority);
                          }}
                        >
                          Update
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() => handleCancel(req)}
                        >
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {/* 4 Separate Quantity Counters */}
                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-4 dark:bg-navy-950">
                  <div>
                    <p className="text-[11px] text-slate-500">Requested</p>
                    <p className="text-lg font-bold text-navy-900 dark:text-white">
                      {req.quantityRequested}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Allocated</p>
                    <p className="text-lg font-bold text-ice-500">{req.quantityAllocated}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Dispatched</p>
                    <p className="text-lg font-bold text-amber-600">{req.quantityDispatched}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Confirmed Received</p>
                    <p className="text-lg font-bold text-emerald-600">{req.quantityReceived}</p>
                  </div>
                </div>

                {/* Request Tracking Timeline */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {timelineSteps.map((step, idx) => (
                    <div key={step.label} className="flex flex-1 items-center gap-2">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                          step.done
                            ? 'bg-arctic-600 text-white'
                            : 'bg-slate-200 text-slate-500 dark:bg-navy-800'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          step.done
                            ? 'text-navy-900 dark:text-white'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {step.label}
                      </span>
                      {idx < timelineSteps.length - 1 && (
                        <div className="hidden h-0.5 flex-1 bg-slate-200 sm:block dark:bg-navy-800" />
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Submit Request Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Submit Shelter Winter-Relief Request"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium">Approved Shelter *</label>
            <select
              value={shelterId}
              onChange={(e) => setShelterId(e.target.value)}
              disabled={user?.role === 'SHELTER_COORDINATOR' && Boolean(user.organisationId)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            >
              {approvedShelters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.publicAreaLabel})
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium">Item Category *</label>
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value as ItemCategory)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              >
                {Object.entries(ITEM_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium">Required Quantity *</label>
              <input
                type="number"
                min={1}
                step={1}
                required
                value={quantityRequested}
                onChange={(e) => setQuantityRequested(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium">Priority *</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as RequestPriority)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              >
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium">Required By Date *</label>
              <input
                type="date"
                required
                value={requiredByDate}
                onChange={(e) => setRequiredByDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium">Notes / Intake Context</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Cold snap surge beds, youth sizing needs..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Publish Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Update Request Modal */}
      <Modal
        open={editReq !== null}
        onClose={() => setEditReq(null)}
        title={`Update Request • ${editReq?.id || ''}`}
      >
        {editReq && (
          <form onSubmit={handleEditSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium">
                  Required Quantity (min dispatched: {editReq.quantityDispatched})
                </label>
                <input
                  type="number"
                  min={Math.max(1, editReq.quantityDispatched)}
                  required
                  value={editQty}
                  onChange={(e) => setEditQty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Priority</label>
                <select
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value as RequestPriority)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
                >
                  <option value="CRITICAL">Critical</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditReq(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Save Update
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

