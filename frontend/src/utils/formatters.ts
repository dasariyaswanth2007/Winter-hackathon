import { ItemCategory, RequestPriority, TaskStatus } from '../types/domain';

export const ITEM_CATEGORY_LABELS: Record<ItemCategory, string> = {
  BLANKET: 'Blankets',
  JACKET: 'Jackets',
  SWEATER: 'Sweaters',
  WINTER_CLOTHING: 'Winter Clothing',
  THERMAL_KIT: 'Thermal Kits',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  AVAILABLE: 'Available',
  CLAIMED: 'Claimed',
  PICKED_UP: 'Picked Up',
  IN_TRANSIT: 'In Transit',
  DELIVERED: 'Delivered',
  RECEIPT_CONFIRMED: 'Receipt Confirmed',
};

export function formatShortDate(isoOrDate?: string): string {
  if (!isoOrDate) return '—';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function priorityBadgeVariant(
  priority: RequestPriority
): 'danger' | 'warning' | 'info' | 'neutral' {
  switch (priority) {
    case 'CRITICAL':
      return 'danger';
    case 'HIGH':
      return 'warning';
    case 'MEDIUM':
      return 'info';
    case 'LOW':
    default:
      return 'neutral';
  }
}

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | undefined | null)[][]
) {
  const escapeCell = (val: string | number | boolean | undefined | null) => {
    const str = val === undefined || val === null ? '' : String(val);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
