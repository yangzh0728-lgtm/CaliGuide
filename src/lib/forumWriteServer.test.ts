import { expect, test } from 'bun:test';
import { createForumWriteHandler } from './forumWriteServer';

function fixture(profile = { name: 'Alice', avatar_url: 'https://example.com/alice.png' }) {
  const inserts: any[] = [];
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: 'alice' } }, error: null }) },
    from: (table: string) => table === 'profiles' ? {
      select: () => ({ eq: (_key: string, id: string) => ({ maybeSingle: async () => { expect(id).toBe('alice'); return { data: profile, error: null }; } }) }),
    } : { insert: (row: any) => { inserts.push(row); return { select: () => ({ single: async () => ({ data: row, error: null }) }), then: (fn: any) => Promise.resolve({ error: null }).then(fn) }; } },
  };
  const res = { code: 200, value: null as any, status(code: number) { this.code = code; return this; }, json(value: any) { this.value = value; return this; } };
  const send = async (kind: 'post' | 'comment', body: any) => {
    await createForumWriteHandler(client as any, kind)({ headers: { authorization: 'Bearer valid' }, body } as any, res as any, () => {});
    return res;
  };
  return { inserts, send };
}
const input = { title: 'Question', body: 'How do I start?', category: 'Housing', postId: '11111111-1111-4111-8111-111111111111', author: 'CaliGuide Admin', avatar: 'forged' };

test('posts and comments use the server profile and discard client author claims', async () => {
  for (const kind of ['post', 'comment'] as const) {
    const { inserts, send } = fixture();
    expect((await send(kind, input)).code).toBe(200);
    expect(inserts[0]).toMatchObject({ user_id: 'alice', author_name: 'Alice', author_avatar: 'https://example.com/alice.png' });
    expect(JSON.stringify(inserts)).not.toContain('forged');
  }
});
test('reserved profile names do not appear as official staff', async () => {
  const { inserts, send } = fixture({ name: 'ＣａｌｉＧｕｉｄｅ 管理员', avatar_url: '' });
  await send('post', input);
  expect(inserts[0].author_name).toBe('Community member');
});
test('oversized posts, comments and unsupported categories are rejected before insert', async () => {
  for (const [kind, patch] of [['post', { title: 'x'.repeat(201) }], ['post', { body: 'x'.repeat(10001) }], ['comment', { body: 'x'.repeat(5001) }], ['post', { category: 'Staff notice' }], ['post', { category: 'Announcements' }]] as const) {
    const { inserts, send } = fixture();
    expect((await send(kind, { ...input, ...patch })).code).toBe(400);
    expect(inserts).toHaveLength(0);
  }
});
