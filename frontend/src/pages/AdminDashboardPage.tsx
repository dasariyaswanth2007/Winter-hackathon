import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  Package,
  ShieldCheck,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { apiService } from '../services/apiClient';
import { recommendVolunteersForTask } from '../services/algorithms';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { StatCard } from '../components/ui/StatCard';
import {
  exportRowsToCsv,
  formatDateTime,
  ITEM_CATEGORY_LABELS,
  TASK_STATUS_LABELS,
} from '../utils/formatters';
import { DeliveryTask } from '../types/domain';

const PIE_COLORS = ['#1A365D', '#0D9488', '#2E86DE', '#F59E0B', '#64748B'];

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { state, notify, refreshState } = usePlatform();
  const [tab, setTab] = useState<'overview' | 'approvals' | 'users' | 'audit'>('overview');
  const [assignModalTask, setAssignModalTask] = useState<DeliveryTask | null>(null);
  const [selectedVolunteerId, setSelectedVolunteerId] = useState('');

  const kpis = useMemo(() => {
    const totalCollected = state.donations.reduce((s, d) => s + d.quantityReceived, 0);
    const availableBlankets = state.donations
      .filter((d) => d.itemType === 'BLANKET' && d.condition !== 'DAMAGED')
      .reduce((s, d) => s + d.quantityAvailable, 0);
    const availableJackets = state.donations
      .filter((d) => d.itemType === 'JACKET' && d.condition !== 'DAMAGED')
      .reduce((s, d) => s + d.quantityAvailable, 0);
    const activeShelters = state.organisations.filter(
      (o) => o.type === 'SHELTER' && o.approvalStatus === 'APPROVED'
    ).length;
    const pendingRequests = state.requests.filter(
      (r) => r.status !== 'FULFILLED' && r.status !== 'CANCELLED'
    ).length;
    const activeVolunteers = state.volunteers.filter((v) => v.isAvailable).length;
    const activeDeliveries = state.tasks.filter(
      (t) => t.status === 'CLAIMED' || t.status === 'PICKED_UP' || t.status === 'IN_TRANSIT'
    ).length;
    const completedDeliveries = state.tasks.filter(
      (t) => t.status === 'DELIVERED' || t.status === 'RECEIPT_CONFIRMED'
    ).length;
    const urgentRequests = state.requests.filter(
      (r) =>
        (r.priority === 'CRITICAL' || r.priority === 'HIGH') &&
        r.status !== 'FULFILLED' &&
        r.status !== 'CANCELLED'
    ).length;
    const lowStockBatches = state.donations.filter(
      (d) => d.quantityAvailable > 0 && d.quantityAvailable <= 20 && d.condition !== 'DAMAGED'
    );
    const pendingOrgs = state.organisations.filter((o) => o.approvalStatus === 'PENDING');

    return {
      totalCollected,
      availableBlankets,
      availableJackets,
      activeShelters,
      pendingRequests,
      activeVolunteers,
      activeDeliveries,
      completedDeliveries,
      urgentRequests,
      lowStockBatches,
      pendingOrgs,
    };
  }, [state]);

  // Monthly collection trends calculated directly from donations receivedDate
  const monthlyCollectionData = useMemo(() => {
    const map = new Map<string, number>();
    state.donations.forEach((d) => {
      const month = d.receivedDate.slice(0, 7);
      map.set(month, (map.get(month) || 0) + d.quantityReceived);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, units]) => ({ month, units }));
  }, [state.donations]);

  // Request fulfillment chart
  const fulfillmentByCategory = useMemo(() => {
    const map = new Map<string, { category: string; requested: number; allocated: number; received: number }>();
    state.requests
      .filter((r) => r.status !== 'CANCELLED')
      .forEach((r) => {
        const label = ITEM_CATEGORY_LABELS[r.itemType];
        const cur = map.get(label) || { category: label, requested: 0, allocated: 0, received: 0 };
        cur.requested += r.quantityRequested;
        cur.allocated += r.quantityAllocated;
        cur.received += r.quantityReceived;
        map.set(label, cur);
      });
    return Array.from(map.values());
  }, [state.requests]);

  // Donation distribution by collection centre
  const distributionByCentre = useMemo(() => {
    const map = new Map<string, number>();
    state.donations.forEach((d) => {
      map.set(d.centreName, (map.get(d.centreName) || 0) + d.quantityReceived);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [state.donations]);

  const handleOrgApproval = async (orgId: string, status: 'APPROVED' | 'REJECTED') => {
    if (!user) return;
    try {
      await apiService.updateOrganisationApproval(user, orgId, status);
      await refreshState();
      notify({
        variant: status === 'APPROVED' ? 'success' : 'warning',
        title: `Organisation ${status.toLowerCase()}`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Approval update failed',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleUserStatusToggle = async (targetUserId: string, nextStatus: 'ACTIVE' | 'SUSPENDED') => {
    if (!user) return;
    try {
      await apiService.updateUserStatus(user, targetUserId, nextStatus);
      await refreshState();
      notify({ variant: 'info', title: `User status set to ${nextStatus}` });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Failed to update user',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleAssignSubmit = async () => {
    if (!user || !assignModalTask || !selectedVolunteerId) return;
    try {
      await apiService.assignTaskByAdmin(user, assignModalTask.id, selectedVolunteerId);
      await refreshState();
      notify({
        variant: 'success',
        title: `Assigned ${assignModalTask.taskCode}`,
      });
      setAssignModalTask(null);
      setSelectedVolunteerId('');
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Assignment failed',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const exportAdminReport = () => {
    exportRowsToCsv(
      'blanket-run-admin-summary.csv',
      ['Batch', 'Item Type', 'Centre', 'Received', 'Available', 'Allocated', 'Dispatched', 'Delivered', 'Condition'],
      state.donations.map((d) => [
        d.batchCode,
        d.itemType,
        d.centreName,
        d.quantityReceived,
        d.quantityAvailable,
        d.quantityAllocated,
        d.quantityDispatched,
        d.quantityDelivered,
        d.condition,
      ])
    );
    notify({ variant: 'success', title: 'CSV report exported' });
  };

  const volunteerRecs = useMemo(() => {
    if (!assignModalTask) return [];
    return recommendVolunteersForTask(assignModalTask, state.volunteers);
  }, [assignModalTask, state.volunteers]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            Administrator Command Center
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live metrics computed from verified donations, requests, allocations, and deliveries.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/matching">
            <Button variant="teal" size="sm">
              Open Smart Matching
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={exportAdminReport}
          >
            Export CSV Report
          </Button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
        {[
          { id: 'overview', label: 'Operational Overview' },
          { id: 'approvals', label: `Pending Approvals (${kpis.pendingOrgs.length})` },
          { id: 'users', label: `Users & Volunteers (${state.users.length})` },
          { id: 'audit', label: `Audit Logs (${state.auditLogs.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === item.id
                ? 'bg-navy-900 text-white dark:bg-ice-500 dark:text-navy-950'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          {/* 10 KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard
              label="Total Collected"
              value={kpis.totalCollected}
              detail={`${state.donations.length} donation batches`}
              icon={<Package className="h-5 w-5" />}
              accent="navy"
            />
            <StatCard
              label="Available Blankets"
              value={kpis.availableBlankets}
              detail="Ready for allocation"
              icon={<Package className="h-5 w-5" />}
              accent="teal"
            />
            <StatCard
              label="Available Jackets"
              value={kpis.availableJackets}
              detail="Ready for allocation"
              icon={<Package className="h-5 w-5" />}
              accent="navy"
            />
            <StatCard
              label="Active Shelters"
              value={kpis.activeShelters}
              detail={`${kpis.pendingOrgs.length} pending review`}
              icon={<Building2 className="h-5 w-5" />}
              accent="teal"
            />
            <StatCard
              label="Pending Requests"
              value={kpis.pendingRequests}
              detail={`${kpis.urgentRequests} high/critical urgent`}
              icon={<ClipboardList className="h-5 w-5" />}
              accent="amber"
            />
            <StatCard
              label="Active Volunteers"
              value={kpis.activeVolunteers}
              detail={`of ${state.volunteers.length} registered`}
              icon={<Users className="h-5 w-5" />}
              accent="teal"
            />
            <StatCard
              label="Active Deliveries"
              value={kpis.activeDeliveries}
              detail="Claimed / Picked Up / Transit"
              icon={<Truck className="h-5 w-5" />}
              accent="navy"
            />
            <StatCard
              label="Completed Runs"
              value={kpis.completedDeliveries}
              detail="Delivered or Confirmed"
              icon={<CheckCircle2 className="h-5 w-5" />}
              accent="emerald"
            />
            <StatCard
              label="Urgent Requests"
              value={kpis.urgentRequests}
              detail="Critical & High priority"
              icon={<AlertTriangle className="h-5 w-5" />}
              accent="rose"
            />
            <StatCard
              label="Low-Stock Alerts"
              value={kpis.lowStockBatches.length}
              detail="Batches <= 20 units"
              icon={<AlertTriangle className="h-5 w-5" />}
              accent="amber"
            />
          </div>

          {/* Charts */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader
                title="Collection Trends"
                subtitle="Units registered by received month"
              />
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyCollectionData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.4} />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="units"
                      name="Units Collected"
                      stroke="#0D9488"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Request Fulfilment"
                subtitle="Requested vs Allocated vs Received"
              />
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fulfillmentByCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.4} />
                    <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="requested" name="Requested" fill="#1A365D" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="allocated" name="Allocated" fill="#2E86DE" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="received" name="Confirmed" fill="#0D9488" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Distribution by Centre"
                subtitle="Total received volume per hub"
              />
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={distributionByCentre}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={75}
                      paddingAngle={3}
                    >
                      {distributionByCentre.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Delivery Status Overview + Recent Activities */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader
                title="Delivery Task Control"
                subtitle="Assign or reassign volunteers with smart recommendations"
              />
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="py-2 pr-3">Task</th>
                      <th className="py-2 pr-3">Route</th>
                      <th className="py-2 pr-3">Volunteer</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {state.tasks.slice(0, 7).map((t) => (
                      <tr key={t.id}>
                        <td className="py-2.5 pr-3">
                          <p className="font-mono font-semibold text-navy-900 dark:text-white">
                            {t.taskCode}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {t.quantity} {ITEM_CATEGORY_LABELS[t.itemType]}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3">
                          <p className="font-medium text-slate-800 dark:text-slate-200">
                            {t.pickupArea} → {t.destinationArea}
                          </p>
                          <p className="text-[11px] text-slate-500">{t.distanceKm} km</p>
                        </td>
                        <td className="py-2.5 pr-3">
                          {t.volunteerName || (
                            <span className="italic text-slate-400">Unassigned</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3">
                          <Badge
                            variant={
                              t.status === 'RECEIPT_CONFIRMED'
                                ? 'success'
                                : t.status === 'AVAILABLE'
                                  ? 'warning'
                                  : 'info'
                            }
                          >
                            {TASK_STATUS_LABELS[t.status]}
                          </Badge>
                        </td>
                        <td className="py-2.5 text-right">
                          {t.status !== 'DELIVERED' && t.status !== 'RECEIPT_CONFIRMED' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setAssignModalTask(t);
                                setSelectedVolunteerId(t.volunteerId || '');
                              }}
                            >
                              {t.volunteerId ? 'Reassign' : 'Assign'}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader title="Recent Activities" subtitle="Latest system audit trail" />
              <div className="space-y-3">
                {state.auditLogs.slice(0, 6).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-navy-950/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-arctic-600 dark:text-arctic-400">
                        {log.action}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(log.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700 dark:text-slate-300">{log.details}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">By {log.actorName}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}

      {tab === 'approvals' && (
        <Card>
          <CardHeader
            title="Organisation Registrations & Approvals"
            subtitle="Approve or reject shelters and collection centres before operational access"
          />
          <div className="space-y-3">
            {state.organisations.map((org) => (
              <div
                key={org.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-navy-900 dark:text-white">
                      {org.name}
                    </p>
                    <Badge variant="neutral">
                      {org.type === 'SHELTER' ? 'Shelter / NGO' : 'Collection Centre'}
                    </Badge>
                    <Badge
                      variant={
                        org.approvalStatus === 'APPROVED'
                          ? 'success'
                          : org.approvalStatus === 'PENDING'
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      {org.approvalStatus}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {org.address} • Contact: {org.contactName} ({org.contactEmail})
                  </p>
                </div>
                <div className="flex gap-2">
                  {org.approvalStatus !== 'APPROVED' && (
                    <Button
                      size="sm"
                      variant="teal"
                      leftIcon={<Check className="h-3.5 w-3.5" />}
                      onClick={() => handleOrgApproval(org.id, 'APPROVED')}
                    >
                      Approve
                    </Button>
                  )}
                  {org.approvalStatus !== 'REJECTED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<X className="h-3.5 w-3.5" />}
                      onClick={() => handleOrgApproval(org.id, 'REJECTED')}
                    >
                      Reject
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'users' && (
        <Card>
          <CardHeader
            title="User & Role Directory"
            subtitle="Manage account statuses across Administrators, Staff, Shelters, and Volunteers"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Organisation</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-3 font-medium text-navy-900 dark:text-white">
                      {u.name}
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{u.email}</td>
                    <td className="py-2.5 pr-3">
                      <Badge variant="info">{u.role}</Badge>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-500">
                      {u.organisationName || 'Platform / Independent'}
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge variant={u.status === 'ACTIVE' ? 'success' : 'danger'}>
                        {u.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-right">
                      {u.id !== user?.id && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleUserStatusToggle(
                              u.id,
                              u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
                            )
                          }
                        >
                          {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'audit' && (
        <Card>
          <CardHeader
            title="Immutable Operations Audit Log"
            subtitle="Every stock adjustment, allocation, task claim, reassignment, and receipt confirmation"
            action={
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                onClick={() =>
                  exportRowsToCsv(
                    'blanket-run-audit-logs.csv',
                    ['ID', 'Timestamp', 'Actor', 'Role', 'Action', 'Entity', 'Details'],
                    state.auditLogs.map((l) => [
                      l.id,
                      l.createdAt,
                      l.actorName,
                      l.actorRole,
                      l.action,
                      `${l.entityType}:${l.entityId}`,
                      l.details,
                    ])
                  )
                }
              >
                Export CSV
              </Button>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Entity</th>
                  <th className="py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-slate-500">
                      {formatDateTime(l.createdAt)}
                    </td>
                    <td className="py-2.5 pr-3 font-medium">
                      {l.actorName}{' '}
                      <span className="text-[10px] text-slate-400">({l.actorRole})</span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-arctic-600 dark:text-arctic-400">
                      {l.action}
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{l.entityId}</td>
                    <td className="py-2.5 text-slate-700 dark:text-slate-300">{l.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Smart Volunteer Assignment Modal */}
      <Modal
        open={assignModalTask !== null}
        onClose={() => setAssignModalTask(null)}
        title={`Assign Volunteer • ${assignModalTask?.taskCode || ''}`}
        subtitle="Smart Volunteer Recommendations ranked by distance, availability, and current workload"
      >
        {assignModalTask && (
          <div className="space-y-4">
            <div className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-navy-950">
              <p className="font-semibold text-navy-900 dark:text-white">
                {assignModalTask.quantity} {ITEM_CATEGORY_LABELS[assignModalTask.itemType]} •{' '}
                {assignModalTask.pickupLocation} → {assignModalTask.destination}
              </p>
              <p className="mt-0.5 text-slate-500">
                Urgency: {assignModalTask.urgency} • Distance: {assignModalTask.distanceKm} km
              </p>
            </div>

            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-navy-900 dark:text-white">
                <ShieldCheck className="h-4 w-4 text-arctic-600" />
                Recommended Available Volunteers (Privacy-Preserving)
              </p>
              {volunteerRecs.map((rec) => (
                <label
                  key={rec.volunteerId}
                  className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3 text-xs transition-colors ${
                    selectedVolunteerId === rec.volunteerId
                      ? 'border-arctic-600 bg-teal-50/50 dark:border-arctic-400 dark:bg-teal-950/30'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-navy-800'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="radio"
                      name="volunteer"
                      checked={selectedVolunteerId === rec.volunteerId}
                      onChange={() => setSelectedVolunteerId(rec.volunteerId)}
                      className="mt-1"
                    />
                    <div>
                      <p className="font-semibold text-navy-900 dark:text-white">
                        {rec.volunteerName}{' '}
                        <span className="font-normal text-slate-500">({rec.vehicleType})</span>
                      </p>
                      <ul className="mt-1 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {rec.reasons.map((r) => (
                          <li key={r}>• {r}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <Badge variant={rec.score >= 75 ? 'teal' : 'info'}>
                    Score {rec.score}
                  </Badge>
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setAssignModalTask(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={!selectedVolunteerId}
                onClick={handleAssignSubmit}
              >
                Confirm Assignment
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
