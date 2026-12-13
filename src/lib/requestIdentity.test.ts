import { expect, test } from 'bun:test';
import { createAuthenticatedHandler } from './requestIdentity';

function response() {
  return { code: 200, value: null as unknown, status(code: number) { this.code = code; return this; }, json(value: unknown) { this.value = value; return this; } };
}

test('anonymous and forged-token requests never reach private chat or memory', async () => {
  let calls = 0;
  const client = { auth: { getUser: async () => ({ data: { user: null }, error: { message: 'invalid' } }) } };
  const handler = createAuthenticatedHandler(client, async () => { calls++; });
  for (const authorization of [undefined, 'Bearer forged', 'Basic token']) {
    const res = response();
    await handler({ headers: { authorization }, body: { userId: 'victim' } } as any, res as any, () => {});
    expect(res.code).toBe(401);
  }
  expect(calls).toBe(0);
});

test('a supplied victim id cannot replace the verified identity', async () => {
  const seen: string[] = [];
  const client = { auth: { getUser: async (token: string) => ({ data: { user: { id: token } }, error: null }) } };
  const handler = createAuthenticatedHandler(client, async (_req, _res, user) => { seen.push(user.id); });
  for (const token of ['alice', 'bob']) {
    await handler({ headers: { authorization: `Bearer ${token}` }, body: { userId: 'victim' } } as any, response() as any, () => {});
  }
  expect(seen).toEqual(['alice', 'bob']);
});

test('authentication outages fail closed without exposing service details', async () => {
  const handler = createAuthenticatedHandler({ auth: { getUser: async () => { throw Error('secret'); } } }, async () => { throw Error('should not run'); });
  const res = response();
  await handler({ headers: { authorization: 'Bearer token' } } as any, res as any, () => {});
  expect(res.code).toBe(503);
  expect(JSON.stringify(res.value)).not.toContain('secret');
});

test('disconnecting during identity verification cannot start private work afterward', async () => {
  let complete!: (value: any) => void;
  const pending = new Promise<any>(resolve => { complete = resolve; });
  let calls = 0;
  const handler = createAuthenticatedHandler({ auth: { getUser: () => pending } }, async () => { calls++; });
  const res = { ...response(), destroyed: false };
  const work = handler({ headers: { authorization: 'Bearer valid' } } as any, res as any, () => {});
  res.destroyed = true;
  complete({ data: { user: { id: 'alice' } }, error: null });
  await work;
  expect(calls).toBe(0);
});
