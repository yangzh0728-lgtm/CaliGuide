import { expect, test } from 'bun:test';
import { parseDealFeed } from './discovery';
const item = (title: string, link = 'https://www.dealnews.com/test/123.html?iref=rss', extra = '') => `<item><title><![CDATA[${title}]]></title><link>${link}</link><pubDate>Tue, 10 Nov 2026 21:43:17 -0500</pubDate><dealnews:retailer>Example</dealnews:retailer>${extra}</item>`;
const rss = (items: string) => `<rss xmlns:dealnews="https://www.dealnews.com/ns/rss/1.0.htm"><channel>${items}</channel></rss>`;
test('feed deduplicates canonical links and never upgrades secondary leads into verified offers', () => {
  const rows = parseDealFeed(rss(item('$20 off $25') + item('$20 off $25')));
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ sourceUrl: 'https://www.dealnews.com/test/123.html', reviewStatus: 'unverified', publicationStatus: 'draft', regionalApplicability: 'unconfirmed', officialExpiresAt: null });
});
test('free shipping is not a free product, and purchase or rebate conditions remain distinct', () => {
  const rows = parseDealFeed(rss(item('Sheets $35 + free shipping') + item('Free gift with purchase', 'https://www.dealnews.com/2.html') + item('Free after rebate', 'https://www.dealnews.com/3.html')));
  expect(rows[0].signals).toEqual(['free_shipping']);
  expect(rows[1].signals).toContain('purchase_required');
  expect(rows[2].signals).toContain('rebate_required');
  expect(rows.every(r => !r.signals.includes('unconditional_free'))).toBe(true);
});
test('feed provider expiry remains separate from official terms', () => {
  const [row] = parseDealFeed(rss(item('Membership discount', undefined, '<dealnews:expires>2027-02-08T21:43:17-05:00</dealnews:expires>')));
  expect(row.providerExpiresAt).toBe('2027-02-09T02:43:17.000Z');
  expect(row.officialExpiresAt).toBeNull();
});
test('unsafe URLs, unsupported XML and empty feeds fail closed', () => {
  expect(() => parseDealFeed(rss(item('Fake', 'https://attacker.test/')))).toThrow();
  expect(() => parseDealFeed(rss(item('Fake', 'javascript:alert(1)')))).toThrow();
  expect(() => parseDealFeed('<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///etc/passwd">]>' + rss(item('test')))).toThrow();
  expect(() => parseDealFeed('<html>Access denied</html>')).toThrow();
  expect(() => parseDealFeed(rss(''))).toThrow();
});
