import React, { useMemo, useState } from 'react';
import { BarChart3, Building2, CheckCircle2, Download, Package, Users } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePlatform } from '../contexts/PlatformContext';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { StatCard } from '../components/ui/StatCard';
import { exportRowsToCsv, ITEM_CATEGORY_LABELS } from '../utils/formatters';

export const ImpactAnalyticsPage: React.FC = () => {
  const { state } = usePlatform();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const filteredDonations = useMemo(() => {
    return state.donations.filter((d) => {
      if (fromDate && d.receivedDate < fromDate) return false;
      if (toDate && d.receivedDate > toDate) return false;
      return true;
    });
  }, [state.donations, fromDate, toDate]);

  const metrics = useMemo(() => {
    const blanketsDelivered = filteredDonations
      .filter((d) => d.itemType === 'BLANKET')
      .reduce((s, d) => s + d.quantityDelivered, 0);
    const jacketsDelivered = filteredDonations
      .filter((d) => d.itemType === 'JACKET')
      .reduce((s, d) => s + d.quantityDelivered, 0);
    const sheltersSupported = new Set(
      state.allocations
        .filter((a) => a.status === 'COMPLETED' || a.status === 'DISPATCHED')
        .map((a) => a.shelterId)
    ).size;
    const volunteersInvolved = new Set(
      state.tasks.filter((t) => t.volunteerId).map((t) => t.volunteerId)
    ).size;
    const deliveriesCompleted = state.tasks.filter(
      (t) => t.status === 'RECEIPT_CONFIRMED'
    ).length;

    const verifiedBeneficiaries = state.organisations
      .filter((o) => o.type === 'SHELTER' && (o.verifiedBeneficiariesAssisted || 0) > 0)
      .reduce((s, o) => s + (o.verifiedBeneficiariesAssisted || 0), 0);

    return {
      blanketsDelivered,
      jacketsDelivered,
      sheltersSupported,
      volunteersInvolved,
      deliveriesCompleted,
      verifiedBeneficiaries,
    };
  }, [filteredDonations, state.allocations, state.tasks, state.organisations]);

  const monthlyData = useMemo(() => {
    const map = new Map<string, { month: string; collected: number; delivered: number }>();
    filteredDonations.forEach((d) => {
      const m = d.receivedDate.slice(0, 7);
      const cur = map.get(m) || { month: m, collected: 0, delivered: 0 };
      cur.collected += d.quantityReceived;
      cur.delivered += d.quantityDelivered;
      map.set(m, cur);
    });
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [filteredDonations]);

  const centrePerf = useMemo(() => {
    const map = new Map<string, { centre: string; received: number; allocated: number }>();
    filteredDonations.forEach((d) => {
      const cur = map.get(d.centreName) || {
        centre: d.centreName,
        received: 0,
        allocated: 0,
      };
      cur.received += d.quantityReceived;
      cur.allocated += d.quantityAllocated + d.quantityDispatched + d.quantityDelivered;
      map.set(d.centreName, cur);
    });
    return Array.from(map.values());
  }, [filteredDonations]);

  const shelterDemand = useMemo(() => {
    const map = new Map<string, { shelter: string; requested: number; received: number }>();
    state.requests
      .filter((r) => r.status !== 'CANCELLED')
      .forEach((r) => {
        const cur = map.get(r.shelterName) || {
          shelter: r.shelterName,
          requested: 0,
          received: 0,
        };
        cur.requested += r.quantityRequested;
        cur.received += r.quantityReceived;
        map.set(r.shelterName, cur);
      });
    return Array.from(map.values());
  }, [state.requests]);

  const handleExport = () => {
    exportRowsToCsv(
      'blanket-run-impact-analytics.csv',
      ['Batch', 'Item', 'Centre', 'Received Date', 'Received', 'Delivered'],
      filteredDonations.map((d) => [
        d.batchCode,
        ITEM_CATEGORY_LABELS[d.itemType],
        d.centreName,
        d.receivedDate,
        d.quantityReceived,
        d.quantityDelivered,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
              Social Impact Analytics
            </h1>
            <Badge variant="info">Actual Verified Counts Only</Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            All metrics reflect verified database quantities; no synthetic multipliers or unverified estimates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="From date"
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="To date"
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950"
          />
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={handleExport}
          >
            Export CSV
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Blankets Distributed (Actual)"
          value={metrics.blanketsDelivered}
          detail="Confirmed receipt at shelters"
          icon={<Package className="h-5 w-5" />}
          accent="teal"
        />
        <StatCard
          label="Jackets Distributed (Actual)"
          value={metrics.jacketsDelivered}
          detail="Confirmed receipt at shelters"
          icon={<Package className="h-5 w-5" />}
          accent="navy"
        />
        <StatCard
          label="Shelters Supported"
          value={metrics.sheltersSupported}
          detail="With dispatched or completed runs"
          icon={<Building2 className="h-5 w-5" />}
          accent="teal"
        />
        <StatCard
          label="Active Volunteers Involved"
          value={metrics.volunteersInvolved}
          detail="Assigned or completed dispatches"
          icon={<Users className="h-5 w-5" />}
          accent="navy"
        />
        <StatCard
          label="Deliveries Confirmed"
          value={metrics.deliveriesCompleted}
          detail="Full QR custody cycle complete"
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="emerald"
        />
        <StatCard
          label="Verified People Assisted"
          value={metrics.verifiedBeneficiaries}
          detail="Actual shelter intake records only"
          icon={<BarChart3 className="h-5 w-5" />}
          accent="teal"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Collected vs Delivered by Month"
            subtitle="Filtered by selected date range"
          />
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.4} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="collected" name="Collected" fill="#1A365D" radius={[4, 4, 0, 0]} />
                <Bar dataKey="delivered" name="Delivered" fill="#0D9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Collection Centre Performance"
            subtitle="Total received vs allocated/dispatched volume"
          />
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={centrePerf}>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.4} />
                <XAxis dataKey="centre" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="received" name="Received" fill="#2E86DE" radius={[4, 4, 0, 0]} />
                <Bar dataKey="allocated" name="Allocated/Out" fill="#0D9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Shelter Demand vs Confirmed Fulfilment"
          subtitle="Tracks outstanding shelter deficits across participating organisations"
        />
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={shelterDemand}>
              <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.4} />
              <XAxis dataKey="shelter" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="requested" name="Requested Units" fill="#1A365D" radius={[4, 4, 0, 0]} />
              <Bar dataKey="received" name="Confirmed Received" fill="#10B981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
};

