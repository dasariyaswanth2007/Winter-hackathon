import React, { useMemo, useState } from 'react';
import { Edit3, PackagePlus, QrCode, Search, Upload } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../contexts/AuthContext';
import { usePlatform } from '../contexts/PlatformContext';
import { apiService } from '../services/apiClient';
import { Donation, ItemCategory, ItemCondition } from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { formatShortDate, ITEM_CATEGORY_LABELS } from '../utils/formatters';

export const DonationsPage: React.FC = () => {
  const { user } = useAuth();
  const { state, notify, refreshState } = usePlatform();

  const centres = useMemo(
    () =>
      state.organisations.filter(
        (o) =>
          o.type === 'COLLECTION_CENTRE' &&
          o.approvalStatus === 'APPROVED' &&
          (user?.role !== 'CENTRE_STAFF' || !user.organisationId || o.id === user.organisationId)
      ),
    [state.organisations, user]
  );

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<ItemCategory | 'ALL'>('ALL');
  const [filterCondition, setFilterCondition] = useState<ItemCondition | 'ALL'>('ALL');

  const [createOpen, setCreateOpen] = useState(false);
  const [itemType, setItemType] = useState<ItemCategory>('BLANKET');
  const [quantity, setQuantity] = useState('50');
  const [condition, setCondition] = useState<ItemCondition>('GOOD');
  const [size, setSize] = useState('');
  const [centreId, setCentreId] = useState(user?.organisationId || centres[0]?.id || 'CC-01');
  const [receivedDate, setReceivedDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | undefined>();
  const [s3Status, setS3Status] = useState<string | null>(null);

  const [editingDonation, setEditingDonation] = useState<Donation | null>(null);
  const [editCondition, setEditCondition] = useState<ItemCondition>('GOOD');
  const [editDelta, setEditDelta] = useState('0');
  const [editNotes, setEditNotes] = useState('');

  const [qrDonation, setQrDonation] = useState<Donation | null>(null);

  const filtered = useMemo(() => {
    return state.donations.filter((d) => {
      if (user?.role === 'CENTRE_STAFF' && user.organisationId && d.centreId !== user.organisationId) {
        return false;
      }
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        d.batchCode.toLowerCase().includes(q) ||
        d.centreName.toLowerCase().includes(q) ||
        (d.notes || '').toLowerCase().includes(q);
      const matchesType = filterType === 'ALL' || d.itemType === filterType;
      const matchesCond = filterCondition === 'ALL' || d.condition === filterCondition;
      return matchesSearch && matchesType && matchesCond;
    });
  }, [state.donations, search, filterType, filterCondition, user]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoPreview(reader.result);
    };
    reader.readAsDataURL(file);

    const presigned = await apiService.getS3PresignedUploadUrl(file.name, file.type);
    setS3Status(
      presigned.configured
        ? `Presigned S3 upload ready (${presigned.objectKey})`
        : `Local preview attached (S3 bucket not configured in dev mode)`
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const parsedQty = Number(quantity);
    if (!Number.isInteger(parsedQty) || parsedQty <= 0) {
      notify({
        variant: 'error',
        title: 'Invalid quantity',
        description: 'Quantity must be a positive whole number.',
      });
      return;
    }
    try {
      const created = await apiService.registerDonation(user, {
        itemType,
        quantity: parsedQty,
        condition,
        size,
        centreId,
        receivedDate,
        photoUrl: photoPreview,
        notes,
      });
      await refreshState();
      notify({
        variant: 'success',
        title: `Batch ${created.batchCode} registered`,
        description: `${created.quantityReceived} ${ITEM_CATEGORY_LABELS[created.itemType]} added to available stock.`,
      });
      setCreateOpen(false);
      setQuantity('50');
      setSize('');
      setNotes('');
      setPhotoPreview(undefined);
      setS3Status(null);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Registration failed',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editingDonation) return;
    try {
      await apiService.updateDonation(user, editingDonation.id, {
        condition: editCondition,
        notes: editNotes,
        quantityAdjustmentDelta: Number(editDelta) || 0,
      });
      await refreshState();
      notify({ variant: 'success', title: `Updated ${editingDonation.batchCode}` });
      setEditingDonation(null);
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Update blocked',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 dark:text-white">
            Donation Intake & Batches
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Register winter relief supplies, generate QR traceability tags, and manage batch condition.
          </p>
        </div>
        <Button
          variant="primary"
          leftIcon={<PackagePlus className="h-4 w-4" />}
          onClick={() => setCreateOpen(true)}
        >
          Register New Donation
        </Button>
      </div>

      {/* Filters */}
      <Card padding="sm">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search batch code, centre, or notes..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-navy-950 dark:text-white"
            />
          </div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as ItemCategory | 'ALL')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950 dark:text-white"
          >
            <option value="ALL">All Item Types</option>
            {Object.entries(ITEM_CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          <select
            value={filterCondition}
            onChange={(e) => setFilterCondition(e.target.value as ItemCondition | 'ALL')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950 dark:text-white"
          >
            <option value="ALL">All Conditions</option>
            <option value="NEW">New</option>
            <option value="GOOD">Good</option>
            <option value="FAIR">Fair</option>
            <option value="DAMAGED">Damaged</option>
          </select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<PackagePlus className="h-6 w-6" />}
          title="No matching donation batches"
          description="Adjust your filters or register a new winter relief batch."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((don) => (
            <Card key={don.id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-arctic-600 dark:text-arctic-400">
                      {don.batchCode}
                    </span>
                    <h3 className="text-base font-semibold text-navy-900 dark:text-white">
                      {ITEM_CATEGORY_LABELS[don.itemType]}
                    </h3>
                  </div>
                  <Badge
                    variant={
                      don.condition === 'NEW'
                        ? 'success'
                        : don.condition === 'GOOD'
                          ? 'teal'
                          : don.condition === 'FAIR'
                            ? 'warning'
                            : 'danger'
                    }
                  >
                    {don.condition}
                  </Badge>
                </div>

                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {don.centreName} • Received {formatShortDate(don.receivedDate)}
                </p>
                {don.size && (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Size / Spec: {don.size}
                  </p>
                )}

                <div className="mt-4 grid grid-cols-4 gap-2 rounded-lg bg-slate-50 p-2.5 text-center dark:bg-navy-950">
                  <div>
                    <p className="text-[10px] text-slate-500">Avail</p>
                    <p className="text-sm font-bold text-arctic-600 dark:text-arctic-400">
                      {don.quantityAvailable}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Alloc</p>
                    <p className="text-sm font-bold text-navy-900 dark:text-white">
                      {don.quantityAllocated}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Disp</p>
                    <p className="text-sm font-bold text-amber-600">{don.quantityDispatched}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Deliv</p>
                    <p className="text-sm font-bold text-emerald-600">{don.quantityDelivered}</p>
                  </div>
                </div>

                {don.notes && (
                  <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300">
                    {don.notes}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<QrCode className="h-3.5 w-3.5" />}
                  onClick={() => setQrDonation(don)}
                >
                  Batch QR
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setEditingDonation(don);
                    setEditCondition(don.condition);
                    setEditDelta('0');
                    setEditNotes(don.notes || '');
                  }}
                >
                  Edit Batch
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Register New Donation Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Register New Donation Batch"
        subtitle="Creates a traceable batch with automatic stock movement and QR tag"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Item Category *
              </label>
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value as ItemCategory)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              >
                {Object.entries(ITEM_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Quantity *
              </label>
              <input
                type="number"
                min={1}
                step={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Condition *
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ItemCondition)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              >
                <option value="NEW">New</option>
                <option value="GOOD">Good</option>
                <option value="FAIR">Fair</option>
                <option value="DAMAGED">Damaged (Quarantined)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Size / Specification
              </label>
              <input
                type="text"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                placeholder="Queen / Mixed L-XL"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Collection Centre *
              </label>
              <select
                value={centreId}
                onChange={(e) => setCentreId(e.target.value)}
                disabled={user?.role === 'CENTRE_STAFF' && Boolean(user.organisationId)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              >
                {centres.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Received Date *
              </label>
              <input
                type="date"
                required
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Donation Photograph (Amazon S3 Presigned Upload)
            </label>
            <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-3 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-navy-950">
              <Upload className="h-4 w-4" />
              <span>Select image file</span>
              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </label>
            {s3Status && <p className="mt-1 text-[11px] text-arctic-600">{s3Status}</p>}
            {photoPreview && (
              <img
                src={photoPreview}
                alt="Donation batch preview"
                className="mt-2 h-24 w-auto rounded-lg object-cover"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Packaging, donor drive source, sorting notes..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Donation Batch
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Batch Modal */}
      <Modal
        open={editingDonation !== null}
        onClose={() => setEditingDonation(null)}
        title={`Edit Batch • ${editingDonation?.batchCode || ''}`}
        subtitle="Stock adjustments cannot reduce available inventory below zero"
      >
        {editingDonation && (
          <form onSubmit={handleEditSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium">Condition</label>
                <select
                  value={editCondition}
                  onChange={(e) => setEditCondition(e.target.value as ItemCondition)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
                >
                  <option value="NEW">New</option>
                  <option value="GOOD">Good</option>
                  <option value="FAIR">Fair</option>
                  <option value="DAMAGED">Damaged</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium">
                  Available Stock Adjustment (+/-)
                </label>
                <input
                  type="number"
                  value={editDelta}
                  onChange={(e) => setEditDelta(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
                />
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Current available: {editingDonation.quantityAvailable}
                </p>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium">Notes</label>
              <textarea
                rows={2}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingDonation(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Save Changes
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Batch QR Modal */}
      <Modal
        open={qrDonation !== null}
        onClose={() => setQrDonation(null)}
        title={`Traceability QR • ${qrDonation?.batchCode || ''}`}
        maxWidth="md"
      >
        {qrDonation && (
          <div className="flex flex-col items-center space-y-4 text-center">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <QRCodeSVG value={qrDonation.qrCodeValue} size={180} />
            </div>
            <div>
              <p className="font-mono text-xs font-semibold text-navy-900 dark:text-white">
                {qrDonation.qrCodeValue}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {qrDonation.quantityReceived} {ITEM_CATEGORY_LABELS[qrDonation.itemType]} •{' '}
                {qrDonation.centreName}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

