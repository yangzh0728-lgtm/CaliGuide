import { mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createTransport } from './transport';
import { discoveryUrl, parseDealFeed, type DealCandidate } from './discovery';
import { hash } from './model';
const args = process.argv.slice(2);
if (args.some(a => !/^--out=.+$/.test(a)) || args.length > 1) throw new Error('Usage: bun --no-env-file scripts/daily-resources/discover.ts [--out=PATH]');
const output = resolve(args[0]?.slice(6) ?? 'artifacts/daily-resources');
await mkdir(join(output, 'discovery-runs'), { recursive: true });
const lockPath = join(output, '.discovery.lock');
const lock = await open(lockPath, 'wx');
const fetchedAt = new Date().toISOString();
const transport = createTransport({ hosts: ['www.dealnews.com'] });
try {
  const response = await transport.get(discoveryUrl);
  const fresh = parseDealFeed(response.body);
  type SeenCandidate = DealCandidate & { firstSeenAt: string; lastSeenAt: string };
  let previous: SeenCandidate[] = [];
  try {
    const prior = JSON.parse(await readFile(join(output, 'discovery.json'), 'utf8'));
    if (prior.schemaVersion !== 1 || !Array.isArray(prior.candidates)) throw new Error('Unsupported previous discovery snapshot');
    previous = prior.candidates;
  } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  // Keep sightings for 30 days; feed disappearance does not imply expiration.
  const candidates = new Map(previous.filter(r => Date.parse(r.lastSeenAt) >= Date.parse(fetchedAt) - 30 * 86400000).map(r => [r.id, r]));
  for (const row of fresh) candidates.set(row.id, { ...row, firstSeenAt: candidates.get(row.id)?.firstSeenAt ?? fetchedAt, lastSeenAt: fetchedAt });
  const report = { schemaVersion: 1, fetchedAt, sourceUrl: response.url, bodySha256: hash(response.body), mode: 'discovery_only', publicationEnabled: false, freshCount: fresh.length, total: candidates.size, requests: transport.requests, candidates: [...candidates.values()] };
  const body = JSON.stringify(report, null, 2) + '\n';
  await writeFile(join(output, 'discovery-runs', fetchedAt.replace(/[:.]/g, '-') + '.json'), body, { flag: 'wx' });
  const temp = join(output, `.discovery-${process.pid}.tmp`);
  await writeFile(temp, body);
  await rename(temp, join(output, 'discovery.json'));
  console.log(JSON.stringify({ output: join(output, 'discovery.json'), freshCount: fresh.length, total: candidates.size }));
} catch (error) {
  // A failed run never overwrites the last successful candidate snapshot.
  await writeFile(join(output, 'discovery-runs', fetchedAt.replace(/[:.]/g, '-') + '-failed.json'), JSON.stringify({ fetchedAt, error: error instanceof Error ? error.message : String(error), requests: transport.requests }, null, 2));
  throw error;
} finally { await lock.close(); await rm(lockPath); }
