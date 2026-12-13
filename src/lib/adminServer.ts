import type { RequestHandler, Response } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ADMIN_IMAGE_LIMIT, ADMIN_PAGE_SIZE, REPORT_STATUSES, type AdminResult, type AdminReport } from "./admin";
import { createAuthenticatedHandler } from "./requestIdentity";
import { FORUM_LIMITS } from "./forumWriteServer";
import { FORUM_TOPICS } from "./forumContent";
import { buildForumPostInsert } from "./forumSupabase";
import { findSensitiveNumbers } from "./sensitiveContent";
import { isSupabaseUuid } from "./uuid";
import { buildPublicR2Url } from "./r2Upload";

const reports = {
  feedback: { table: "site_feedback", columns: "id,reason:kind,details:message,page,language,status,created_at" },
  guides: { table: "content_reports", columns: "id,article_id,section_index,language,reason,details,status,created_at" },
  forum: { table: "forum_reports", columns: "id,target_type,target_id,reason,details,status,created_at" },
} as const;

async function listAccounts(client: SupabaseClient, page: number): Promise<AdminResult> {
  const { data, error } = await client.auth.admin.listUsers({ page, perPage: ADMIN_PAGE_SIZE });
  if (error) throw error;
  const names = new Map<string, string>();
  if (data.users.length) {
    const profiles = await client.from("profiles").select("id,name").in("id", data.users.map(user => user.id));
    if (profiles.error) throw profiles.error;
    for (const profile of profiles.data) names.set(profile.id, profile.name);
  }
  // Never serialize the full Auth user (identities, metadata, phone, etc.).
  const rows = data.users.map(user => ({
    id: user.id,
    name: names.get(user.id) || (typeof user.user_metadata?.name === "string" ? user.user_metadata.name : ""),
    email: user.email ?? "",
    verified: Boolean(user.email_confirmed_at),
    createdAt: user.created_at,
    lastSignIn: user.last_sign_in_at ?? null,
  }));
  // Some Auth versions omit pagination headers on a single page.
  return { section: "users", rows, total: ("total" in data && data.total) || (page - 1) * ADMIN_PAGE_SIZE + rows.length };
}

async function publishPost(client: SupabaseClient, userId: string, input: Record<string, unknown>, res: Response, imageBase?: string) {
  const { id, category, imageUrls = [] } = input;
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const body = typeof input.body === "string" ? input.body.trim() : "";
  if (typeof id !== "string" || !isSupabaseUuid(id) || !title || title.length > FORUM_LIMITS.title ||
    !body || body.length > FORUM_LIMITS.post || findSensitiveNumbers(title + " " + body).length ||
    typeof category !== "string" || !FORUM_TOPICS.some(topic => topic.id !== "All Topics" && topic.id === category) ||
    !Array.isArray(imageUrls) || imageUrls.length > ADMIN_IMAGE_LIMIT) {
    return res.status(400).json({ error: "Invalid post" });
  }
  const prefix = imageBase && buildPublicR2Url(imageBase, `assets/users/${userId}/forum/${id}/`);
  if (imageUrls.some(url => !prefix || typeof url !== "string" || !url.startsWith(prefix) ||
      !/^[a-f0-9-]{36}\.(jpg|png|webp|gif)$/i.test(url.slice(prefix.length)))) {
    return res.status(400).json({ error: "Invalid post attachment" });
  }
  // Official authorship and tags are assigned here, never by the browser.
  const row = buildForumPostInsert({ id, userId, author: "CaliGuide", avatar: "CG", title, body, category, imageUrls });
  const { data, error } = await client.from("forum_posts")
    .insert({ ...row, body: [body], tags: [category, "CaliGuide"] })
    .select("id,user_id,author_name,author_avatar,category,title,excerpt,body,tags,image_urls,view_count,created_at").single();
  if (error?.code === "23505") return res.status(409).json({ error: "Post already exists" });
  if (error) throw error;
  return res.status(201).json({ post: data });
}

async function updateStatus(client: SupabaseClient, section: keyof typeof reports, userId: string,
  input: Record<string, unknown>, res: Response) {
  const { id, status, previous } = input;
  if (typeof id !== "string" || !isSupabaseUuid(id) || status === previous ||
    !REPORT_STATUSES.some(s => s === status) || !REPORT_STATUSES.some(s => s === previous)) {
    return res.status(400).json({ error: "Invalid status change" });
  }
  const now = new Date().toISOString();
  const changes = {
    status,
    ...(section !== "feedback" && { updated_at: now, reviewed_at: status === "open" ? null : now }),
    ...(section === "forum" && { reviewed_by: status === "open" ? null : userId }),
  };
  const { data, error } = await client.from(reports[section].table).update(changes)
    .eq("id", id).eq("status", previous).select("id,status").maybeSingle();
  if (error && error.code !== "23505") throw error;
  if (!data) return res.status(409).json({ error: "Status conflict" });
  return res.json(data);
}

export function createAdminHandler(client: SupabaseClient | null, imageBase?: string): RequestHandler {
  const handle = createAuthenticatedHandler(client, async (req, res, user) => {
    // getUser(token) checks the current Auth record on every request, including after revocation.
    if (!client || user.app_metadata?.caliguide_admin !== true || !user.email_confirmed_at || user.is_anonymous) {
      return res.status(403).json({ error: "Admin access required" });
    }
    const section = req.params.section;
    if (req.method === "POST") {
      if (section === "posts") return publishPost(client, user.id, req.body ?? {}, res, imageBase);
      if (section === "feedback" || section === "guides" || section === "forum") {
        return updateStatus(client, section, user.id, req.body ?? {}, res);
      }
      return res.status(404).json({ error: "Unknown action" });
    }
    const { page = "1", status, kind } = req.query;
    if (typeof page !== "string" || !/^[1-9]\d{0,5}$/.test(page)
      || (status !== undefined && (section === "users" || !REPORT_STATUSES.some(value => value === status)))
      || (kind !== undefined && (section !== "feedback" || (kind !== "bug" && kind !== "suggestion")))) {
      return res.status(400).json({ error: "Invalid filter" });
    }
    if (section === "users") return res.json(await listAccounts(client, Number(page)));
    if (section !== "feedback" && section !== "guides" && section !== "forum") {
      return res.status(404).json({ error: "Unknown section" });
    }
    const { table, columns } = reports[section];
    const start = (Number(page) - 1) * ADMIN_PAGE_SIZE;
    let query = client.from(table).select(columns, { count: "exact" });
    if (status) query = query.eq("status", status);
    if (kind) query = query.eq("kind", kind);
    const { data, count, error } = await query.order("created_at", { ascending: false })
      .order("id").range(start, start + ADMIN_PAGE_SIZE - 1).returns<AdminReport[]>();
    if (error) throw error;
    return res.json({ section, total: count ?? data.length, rows: data } satisfies AdminResult);
  });
  return (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    return handle(req, res, next);
  };
}
