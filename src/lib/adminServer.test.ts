import { expect, test } from "bun:test";
import { createClient } from "@supabase/supabase-js";
import { createAdminHandler } from "./adminServer";
import { ADMIN_PAGE_SIZE } from "./admin";
import { getAppRouteFromPath, getParentAppRoute, shouldRequireAuthentication } from "./appRoutes";
import { getPageMetadataFromPath, getPublicSitemapPaths } from "./pageMetadata";

const admin = { id: "admin", app_metadata: { caliguide_admin: true }, email_confirmed_at: "2026-10-01" };

function harness() {
  const calls: URL[] = [];
  const writes: Record<string, unknown>[] = [];
  let identity: unknown = admin;
  const client = createClient("https://example.supabase.co", "test-key", {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === "/auth/v1/user") {
        if (new Headers(init?.headers).get("authorization") !== "Bearer token") {
          return Response.json({ message: "Invalid token" }, { status: 401 });
        }
        return Response.json(identity);
      }
      calls.push(url);
      if (init?.method === "POST" || init?.method === "PATCH") {
        const row = JSON.parse(String(init.body));
        writes.push(row);
        if (init.method === "POST") return Response.json(row, { status: 201 });
        return Response.json(url.searchParams.get("status") === "eq.dismissed" ? [] : [{ id: itemId, status: row.status }]);
      }
      if (url.pathname === "/auth/v1/admin/users") return Response.json({ users: [
        { id: "reader", created_at: "2026-10-02", email: "reader@example.com", phone: "secret", user_metadata: { private: "secret" } },
      ] });
      if (url.pathname === "/rest/v1/profiles") return Response.json([{ id: "reader", name: "Reader" }]);
      if (url.pathname === "/rest/v1/forum_reports") return Response.json({ message: "secret" }, { status: 403 });
      return Response.json([], { headers: { "Content-Range": "*/0" } });
    } },
  });
  const handler = createAdminHandler(client, "https://cdn.example.com");
  return {
    calls, writes,
    setUser(user: unknown) { identity = user; },
    async request(section = "users", query = {}, authorization = "Bearer token", body?: object) {
      const res = {
        code: 200, body: null as any, cache: "",
        set(name: string, value: string) { if (name === "Cache-Control") this.cache = value; },
        status(code: number) { this.code = code; return this; },
        json(body: unknown) { this.body = body; },
      };
      await handler({ body, method: body ? "POST" : "GET", headers: { authorization }, params: { section }, query } as any, res as any, () => {});
      expect(res.cache).toContain("no-store");
      return res;
    },
  };
}

test("the admin route requires authentication and is excluded from indexing", () => {
  const route = getAppRouteFromPath("/admin/")!;
  expect(route).toEqual({ page: "admin" });
  expect(shouldRequireAuthentication(route, false)).toBe(true);
  expect(getParentAppRoute(route)).toEqual({ page: "profile" });
  expect(getPageMetadataFromPath("/admin")?.noIndex).toBe(true);
  expect(getPublicSitemapPaths()).not.toContain("/admin");
});

test("only current, verified admin credentials can reach any private data", async () => {
  const h = harness();
  for (const token of ["", "Bearer invalid"]) expect((await h.request("users", {}, token)).code).toBe(401);
  for (const user of [
    { ...admin, user_metadata: admin.app_metadata, app_metadata: {} },
    { ...admin, app_metadata: { caliguide_admin: "true" } },
    { ...admin, email_confirmed_at: null },
    { ...admin, is_anonymous: true },
  ]) {
    h.setUser(user);
    for (const section of ["users", "feedback", "guides", "forum"]) {
      expect((await h.request(section, { admin: true })).code).toBe(403);
    }
  }
  expect(h.calls).toHaveLength(0);
});

test("the user directory returns only allowed fields and stops immediately after revocation", async () => {
  const h = harness();
  const res = await h.request();
  expect(res.body).toEqual({ section: "users", total: 1, rows: [
    { id: "reader", name: "Reader", email: "reader@example.com", createdAt: "2026-10-02", lastSignIn: null, verified: false },
  ] });
  expect(h.calls[1].searchParams.get("select")).toBe("id,name");
  h.setUser({ ...admin, app_metadata: {} });
  expect((await h.request()).code).toBe(403);
  expect(h.calls).toHaveLength(2);
});

