import type { LocationInfo, RequestStatus, TransportArrangement } from '../types';

export const CROP_OPTIONS = [
  'Tomatoes',
  'Onions',
  'Potatoes',
  'Rice',
  'Maize',
  'Chillies',
  'Groundnuts',
];

export const QUALITY_GRADES = ['Grade A', 'Grade B', 'Grade C', 'Standard'];

export const BUSINESS_CATEGORIES = [
  'Agricultural company',
  'Food-processing industry',
  'Wholesale trader',
  'Retail business',
  'Supermarket chain',
  'Agricultural exporter',
];

export const STATE_OPTIONS = [
  'Andhra Pradesh',
  'Telangana',
  'Karnataka',
  'Maharashtra',
  'Tamil Nadu',
  'Gujarat',
  'Madhya Pradesh',
  'Punjab',
  'Uttar Pradesh',
];

export function formatINR(value: number | undefined | null): string {
  const num = Number(value) || 0;
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function formatKg(value: number | undefined | null): string {
  const num = Number(value) || 0;
  return `${num.toLocaleString('en-IN')} kg`;
}

export function formatLocation(loc?: LocationInfo | null): string {
  if (!loc) return 'Location not provided';
  return [loc.city, loc.district, loc.state].filter(Boolean).join(', ');
}

export function formatShortDate(iso?: string): string {
  if (!iso) return 'Not specified';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const TRANSPORT_OPTIONS: {
  value: TransportArrangement;
  label: string;
  short: string;
  description: string;
}[] = [
  {
    value: 'buyer_pickup',
    label: 'Buyer pickup',
    short: 'Buyer pays transport',
    description: 'Buyer arranges pickup and pays estimated transportation cost.',
  },
  {
    value: 'farmer_delivers',
    label: 'Farmer delivers',
    short: 'Farmer pays transport',
    description: 'Farmer delivers crop and pays estimated transportation cost.',
  },
  {
    value: 'shared',
    label: 'Shared transportation',
    short: 'Split 50% / 50%',
    description: 'Farmer and buyer share the estimated transportation cost equally.',
  },
];

export function transportLabel(arrangement?: TransportArrangement): string {
  return (
    TRANSPORT_OPTIONS.find((t) => t.value === arrangement)?.label || 'Buyer pickup'
  );
}

export function statusMeta(status: RequestStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'pending':
      return { label: 'Pending', className: 'bg-amber-50 text-amber-800 border-amber-200' };
    case 'counteroffer':
      return { label: 'Counteroffer', className: 'bg-sky-50 text-sky-800 border-sky-200' };
    case 'accepted':
      return { label: 'Accepted', className: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
    case 'completed':
      return { label: 'Completed', className: 'bg-green-700 text-white border-green-700' };
    case 'rejected':
      return { label: 'Rejected', className: 'bg-rose-50 text-rose-700 border-rose-200' };
    case 'cancelled':
      return { label: 'Cancelled', className: 'bg-slate-100 text-slate-600 border-slate-200' };
    default:
      return { label: status, className: 'bg-slate-100 text-slate-700 border-slate-200' };
  }
}
