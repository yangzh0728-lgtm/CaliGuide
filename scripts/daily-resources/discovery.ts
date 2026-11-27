import { decode, plainText } from './html';
import { hash } from './model';
export const discoveryUrl = 'https://www.dealnews.com/?rss=1&sort=time';
export interface DealCandidate {
  id: string;
  title: string;
  sourceUrl: string;
  sourceId: 'dealnews-recent';
  retailer: string | null;
  providerCategory: string | null;
  publishedAt: string | null;
  providerExpiresAt: string | null;
  officialExpiresAt: null;
  regionalApplicability: 'unconfirmed';
  signals: string[];
  reviewStatus: 'unverified';
  publicationStatus: 'draft';
}
// This bounded adapter reads the publisher's RSS item format, not arbitrary XML.
// No XML entities, external resources, scripts, images or merchant redirects execute.
export function parseDealFeed(xml: string): DealCandidate[] {
  if (xml.length > 5_000_000 || /<!DOCTYPE|<!ENTITY/i.test(xml) || !/<rss\b/i.test(xml) || !/<\/rss>\s*$/i.test(xml)) throw new Error('Unsupported RSS document');
  const items = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)];
  if (!items.length || items.length > 500) throw new Error('Unexpected RSS item count');
  const records = new Map<string, DealCandidate>();
  for (const item of items) {
    const field = (name: string) => {
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const found = item[1].match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i'))?.[1];
      return found ? decode(found.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')).trim() : null;
    };
    const title = plainText(field('title') ?? '');
    const link = field('link');
    if (!title || !link) throw new Error('RSS item missing title or link');
    const url = new URL(link);
    if (url.protocol !== 'https:' || url.hostname !== 'www.dealnews.com' || url.username || url.password || url.port) throw new Error('Unexpected discovery link host');
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) if (/^utm_|^iref$/i.test(key)) url.searchParams.delete(key);
    const sourceUrl = url.href;
    const parseDate = (value: string | null) => value && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
    // Signals are hints for review. Even "free" alone cannot establish free goods.
    const signals = [
      [/free shipping|ships? free/i, 'free_shipping'], [/with purchase|buy.+get|\bbogo\b/i, 'purchase_required'],
      [/rebate/i, 'rebate_required'], [/prime|member|membership/i, 'membership'],
      [/targeted|select accounts|ymmv/i, 'targeted'], [/\boff\b|coupon|promo code/i, 'discount'],
      [/\bfree\b/i, 'mentions_free'],
    ] as const;
    const matched = signals.filter(([pattern]) => pattern.test(title)).map(([, name]) => name);
    if (matched.includes('free_shipping') && !/\bfree\b/i.test(title.replace(/free shipping|ships? free/gi, ''))) matched.splice(matched.indexOf('mentions_free'), 1);
    const row: DealCandidate = { id: `dealnews:${hash(sourceUrl).slice(0, 20)}`, title, sourceUrl, sourceId: 'dealnews-recent', retailer: field('dealnews:retailer'), providerCategory: field('dealnews:category'), publishedAt: parseDate(field('pubDate')), providerExpiresAt: parseDate(field('dealnews:expires')), officialExpiresAt: null, regionalApplicability: 'unconfirmed', signals: matched, reviewStatus: 'unverified', publicationStatus: 'draft' };
    records.set(row.id, row);
  }
  return [...records.values()];
}
