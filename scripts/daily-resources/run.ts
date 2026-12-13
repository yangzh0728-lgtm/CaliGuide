import { DAILY_REGIONS } from '../../src/lib/dailyResources';
import { mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createTransport } from './transport';
import { sources, probes } from './sources';
import { categories, finalize, hash, localDate, reconcile, type ResourceRecord, type SourceOutcome } from './model';

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log('bun --no-env-file scripts/daily-resources/run.ts [--source=SOURCE_ID ...] [--out=PATH] [--probes]\nSources: ' + sources.map(s => s.id).join(', '));
  process.exit(0);
}
for (const arg of args) if (!/^--(?:source=.+|out=.+|probes)$/.test(arg)) throw new Error(`Unknown argument: ${arg}`);
const requested = new Set(args.filter(a => a.startsWith('--source=')).map(a => a.slice(9)));
const selected = requested.size ? sources.filter(s => requested.has(s.id)) : sources;
if (requested.size && selected.length !== requested.size) throw new Error('Unknown source ID');
const output = resolve(args.find(a => a.startsWith('--out='))?.slice(6) ?? 'artifacts/daily-resources');
await mkdir(join(output, 'runs'), { recursive: true });
const lockPath = join(output, '.crawl.lock');
let lock;
try { lock = await open(lockPath, 'wx'); }
catch { throw new Error(`Crawler lock exists: ${lockPath}. Check for a running process before removing a stale lock.`); }
await lock.writeFile(JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
try {
  let previous: ResourceRecord[] = [];
  try {
    const state = JSON.parse(await readFile(join(output, 'latest.json'), 'utf8'));
    if (state.schemaVersion !== 1 || !Array.isArray(state.records)) throw new Error('Unsupported previous snapshot');
    previous = state.records;
  } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  const startedAt = new Date().toISOString();
  const runId = startedAt.replace(/[:.]/g, '-');
  const today = localDate(new Date(startedAt));
  const transport = createTransport({ hosts: [...new Set([...sources.map(s => s.dataUrl), ...probes.map(s => s.url)].map(url => new URL(url).hostname))] });
  const fresh: ResourceRecord[] = [];
  const outcomes: Array<SourceOutcome & { url: string; count: number; observedCount?: number; bodySha256?: string; error?: string }> = [];
  for (const source of selected) {
    try {
      console.log(`Fetching ${source.id}...`);
      const response = await transport.get(source.dataUrl);
      const rows = await source.parse(response.body, {get:url=>transport.get(url)});
      const oldCount = previous.filter(row =>
        row.sourceId === source.id && !row.warnings.includes('not_seen_in_latest_fetch') &&
        (!source.futureSessionsOnly || !row.event || row.event.date >= today)
      ).length;
      if (rows.length < source.minRecords || (oldCount > 0 && rows.length < oldCount * 0.5)) throw new Error(`Abnormal count ${rows.length}; expected at least ${Math.max(source.minRecords, Math.ceil(oldCount * 0.5))}. Previous state retained.`);
      const fetchedAt = new Date().toISOString();
      const normalized = rows.map(row => finalize(row, { fetchedAt, today }));
      if (new Set(normalized.map(row => row.id)).size !== normalized.length) throw new Error('Duplicate source IDs; previous state retained');
      fresh.push(...normalized);
      outcomes.push({ sourceId: source.id, url: response.url, status: 'ok', count: normalized.length, bodySha256: hash(response.body) });
      console.log(`  ${normalized.length} draft records`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown failure';
      outcomes.push({ sourceId: source.id, url: source.dataUrl, status: /robots|HTTP 403/.test(message) ? 'blocked' : 'failed', count: 0, error: message });
      console.log(`  ${message}`);
    }
  }
  const probeResults: Array<{ id: string; url: string; status: string; note: string; error?: string; bytes?: number }> = [];
  if (args.includes('--probes')) {
    for (const probe of probes) {
      try {
        console.log(`Probing ${probe.id}...`);
        const result = await transport.get(probe.url);
        probeResults.push({ ...probe, status: 'reachable_not_parsed', bytes: Buffer.byteLength(result.body) });
      } catch (error) {
        probeResults.push({ ...probe, status: 'not_usable', error: error instanceof Error ? error.message : 'Network failure' });
      }
    }
  }
  const records = reconcile(previous, fresh, outcomes, today);
  const coverage = DAILY_REGIONS.flatMap(region => categories.map(category => ({
    region, category, fetched: fresh.filter(r => r.regions.includes(region) && r.category === category).length,
    nonExpiredDrafts: fresh.filter(r => r.regions.includes(region) && r.category === category && r.availability === 'listed').length,
  })));
  const report = {
    schemaVersion: 1, runId, startedAt, finishedAt: new Date().toISOString(), referenceDate: today, timezone: 'America/Los_Angeles',
    mode: 'local_validation_only', publicationEnabled: false,
    sourceResults: outcomes, probeResults, coverage,
    summary: { fetched: fresh.length, retained: records.length - new Set(fresh.map(r => r.id)).size, total: records.length, expired: records.filter(r => r.availability === 'expired').length, unavailable: records.filter(r => r.availability === 'unavailable').length, needsVerification: records.filter(r => r.availability === 'needs_verification').length },
    requests: transport.requests, records,
  };
  const json = JSON.stringify(report, null, 2) + '\n';
  await writeFile(join(output, 'runs', `${runId}.json`), json, { flag: 'wx' });
  const temp = join(output, `.latest-${process.pid}.tmp`);
  await writeFile(temp, json);
  await rename(temp, join(output, 'latest.json'));
  console.log(JSON.stringify({ output: join(output, 'latest.json'), summary: report.summary, coverage }, null, 2));
  if (outcomes.some(outcome => outcome.status !== 'ok')) process.exitCode = 1;
} finally {
  await lock.close();
  await rm(lockPath);
}
