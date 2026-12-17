import React, { useMemo, useState } from 'react';
import { Check, GitMerge, Info, SlidersHorizontal, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { apiService } from '../services/apiClient';
import { generateMatchingSuggestions } from '../services/algorithms';
import { MatchingSuggestion } from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import {
  formatShortDate,
  ITEM_CATEGORY_LABELS,
  priorityBadgeVariant,
} from '../utils/formatters';

export const SmartMatchingPage: React.FC = () => {
  const { user } = useAuth();
  const { state, notify, refreshState } = usePlatform();

  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [modifyModal, setModifyModal] = useState<MatchingSuggestion | null>(null);
  const [customQty, setCustomQty] = useState('');

  const suggestions = useMemo(() => {
    return generateMatchingSuggestions(
      state.donations,
      state.requests,
      state.organisations
    ).filter((s) => !dismissedIds.includes(s.id));
  }, [state.donations, state.requests, state.organisations, dismissedIds]);

  const handleApprove = async (sug: MatchingSuggestion, qty = sug.suggestedQuantity) => {
    if (!user) return;
    try {
      const res = await apiService.allocateStock(user, {
        requestId: sug.requestId,
        donationId: sug.donationId,
        quantity: qty,
        reason: sug.reasons.join('; '),
      });
      await refreshState();
      notify({
        variant: 'success',
        title: `Allocation approved (${res.task.taskCode})`,
        description: `${qty} ${ITEM_CATEGORY_LABELS[sug.itemType]} allocated from ${sug.batchCode} to ${sug.shelterName}.`,
      });
      setModifyModal(null);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Allocation failed',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            Smart Donation Matching Engine
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Rule-based supply-demand scoring using item compatibility, available quantity, shelter deficit, distance, urgency, and batch condition.
          </p>
        </div>
        {dismissedIds.length > 0 && (
          <Button size="sm" variant="outline" onClick={() => setDismissedIds([])}>
            Restore Dismissed ({dismissedIds.length})
          </Button>
        )}
      </div>

      <Card padding="sm" className="border-ice-200 bg-ice-50/70 dark:border-navy-700 dark:bg-navy-900">
        <div className="flex items-start gap-2.5 text-xs text-navy-900 dark:text-ice-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-arctic-600 dark:text-arctic-400" />
          <span>
            <strong>Explainable Rules (Non-ML):</strong> Suggestions exclude damaged batches,
            respect partial allocations, and execute inside atomic transactions so available
            stock can never go negative.
          </span>
        </div>
      </Card>

      {suggestions.length === 0 ? (
        <EmptyState
          icon={<GitMerge className="h-6 w-6" />}
          title="No open rule-based matches right now"
          description="Either all active shelter requests are allocated, or compatible available stock is depleted."
        />
      ) : (
        <div className="space-y-4">
          {suggestions.map((sug) => (
            <Card key={sug.id}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={priorityBadgeVariant(sug.priority)}>
                      {sug.priority}
                    </Badge>
                    <Badge variant="teal">Priority Score {sug.priorityScore}/100</Badge>
                    <span className="font-mono text-xs text-slate-500">
                      {sug.requestId} ↔ {sug.batchCode}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-navy-900 dark:text-white">
                    Allocate {sug.suggestedQuantity} {ITEM_CATEGORY_LABELS[sug.itemType]} →{' '}
                    {sug.shelterName}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    From <strong>{sug.centreName}</strong> ({sug.availableQuantity} avail,{' '}
                    {sug.condition}) • Distance: <strong>{sug.distanceKm} km</strong> •
                    Required by {formatShortDate(sug.requiredByDate)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="teal"
                    leftIcon={<Check className="h-3.5 w-3.5" />}
                    onClick={() => handleApprove(sug)}
                  >
                    Approve ({sug.suggestedQuantity})
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setModifyModal(sug);
                      setCustomQty(String(sug.suggestedQuantity));
                    }}
                  >
                    Modify Qty
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<X className="h-3.5 w-3.5" />}
                    onClick={() => setDismissedIds((prev) => [...prev, sug.id])}
                  >
                    Reject
                  </Button>
                </div>
              </div>

              <div className="mt-3 rounded-lg bg-slate-50 p-3 dark:bg-navy-950">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Reasons for Recommendation
                </p>
                <ul className="mt-1.5 grid gap-1 text-xs text-slate-700 sm:grid-cols-2 dark:text-slate-300">
                  {sug.reasons.map((r) => (
                    <li key={r}>• {r}</li>
                  ))}
                </ul>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Recent Allocations Table */}
      <Card>
        <CardHeader
          title="Active & Completed Allocations"
          subtitle="Audit-linked stock allocations powering delivery tasks"
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <th className="py-2 pr-3">Allocation</th>
                <th className="py-2 pr-3">Batch</th>
                <th className="py-2 pr-3">Shelter</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3 text-right">Units</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.allocations.slice(0, 10).map((a) => (
                <tr key={a.id}>
                  <td className="py-2 pr-3 font-mono font-semibold">{a.id}</td>
                  <td className="py-2 pr-3 font-mono">{a.batchCode}</td>
                  <td className="py-2 pr-3">{a.shelterName}</td>
                  <td className="py-2 pr-3">{ITEM_CATEGORY_LABELS[a.itemType]}</td>
                  <td className="py-2 pr-3 text-right font-mono font-semibold">
                    {a.quantityAllocated}
                  </td>
                  <td className="py-2">
                    <Badge
                      variant={
                        a.status === 'COMPLETED'
                          ? 'success'
                          : a.status === 'CANCELLED'
                            ? 'danger'
                            : 'info'
                      }
                    >
                      {a.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={modifyModal !== null}
        onClose={() => setModifyModal(null)}
        title="Modify Partial Allocation Quantity"
        maxWidth="md"
      >
        {modifyModal && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Batch <strong>{modifyModal.batchCode}</strong> has{' '}
              <strong>{modifyModal.availableQuantity}</strong> units available;{' '}
              <strong>{modifyModal.shelterName}</strong> needs{' '}
              <strong>{modifyModal.remainingNeed}</strong> units.
            </p>
            <div>
              <label className="block text-xs font-medium">Allocation Quantity</label>
              <input
                type="number"
                min={1}
                max={Math.min(modifyModal.availableQuantity, modifyModal.remainingNeed)}
                value={customQty}
                onChange={(e) => setCustomQty(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setModifyModal(null)}>
                Cancel
              </Button>
              <Button
                variant="teal"
                onClick={() => handleApprove(modifyModal, Number(customQty))}
              >
                Confirm Partial Allocation
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

