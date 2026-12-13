import type { SupabaseClient } from '@supabase/supabase-js';
import { createAuthenticatedHandler } from './requestIdentity';
import { buildForumPostInsert, buildForumCommentInsert } from './forumSupabase';
import { FORUM_TOPICS } from './forumContent';
import { isSupabaseUuid } from './uuid';

export const FORUM_LIMITS = { title: 200, post: 10000, comment: 5000 } as const;

export function createForumWriteHandler(client: SupabaseClient | null, kind: 'post' | 'comment') {
  return createAuthenticatedHandler(client, async (req, res, user) => {
    if (!client) return;
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const category = req.body?.category;
    const imageUrls = req.body?.imageUrls ?? [];
    if (!body || body.length > FORUM_LIMITS[kind] ||
        (kind === 'post' && (!title || title.length > FORUM_LIMITS.title || !FORUM_TOPICS.some(topic => !topic.adminOnly && topic.id !== 'All Topics' && topic.id === category))) ||
        (kind === 'comment' && !isSupabaseUuid(req.body?.postId)) ||
        (kind === 'post' && req.body?.id !== undefined && !isSupabaseUuid(req.body.id)) ||
        !Array.isArray(imageUrls) || imageUrls.length > 6 || imageUrls.some(url => typeof url !== 'string' || url.length > 12000000)) {
      res.status(400).json({ error: 'Invalid forum content or length' }); return;
    }
    const { data: profile, error: profileError } = await client.from('profiles').select('name,avatar_url').eq('id', user.id).maybeSingle();
    if (profileError) { res.status(503).json({ error: 'Unable to load profile' }); return; }
    const candidate = typeof profile?.name === 'string' ? profile.name.trim().slice(0, 80) : '';
    const reserved = /caliguide|calibot|admin|moderator|官方|管理員|管理员|版主/i.test(candidate.normalize('NFKC').replace(/[\p{Cf}\s._-]/gu, ''));
    const author = candidate && !reserved ? candidate : 'Community member';
    // Reserved names cannot reuse an official-looking profile image either.
    const avatar = !reserved && typeof profile?.avatar_url === 'string' && /^https:\/\//i.test(profile.avatar_url) ? profile.avatar_url : author.slice(0, 2).toUpperCase();
    const identity = { userId: user.id, author, avatar, body };
    if (kind === 'post') {
      const { data, error } = await client.from('forum_posts').insert(buildForumPostInsert({ ...identity, id: req.body?.id, title, category, imageUrls })).select('*').single();
      if (error) { res.status(503).json({ error: 'Unable to publish post' }); return; }
      res.json({ post: data });
    } else {
      const { error } = await client.from('forum_comments').insert(buildForumCommentInsert({ ...identity, postId: req.body.postId }));
      if (error) { res.status(503).json({ error: 'Unable to publish comment' }); return; }
      res.json({ ok: true });
    }
  });
}