test("admin sections, filters, pagination and response columns are bounded", async () => {
  const h = harness();
  expect((await h.request("chat_messages")).code).toBe(404);
  for (const query of [{ page: "0" }, { page: ["1"] }, { kind: "invalid" }, { status: "invalid" }]) {
    expect((await h.request("feedback", query)).code).toBe(400);
  }
  expect(h.calls).toHaveLength(0);
  const res = await h.request("feedback", { kind: "suggestion", status: "open", page: "2" });
  expect(res.code).toBe(200);
  const params = h.calls[0].searchParams;
  expect(h.calls[0].pathname).toBe("/rest/v1/site_feedback");
  expect(params.get("kind")).toBe("eq.suggestion");
  expect(params.get("status")).toBe("eq.open");
  expect(params.get("offset")).toBe(String(ADMIN_PAGE_SIZE));
  expect(params.get("limit")).toBe(String(ADMIN_PAGE_SIZE));
  expect((await h.request("guides")).code).toBe(200);
  expect(h.calls[1].searchParams.get("select")).not.toContain("reporter");
  const failure = await h.request("forum");
  expect(failure.code).toBe(503);
  expect(JSON.stringify(failure.body)).not.toContain("secret");
});

const itemId = "11111111-1111-4111-8111-111111111111";
const picture = `https://cdn.example.com/assets/users/admin/forum/${itemId}/${itemId}.webp`;
const draft = { id: itemId, category: "Announcements", title: " Update ", body: "News", imageUrls: [picture] };
const change = { id: itemId, previous: "open", status: "resolved" };

test("admin mutations reject unauthorized users and invalid actions before writing", async () => {
  const h = harness();
  expect((await h.request("users", {}, undefined, change)).code).toBe(404);
  h.setUser({ ...admin, app_metadata: {}, user_metadata: admin.app_metadata });
  for (const section of ["posts", "feedback", "forum", "guides"]) {
    const body = section === "posts" ? draft : change;
    expect((await h.request(section, {}, "", body)).code).toBe(401);
    expect((await h.request(section, {}, undefined, body)).code).toBe(403);
  }
  expect(h.calls).toHaveLength(0);
});

test("admin posts use verified authorship, keep only the supplied text and restrict attached images", async () => {
  const h = harness();
  for (const patch of [
    { title: " " }, { body: "123-45-6789" }, { id: "invalid" }, { category: "All Topics" },
    { imageUrls: [picture.replace("admin", "reader")] }, { imageUrls: Array(7).fill(picture) },
    { imageUrls: ["https://example.com/post.png"] }, { body: "x".repeat(10001) },
  ]) {
    expect((await h.request("posts", {}, undefined, { ...draft, ...patch })).code).toBe(400);
  }
  expect(h.calls).toHaveLength(0);
  const result = await h.request("posts", {}, undefined, { ...draft, author: "Other", user_id: "other" });
  expect(result.code).toBe(201);
  expect(h.calls[0].pathname).toBe("/rest/v1/forum_posts");
  expect(h.writes[0]).toMatchObject({
    author_name: "CaliGuide", author_id: "admin", user_id: "admin", image_urls: [picture], title: "Update", body: ["News"],
  });
});

test("updates compare the old status and never accept changes to the original feedback", async () => {
  const h = harness();
  for (const patch of [{ status: "bad" }, { previous: "bad" }, { id: "*" }, { previous: "resolved" }]) {
    expect((await h.request("feedback", {}, undefined, { ...change, ...patch })).code).toBe(400);
  }
  expect(h.calls).toHaveLength(0);
  for (const section of ["feedback", "guides", "forum"]) {
    const result = await h.request(section, {}, undefined, { ...change, message: "edited", reviewed_by: "other" });
    expect(result.code).toBe(200);
    expect(result.body).toEqual({ id: itemId, status: "resolved" });
    expect(h.calls.at(-1)?.searchParams.get("id")).toBe("eq." + itemId);
    expect(h.calls.at(-1)?.searchParams.get("status")).toBe("eq.open");
  }
  expect(h.writes[0]).toEqual({ status: "resolved" });
  expect(h.writes[1]).not.toHaveProperty("reviewed_by");
  expect(h.writes[2].reviewed_by).toBe("admin");
  expect((await h.request("feedback", {}, undefined, { ...change, previous: "dismissed" })).code).toBe(409);
});
