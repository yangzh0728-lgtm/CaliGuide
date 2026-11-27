import { expect, test } from 'bun:test';
import { robotsPolicy, createTransport } from './transport';

test('robots longest match, group precedence, wildcard and query rules', () => {
  const rules = 'User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\nDisallow: /*?private=*\nCrawl-delay: 2';
  expect(robotsPolicy(rules, 'https://example.org/wp-admin/admin-ajax.php?action=read').allowed).toBe(true);
  expect(robotsPolicy(rules, 'https://example.org/wp-admin/edit').allowed).toBe(false);
  expect(robotsPolicy(rules, 'https://example.org/a?private=yes').allowed).toBe(false);
  expect(robotsPolicy(rules, 'https://example.org/page').delayMs).toBe(2000);
  expect(robotsPolicy('User-agent: *\nDisallow: /\nUser-agent: CaliGuideSourceValidator\nAllow: /', 'https://example.org/page').allowed).toBe(true);
  expect(robotsPolicy('<html>bot challenge</html>', 'https://example.org/').allowed).toBe(false);
});

test('robots prohibition prevents data request', async () => {
  const calls: string[] = [];
  const transport = createTransport({ hosts: ['example.org'], delayMs: 0, sleep: async () => {}, fetcher: async url => {
    calls.push(String(url)); return new Response('User-agent: *\nDisallow: /');
  } });
  await expect(transport.get('https://example.org/data')).rejects.toThrow('robots');
  expect(calls).toEqual(['https://example.org/robots.txt']);
});

test('503 retry is bounded and 403 is never bypassed', async () => {
  let hits = 0;
  const transport = createTransport({ hosts: ['example.org'], delayMs: 0, sleep: async () => {}, fetcher: async url => {
    if (String(url).endsWith('/robots.txt')) return new Response('User-agent: *\nAllow: /');
    hits++; return new Response('', { status: hits === 1 ? 503 : 403 });
  } });
  await expect(transport.get('https://example.org/data')).rejects.toThrow('403');
  expect(hits).toBe(2);
});

test('redirects to unapproved hosts are rejected before fetching them', async () => {
  const calls: string[] = [];
  const transport = createTransport({ hosts: ['example.org'], delayMs: 0, sleep: async () => {}, fetcher: async url => {
    calls.push(String(url));
    return String(url).endsWith('/robots.txt') ? new Response('') : new Response('', { status: 302, headers: { location: 'http://127.0.0.1/private' } });
  } });
  await expect(transport.get('https://example.org/data')).rejects.toThrow('URL');
  expect(calls).toHaveLength(2);
});

test('same-origin redirects recheck robots', async () => {
  const calls: string[] = [];
  const transport = createTransport({ hosts: ['example.org'], delayMs: 0, sleep: async () => {}, fetcher: async url => {
    calls.push(String(url));
    return String(url).endsWith('/robots.txt') ? new Response('User-agent: *\nDisallow: /private') : new Response('', { status: 302, headers: { location: '/private' } });
  } });
  await expect(transport.get('https://example.org/data')).rejects.toThrow('robots');
  expect(calls).toHaveLength(2);
});
