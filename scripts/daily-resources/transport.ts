export const USER_AGENT = 'CaliGuideSourceValidator/0.1';
interface Rule { pattern: string; allow: boolean }
export function robotsPolicy(body: string, url: string): { allowed: boolean; delayMs: number; reason: string } {
  if (/<(?:!doctype|html|body)\b/i.test(body)) return { allowed: false, delayMs: 1000, reason: 'robots response is HTML, requires review' };
  const groups: Array<{ agents: string[]; rules: Rule[]; delay: number }> = [];
  let group: (typeof groups)[number] | null = null;
  let hasDirectives = false;
  for (const line of body.split(/\r?\n/)) {
    const cleaned = line.split('#')[0].trim();
    const colon = cleaned.indexOf(':');
    if (colon < 0) continue;
    const key = cleaned.slice(0, colon).toLowerCase();
    const value = cleaned.slice(colon + 1).trim();
    if (key === 'user-agent') {
      if (!group || hasDirectives) { group = { agents: [], rules: [], delay: 0 }; groups.push(group); hasDirectives = false; }
      group.agents.push(value.toLowerCase());
    } else if (group && ['allow', 'disallow', 'crawl-delay'].includes(key)) {
      hasDirectives = true;
      if (key === 'crawl-delay') { const seconds = Number(value); if (Number.isFinite(seconds) && seconds > 0) group.delay = seconds * 1000; }
      else if (value) group.rules.push({ pattern: value, allow: key === 'allow' });
    }
  }
  const agent = USER_AGENT.toLowerCase().split('/')[0];
  const specificity = (agents: string[]) => Math.max(-1, ...agents.map(a => a === '*' ? 0 : agent.includes(a) ? a.length : -1));
  const best = Math.max(-1, ...groups.map(g => specificity(g.agents)));
  const selected = best < 0 ? [] : groups.filter(g => specificity(g.agents) === best);
  const parsed = new URL(url);
  const path = parsed.pathname + parsed.search;
  const matches = selected.flatMap(g => g.rules).filter(rule => {
    const end = rule.pattern.endsWith('$');
    const raw = end ? rule.pattern.slice(0, -1) : rule.pattern;
    const regex = raw.split('*').map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*');
    return new RegExp(`^${regex}${end ? '$' : ''}`).test(path);
  }).sort((a, b) => b.pattern.replace(/[*$]/g, '').length - a.pattern.replace(/[*$]/g, '').length || Number(b.allow) - Number(a.allow));
  return { allowed: matches[0]?.allow ?? true, delayMs: Math.max(0, ...selected.map(g => g.delay)), reason: matches[0] ? `${matches[0].allow ? 'Allow' : 'Disallow'}: ${matches[0].pattern}` : 'No matching prohibition' };
}

export interface RequestLog { url: string; status: number | null; bytes: number; error?: string }
export function createTransport(options: {
  hosts: string[];
  delayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
}) {
  const fetcher = options.fetcher ?? fetch;
  const sleep = options.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
  const requests: RequestLog[] = [];
  const robots = new Map<string, string>();
  const lastRequest = new Map<string, number>();
  const allowedHosts = new Set(options.hosts);
  function validate(url: string) {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port || !allowedHosts.has(parsed.hostname)) throw new Error('URL outside approved HTTPS source hosts');
    return parsed;
  }
  async function request(url: string, delayMs: number) {
    const parsed = validate(url);
    for (let attempt = 0; attempt < 2; attempt++) {
      const wait = Math.max(options.delayMs ?? 1000, delayMs) - (Date.now() - (lastRequest.get(parsed.host) ?? 0));
      if (wait > 0) await sleep(wait);
      lastRequest.set(parsed.host, Date.now());
      try {
        const response = await fetcher(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/json,text/plain;q=0.9' }, redirect: 'manual', signal: AbortSignal.timeout(25000) });
        const chunks: Uint8Array[] = [];
        let bytes = 0;
        if (response.body) {
          const reader = response.body.getReader();
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              bytes += value.byteLength;
              if (bytes > 5_000_000) { await reader.cancel(); throw new Error('Source body exceeds 5 MB limit'); }
              chunks.push(value);
            }
          } finally { reader.releaseLock(); }
        }
        const body = Buffer.concat(chunks).toString('utf8');
        requests.push({ url, status: response.status, bytes });
        if ([429, 502, 503, 504].includes(response.status) && attempt === 0) {
          const retry = response.headers.get('retry-after');
          const retryMs = retry ? /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now() : 2000;
          if (Number.isFinite(retryMs) && retryMs > 30000) throw new Error(`HTTP ${response.status}; Retry-After exceeds this run's wait budget`);
          await sleep(Math.max(2000, Number.isFinite(retryMs) ? retryMs : 2000));
          continue;
        }
        return { status: response.status, body, headers: response.headers, url };
      } catch (error) {
        requests.push({ url, status: null, bytes: 0, error: error instanceof Error ? error.message : 'Network failure' });
        // Network errors do not bypass policy and cannot cause an unbounded retry loop.
        throw error;
      }
    }
    throw new Error('Retry budget exhausted');
  }
  async function get(url: string, redirectCount = 0): Promise<Awaited<ReturnType<typeof request>>> {
    if (redirectCount > 3) throw new Error('Too many source redirects');
    const parsed = validate(url);
    if (!robots.has(parsed.origin)) {
      let robotsUrl = `${parsed.origin}/robots.txt`;
      let response = await request(robotsUrl, 0);
      for (let i = 0; [301, 302, 303, 307, 308].includes(response.status) && i < 3; i++) {
        const location = response.headers.get('location');
        if (!location) throw new Error('robots redirect missing location');
        robotsUrl = new URL(location, robotsUrl).href;
        if (validate(robotsUrl).origin !== parsed.origin) throw new Error('robots cross-origin redirect requires review');
        response = await request(robotsUrl, 1000);
      }
      if (response.status === 404 || response.status === 410) robots.set(parsed.origin, '');
      else if (response.status === 200) robots.set(parsed.origin, response.body);
      else throw new Error(`robots unavailable: HTTP ${response.status}`);
    }
    const policy = robotsPolicy(robots.get(parsed.origin)!, url);
    if (!policy.allowed) throw new Error(`robots blocked: ${policy.reason}`);
    const response = await request(url, policy.delayMs);
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location) throw new Error('Source redirect missing location');
      return get(new URL(location, url).href, redirectCount + 1);
    }
    if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
    return response;
  }
  return { get, requests };
}
