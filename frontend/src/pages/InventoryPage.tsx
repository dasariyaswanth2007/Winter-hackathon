import React, { useMemo, useState } from 'react';
import { Boxes, Download, History } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import {
  exportRowsToCsv,
  formatDateTime,
  ITEM_CATEGORY_LABELS,
} from '../utils/formatters';

export const InventoryPage: React.FC = () => {
  const { user } = useAuth();
  const { state } = usePlatform();
  const [selectedBatchId, setSelectedBatchId] = useState<string>('ALL');

  const scopedDonations = useMemo(() => {
    if (user?.role === 'CENTRE_STAFF' && user.organisationId) {
      return state.donations.filter((d) => d.centreId === user.organisationId);
    }
    return state.donations;
  }, [state.donations, user]);

  const scopedDonationIds = useMemo(
    () => new Set(scopedDonations.map((d) => d.id)),
    [scopedDonations]
  );

  const summary = useMemo(() => {
    return scopedDonations.reduce(
      (acc, d) => ({
        received: acc.received + d.quantityReceived,
        available: acc.available + d.quantityAvailable,
        allocated: acc.allocated + d.quantityAllocated,
        dispatched: acc.dispatched + d.quantityDispatched,
        delivered: acc.delivered + d.quantityDelivered,
      }),
      { received: 0, available: 0, allocated: 0, dispatched: 0, delivered: 0 }
    );
  }, [scopedDonations]);

  const movements = useMemo(() => {
    const base = state.stockMovements.filter((m) => scopedDonationIds.has(m.donationId));
    if (selectedBatchId === 'ALL') return base;
    return base.filter((m) => m.donationId === selectedBatchId);
  }, [state.stockMovements, scopedDonationIds, selectedBatchId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            Inventory & Stock Ledger
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Strict accounting across Received, Available, Allocated, Dispatched, and Delivered quantities.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          leftIcon={<Download className="h-4 w-4" />}
          onClick={() =>
            exportRowsToCsv(
              'blanket-run-stock-movements.csv',
              ['Timestamp', 'Batch', 'Item', 'Movement', 'Delta', 'Balance After', 'Reference', 'Actor', 'Note'],
              movements.map((m) => [
                m.createdAt,
                m.batchCode,
                m.itemType,
                m.movementType,
                m.quantityDelta,
                m.balanceAfter,
                m.referenceId,
                m.actorName,
                m.note,
              ])
            )
          }
        >
          Export Movement Ledger
        </Button>
      </div>

      {/* Totals Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: 'Total Received', val: summary.received, color: 'text-navy-900 dark:text-white' },
          { label: 'Available Pool', val: summary.available, color: 'text-arctic-600 dark:text-arctic-400' },
          { label: 'Allocated (Pre-Pickup)', val: summary.allocated, color: 'text-ice-500' },
          { label: 'Dispatched (In Transit)', val: summary.dispatched, color: 'text-amber-600' },
          { label: 'Delivered & Confirmed', val: summary.delivered, color: 'text-emerald-600' },
        ].map((item) => (
          <Card key={item.label} padding="sm">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {item.label}
            </p>
            <p className={`mt-1 text-2xl font-bold ${item.color}`}>{item.val}</p>
          </Card>
        ))}
      </div>

      {/* Batch Stock Breakdown Table */}
      <Card>
        <CardHeader
          title="Batch Inventory Breakdown"
          subtitle="Click a row to filter its stock movement history below"
          action={<Boxes className="h-5 w-5 text-arctic-600" />}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <th className="py-2 pr-3">Batch</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Centre</th>
                <th className="py-2 pr-3">Condition</th>
                <th className="py-2 pr-3 text-right">Received</th>
                <th className="py-2 pr-3 text-right">Available</th>
                <th className="py-2 pr-3 text-right">Allocated</th>
                <th className="py-2 pr-3 text-right">Dispatched</th>
                <th className="py-2 text-right">Delivered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {scopedDonations.map((d) => (
                <tr
                  key={d.id}
                  onClick={() => setSelectedBatchId(d.id === selectedBatchId ? 'ALL' : d.id)}
                  className={`cursor-pointer transition-colors hover:bg-ice-50/50 dark:hover:bg-navy-800/50 ${
                    selectedBatchId === d.id ? 'bg-ice-50 dark:bg-navy-800' : ''
                  }`}
                >
                  <td className="py-2.5 pr-3 font-mono font-semibold text-navy-900 dark:text-white">
                    {d.batchCode}
                  </td>
                  <td className="py-2.5 pr-3">{ITEM_CATEGORY_LABELS[d.itemType]}</td>
                  <td className="py-2.5 pr-3 text-slate-500">{d.centreName}</td>
                  <td className="py-2.5 pr-3">
                    <Badge variant={d.condition === 'DAMAGED' ? 'danger' : 'teal'}>
                      {d.condition}
                    </Badge>
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono">{d.quantityReceived}</td>
                  <td className="py-2.5 pr-3 text-right font-mono font-bold text-arctic-600 dark:text-arctic-400">
                    {d.quantityAvailable}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono">{d.quantityAllocated}</td>
                  <td className="py-2.5 pr-3 text-right font-mono">{d.quantityDispatched}</td>
                  <td className="py-2.5 text-right font-mono text-emerald-600">
                    {d.quantityDelivered}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Stock Movement History */}
      <Card>
        <CardHeader
          title="Stock Movement History"
          subtitle={
            selectedBatchId === 'ALL'
              ? 'Showing all immutable stock movements'
              : `Filtered to batch ${state.donations.find((d) => d.id === selectedBatchId)?.batchCode}`
          }
          action={
            selectedBatchId !== 'ALL' ? (
              <Button size="sm" variant="outline" onClick={() => setSelectedBatchId('ALL')}>
                Show All Batches
              </Button>
            ) : (
              <History className="h-5 w-5 text-slate-400" />
            )
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <th className="py-2 pr-3">Timestamp</th>
                <th className="py-2 pr-3">Batch</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3 text-right">Delta</th>
                <th className="py-2 pr-3 text-right">Avail After</th>
                <th className="py-2 pr-3">Actor</th>
                <th className="py-2">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="whitespace-nowrap py-2.5 pr-3 text-slate-500">
                    {formatDateTime(m.createdAt)}
                  </td>
                  <td className="py-2.5 pr-3 font-mono font-semibold">{m.batchCode}</td>
                  <td className="py-2.5 pr-3">
                    <Badge
                      variant={
                        m.movementType === 'RECEIVED' || m.movementType === 'RELEASED'
                          ? 'success'
                          : m.movementType === 'ALLOCATED'
                            ? 'info'
                            : 'neutral'
                      }
                    >
                      {m.movementType}
                    </Badge>
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono">
                    {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono font-semibold">
                    {m.balanceAfter}
                  </td>
                  <td className="py-2.5 pr-3">{m.actorName}</td>
                  <td className="py-2.5 text-slate-600 dark:text-slate-300">{m.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

