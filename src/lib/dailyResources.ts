import {gameTitle, proSportsCopy} from '../i18n/proSports';
import { eventSearchText, getEventTopics, type EventTopic } from './eventTopics';
export const DAILY_CATEGORIES = ['events', 'food', 'coupons', 'garden', 'free-goods', 'borrowing', 'culture', 'services'] as const;
export const EVENT_AUDIENCES = ['all-ages','children','teens','adults','seniors','unspecified'] as const;
export type EventAudience = typeof EVENT_AUDIENCES[number];
export const SPORTS_LEAGUES = ['NBA','NHL','NFL','PWHL','AHL'] as const;
export type SportsLeague = typeof SPORTS_LEAGUES[number];
export function isSportsLeague(value:unknown):value is SportsLeague {
  return SPORTS_LEAGUES.some(league=>league===value);
}
export interface DailyEvent {
  league?:SportsLeague;
  startsAt: string | null; endsAt: string | null; date: string; endDate?: string; timeLabel: string;
  audiences: EventAudience[]; ageLabel: string; venue: string;
  priceKind: 'free'|'paid'|'mixed'|'unknown'; priceLabel: string;
  booking: 'required'|'recommended'|'not_required'|'unknown';
  status: 'scheduled'|'sold_out'|'cancelled'|'registration_closed';
}
export type DailyCategory = typeof DAILY_CATEGORIES[number];
export const DAILY_REGIONS = ['los-angeles', 'bay-area', 'san-diego'] as const;
export type DailyRegion = typeof DAILY_REGIONS[number];
export function isDailyRegion(value: unknown): value is DailyRegion {
  return typeof value === 'string' && (DAILY_REGIONS as readonly string[]).includes(value);
}
export interface DailyResource {
  id: string; sourceId: string; title: string; category: DailyCategory; regions: DailyRegion[];
  sourceUrl: string; redeemUrl: string | null; address: string | null;
  eligibility: string[]; conditions: string[]; schedule: string[];
  deadline: { date: string | null; at: string | null; basis: 'official' | 'estimated' | 'not_stated' };
  startsOn: string | null; checkedAt: string; hideAfter: string;
  confirmationRequired: boolean; origin: 'crawler' | 'source_review';
  event?: DailyEvent;
}
export interface DailySnapshot { schemaVersion: 1; generatedAt: string; lastCrawledAt?: string; records: DailyResource[] }
const localDateFormatter=new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year:'numeric', month:'2-digit', day:'2-digit' });
export const dailyLocalDate = (date: Date) => localDateFormatter.format(date);
export function isDailyVisible(row: DailyResource, now = new Date()): boolean {
  if(row.event?.league && row.event.startsAt && Date.parse(row.event.startsAt)<=now.getTime())return false;
  if(row.event && (row.event.status!=='scheduled' || (row.event.endsAt ? Date.parse(row.event.endsAt)<=now.getTime() : (row.event.endDate??row.event.date)<dailyLocalDate(now))))return false;
  if (Date.parse(row.hideAfter) <= now.getTime()) return false;
  if (row.deadline.at && Date.parse(row.deadline.at) <= now.getTime()) return false;
  return !row.deadline.date || row.deadline.date >= dailyLocalDate(now);
}
function matchGame(row:DailyResource, query:string) {
  const league=row.event?.league;
  if (!league) return false;
  return (['zh-CN','zh-TW','es','en'] as const).some(language=>
    [gameTitle(row.title,language),proSportsCopy[language][league]].join(' ').toLocaleLowerCase().includes(query));
}
export function filterDailyResources(rows: DailyResource[], filters: {region: DailyRegion | 'all'; category: DailyCategory | 'all'; query: string; audience?:EventAudience|'all'; freeOnly?:boolean; eventTopic?:EventTopic|'all'; league?:SportsLeague|'all'}, now = new Date()) {
  const query = filters.query.trim().toLocaleLowerCase();
  const eventQuery = eventSearchText(query);
  const today=dailyLocalDate(now);
  return rows.filter(row => isDailyVisible(row, now)
    && (filters.region === 'all' || row.regions.includes(filters.region))
    && (filters.category === 'all' || row.category === filters.category)
    && (filters.category!=='events' || ((!filters.audience || filters.audience==='all' || row.event?.audiences.includes(filters.audience) || (filters.audience!=='unspecified' && filters.audience!=='all-ages' && row.event?.audiences.includes('all-ages'))) && (!filters.freeOnly || row.event?.priceKind==='free')))
    && (filters.category !== 'events' || !filters.eventTopic || filters.eventTopic === 'all' || getEventTopics(row.title).includes(filters.eventTopic))
    && (filters.category!=='events' || filters.eventTopic!=='sports' || !filters.league || filters.league==='all' || row.event?.league===filters.league)
    && (!query || matchGame(row,query) || (row.event && eventSearchText(row.title.toLocaleLowerCase()).includes(eventQuery)) || [row.title,row.address,...row.conditions,...row.eligibility].join(' ').toLocaleLowerCase().includes(query)))
    .sort((a,b)=> (filters.category==='events' && a.event && b.event ? (a.event.startsAt??a.event.date).localeCompare(b.event.startsAt??b.event.date) : 0)
      || Number(Boolean(a.startsOn && a.startsOn > today))-Number(Boolean(b.startsOn && b.startsOn > today))
      || Number(b.category === 'coupons')-Number(a.category === 'coupons')
      || (a.deadline.date ?? '9999').localeCompare(b.deadline.date ?? '9999') || a.title.localeCompare(b.title));
}
export function safeDailyUrl(value: unknown): value is string {
  if(typeof value !== 'string') return false;
  try { const u=new URL(value); return u.protocol==='https:' && !u.username && !u.password && !u.port; } catch { return false; }
}
const dateOnly=(v:unknown)=>typeof v==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v;
const timestamp=(v:unknown)=>typeof v==='string' && /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(v) && Number.isFinite(Date.parse(v));
const textList=(v:unknown)=>Array.isArray(v) && v.every(x=>typeof x==='string');
export function validDailyEvent(e:DailyEvent|undefined):e is DailyEvent {
  return Boolean(e && (e.league===undefined || (isSportsLeague(e.league) && timestamp(e.startsAt))) && dateOnly(e.date) && (e.endDate===undefined||(dateOnly(e.endDate)&&e.endDate>=e.date)) && (e.startsAt===null||timestamp(e.startsAt)) && (e.endsAt===null||timestamp(e.endsAt))
    && (!e.startsAt||!e.endsAt||Date.parse(e.endsAt)>Date.parse(e.startsAt))
    && Array.isArray(e.audiences)&&e.audiences.length&&e.audiences.every(a=>EVENT_AUDIENCES.includes(a))
    && [e.timeLabel,e.ageLabel,e.venue,e.priceLabel].every(v=>typeof v==='string')
    && ['free','paid','mixed','unknown'].includes(e.priceKind)&&['required','recommended','not_required','unknown'].includes(e.booking)
    && ['scheduled','sold_out','cancelled','registration_closed'].includes(e.status));
}
export function parseDailySnapshot(value: unknown): DailySnapshot {
  const s=value as DailySnapshot;
  if(!s || s.schemaVersion!==1 || !timestamp(s.generatedAt) || (s.lastCrawledAt !== undefined && !timestamp(s.lastCrawledAt)) || !Array.isArray(s.records) || s.records.length>10000) throw new Error('Invalid daily snapshot');
  const ids=new Set<string>();
  for(const r of s.records){
    if(!r || !r.id || ids.has(r.id) || typeof r.title!=='string' || !r.title || typeof r.sourceId!=='string'
      || !DAILY_CATEGORIES.includes(r.category) || !Array.isArray(r.regions) || !r.regions.length || !r.regions.every(isDailyRegion)
      || !safeDailyUrl(r.sourceUrl) || (r.redeemUrl!==null && !safeDailyUrl(r.redeemUrl)) || (r.address!==null && typeof r.address!=='string')
      || !textList(r.eligibility) || !textList(r.conditions) || !textList(r.schedule) || !timestamp(r.checkedAt) || !timestamp(r.hideAfter)
      || !r.deadline || !['official','estimated','not_stated'].includes(r.deadline.basis)
      || (r.deadline.date!==null && !dateOnly(r.deadline.date)) || (r.deadline.at!==null && !timestamp(r.deadline.at))
      || (r.startsOn!==null && !dateOnly(r.startsOn)) || typeof r.confirmationRequired!=='boolean' || !['crawler','source_review'].includes(r.origin)
      || ((r.category==='events'||r.event!==undefined)&&!validDailyEvent(r.event))) throw new Error('Invalid daily record');
    ids.add(r.id);
  }
  return s;
}
