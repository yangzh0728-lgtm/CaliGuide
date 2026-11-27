import { createHash } from 'node:crypto';
import type {DailyEvent, DailyRegion} from '../../src/lib/dailyResources';

export type Region = DailyRegion;
// Garden remains a compatible subtype; the resource directory is open to other benefits.
export const categories = ['events', 'food', 'coupons', 'garden', 'free-goods', 'borrowing', 'culture', 'services'] as const;
export type Category = typeof categories[number];
export interface Resource {
  sourceId: string;
  sourceUrl: string;
  sourceRecordId: string;
  category: Category;
  regions: Region[];
  title: string;
  event?: DailyEvent;
  address: string | null;
  redemptionUrl?: string;
  exactEndAt?: string;
  postalCode?: string | null;
  phone?: string | null;
  coordinates?: { lat: number; lng: number } | null;
  schedule: Record<string, unknown> | null;
  eligibility: string | Record<string, unknown> | null;
  conditions: string | null;
  materials?: string[];
  tags?: string[];
  partnerOffer?: {
    kind: 'amount_off' | 'percent_off' | 'gift_with_purchase' | 'earned_credit';
    discountAmount?: number; percentOff?: number; percentBack?: number;
    maximumCreditPerPeriod?: number; creditExpiryDays?: number;
    currency: 'USD'; usesPerPeriod: number | null; period: 'day' | 'month' | 'quarter' | 'campaign';
    orderType: string; minimumSpend: number | null; redeemUrl: string;
    code: string | null; officialEndAt: string | null;
  };
  benefit?: { kind: 'giveaway' | 'loan' | 'free_service' | 'free_or_discounted_admission'; price: 'free' | 'mixed' | 'not_stated'; returnRequired?: boolean; redeemUrl: string | null };
  promotion?: { discountPerOrder: number; minimumSpend: number; maximumUses: number; maximumTotalDiscount: number; currency: 'USD'; membership: string; redemptionChannel: string; redeemUrl: string; durationDays: number; estimatedEndDate: string; expiryBasis: 'inferred_from_launch_duration'; officialEndAt: null; code: null };
  coupon?: { channel: 'app' | 'email'; discount: number | null; minimumSpend: number | null; currency: 'USD'; code: null; storeApplicability: 'confirm_with_store'; storeExamples: string[] };
  events?: Array<{ date: string; time: string | null; status: string }>;
  validFrom: string | null;
  validTo: string | null;
  warnings: string[];
  evidence: string;
}
export interface ResourceRecord extends Resource {
  id: string;
  fetchedAt: string;
  lastVerifiedAt: null;
  recheckAfter: string;
  publicationStatus: 'draft';
  availability: 'listed' | 'upcoming' | 'expired' | 'unavailable' | 'needs_verification';
  upcomingEvents: NonNullable<Resource['events']>;
}
export interface SourceOutcome { sourceId: string; status: 'ok' | 'failed' | 'blocked' }
export const localDate = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
export const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export function finalize(row: Resource, context: { fetchedAt: string; today: string }): ResourceRecord {
  if (!row.title || !row.sourceRecordId || !row.evidence) throw new Error('Missing required record fields');
  for (const date of [row.validFrom, row.validTo, ...(row.events ?? []).map(e => e.date)]) {
    if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) throw new Error(`Invalid source date: ${date}`);
  }
  const warnings = [...new Set(row.warnings)];
  const unavailable = warnings.some(w => ['conflicting_email_offer_amounts', 'expiry_not_stated', 'expiry_inferred_not_confirmed', 'loan_fee_not_stated', 'inactive_program', 'source_fetch_failed', 'not_seen_in_latest_fetch', 'stale_record'].includes(w));
  const availability = row.validTo && row.validTo < context.today ? 'expired' : warnings.includes('source_reports_unavailable') ? 'unavailable' : unavailable ? 'needs_verification' : row.validFrom && row.validFrom > context.today ? 'upcoming' : 'listed';
  return {
    ...row, warnings, id: `${row.sourceId}:${hash(row.sourceRecordId).slice(0, 20)}`,
    fetchedAt: context.fetchedAt, lastVerifiedAt: null,
    recheckAfter: new Date(Date.parse(context.fetchedAt) + (row.category === 'garden' ? 7 : 1) * 86400000).toISOString(),
    publicationStatus: 'draft', availability,
    upcomingEvents: (row.events ?? []).filter(e => e.date >= context.today && e.status === 'Active').sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export function reconcile(previous: ResourceRecord[], fresh: ResourceRecord[], outcomes: SourceOutcome[], today: string): ResourceRecord[] {
  const records = new Map(fresh.map(row => [row.id, row]));
  const status = new Map(outcomes.map(row => [row.sourceId, row.status]));
  for (const row of previous) {
    if (records.has(row.id)) continue;
    const reason = status.has(row.sourceId) ? status.get(row.sourceId) === 'ok' ? 'not_seen_in_latest_fetch' : 'source_fetch_failed' : null;
    const stale = localDate(new Date(row.recheckAfter)) < today;
    const warnings = [...new Set([...row.warnings, ...(reason ? [reason] : []), ...(stale ? ['stale_record'] : [])])];
    records.set(row.id, { ...row, warnings, availability: row.validTo && row.validTo < today ? 'expired' : reason || stale ? 'needs_verification' : row.availability,
      upcomingEvents: (row.events ?? []).filter(e => e.date >= today && e.status === 'Active') });
  }
  return [...records.values()].sort((a, b) => a.id.localeCompare(b.id));
}
