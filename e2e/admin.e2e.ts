import { expect, test, type Page } from "@playwright/test";

const id = "11111111-1111-4111-8111-111111111111";
const now = "2026-11-10T08:30:00Z";

async function account(page: Page, admin: boolean) {
  const user = {
    id, email: "reader@example.com", created_at: now, aud: "authenticated", role: "authenticated",
    app_metadata: { provider: "email", caliguide_admin: admin },
    user_metadata: { name: "Reader", profile_reminder_dismissed: true, caliguide_admin: true },
  };
  await page.addInitScript(user => localStorage.setItem("sb-example-auth-token", JSON.stringify({
    user, access_token: "demo-token", refresh_token: "demo-refresh", token_type: "bearer",
    expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600,
  })), user);
  await page.route("https://example.supabase.co/**", route => route.fulfill({
    json: route.request().url().includes("/profiles") ? { id, name: "Reader" } : [],
  }));
  await page.route("**/api/**", route => route.fulfill({ json: { ok: true } }));
}

test("admin requires sign in, and a member cannot open the dashboard via a direct URL", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await account(page, false);
  await page.route("**/api/admin/**", route => route.fulfill({ status: 403, json: {} }));
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "Reader", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Admin dashboard" })).toHaveCount(0);
  await page.goto("/admin");
  await expect(page.getByRole("alert")).toContainText("does not have administrator access");
});

test("administrator reads users and filters feedback, then loses access on revocation", async ({ page }, info) => {
  await account(page, true);
  let revoked = false;
  await page.route("**/api/admin/**", route => {
    expect(route.request().headers().authorization).toBe("Bearer demo-token");
    if (revoked) return route.fulfill({ status: 403, json: {} });
    const url = new URL(route.request().url());
    const section = url.pathname.split("/").at(-1);
    const user = { id, name: "Alex Lee", email: "alex@example.com", createdAt: now, verified: true, lastSignIn: now };
    const report = { id, details: "希望增加公交路线图", reason: "suggestion", status: "open", page: "/daily", language: "zh-CN", created_at: now };
    const rows = section === "users" ? [url.searchParams.get("page") === "2" ? { ...user, name: "Maya" } : user]
      : section === "feedback" && url.searchParams.get("kind") !== "bug" && !url.searchParams.has("status") ? [report] : [];
    return route.fulfill({ json: { section, rows, total: section === "users" ? 21 : rows.length } });
  });
  await page.goto("/profile?lang=zh-CN");
  await page.getByRole("button", { name: "拒绝非必要项", exact: true }).click();
  await page.getByRole("button", { name: "管理后台" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByText("alex@example.com")).toBeVisible();
  await page.screenshot({ path: info.outputPath("admin.png"), scale: "css" });
  await page.getByRole("searchbox").fill("none");
  await expect(page.getByText("没有符合条件的记录。")).toBeVisible();
  await page.getByRole("button", { name: "下一页" }).click();
  await expect(page.getByText("Maya")).toBeVisible();
  await page.getByRole("button", { name: "建议箱", exact: true }).click();
  await expect(page.getByText("希望增加公交路线图")).toBeVisible();
  await page.getByLabel("全部类型").selectOption("bug");
  await expect(page.getByText("没有符合条件的记录。")).toBeVisible();
  await page.getByLabel("全部类型").selectOption("suggestion");
  await expect(page.getByText("希望增加公交路线图")).toBeVisible();
  await page.getByLabel("全部状态").selectOption("resolved");
  await expect(page.getByText("没有符合条件的记录。")).toBeVisible();
  await page.getByLabel("全部状态").selectOption("");
  await expect(page.getByText("希望增加公交路线图")).toBeVisible();
  revoked = true;
  await page.getByRole("button", { name: "刷新" }).click();
  await expect(page.getByRole("alert")).toContainText("没有管理员权限");
  await expect(page.getByText("希望增加公交路线图")).toHaveCount(0);
});

test("feedback automatically links to the specific source page in the admin inbox", async ({ page }, info) => {
  await account(page, true);
  const rows: object[] = [];
  await page.route("**/api/feedback", route => {
    const { page: source, language, message, kind } = route.request().postDataJSON();
    rows.push({ id: String(rows.length), page: source, language, details: message, reason: kind, status: "open", created_at: now });
    return route.fulfill({ status: 201, json: { ok: true } });
  });
  await page.route("**/api/admin/**", route => {
    const section = new URL(route.request().url()).pathname.split("/").at(-1);
    return route.fulfill({ json: { section, rows: section === "feedback" ? rows : [], total: section === "feedback" ? rows.length : 0 } });
  });
  const guide = "/guides/california-real-id-documents";
  for (const [source, message] of [[guide, "希望增加可打印的材料清单。"], ["/forum/post-1", "希望可以收藏这条讨论。"]]) {
    await page.goto(source + "?lang=zh-CN&secret=test#private");
    if (source === guide) await page.getByRole("button", { name: "拒绝非必要项" }).click();
    await expect(page.locator("main h1").first()).toBeVisible();
    await page.getByRole("button", { name: "建议箱", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "建议箱" });
    await dialog.getByRole("textbox").fill(message);
    await dialog.getByRole("button", { name: "提交反馈" }).click();
    await expect(dialog.getByRole("status")).toContainText("已收到");
  }
  await page.goto("/admin");
  await page.getByRole("main").getByRole("button", { name: "建议箱", exact: true }).click();
  await expect(page.getByText("来源页面", { exact: true })).toHaveCount(2);
  const link = page.getByRole("link", { name: "REAL ID 材料准备指南", exact: true });
  await expect(link).toHaveAttribute("href", guide);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(page.locator('a[href="/forum/post-1"]')).toBeVisible();
  await page.screenshot({ path: info.outputPath("feedback-sources.png"), scale: "css" });
  const [opened] = await Promise.all([page.waitForEvent("popup"), link.click()]);
  await expect(opened).toHaveURL(new RegExp(guide + "$"));
  await expect(page).toHaveURL(/\/admin$/);
});

test("admin previews a post, edits it, retries and opens the published discussion", async ({ page }, info) => {
  await account(page, true);
  let attempts = 0;
  let postId = "";
  await page.route("**/api/admin/users**", route => route.fulfill({ json: { section: "users", total: 0, rows: [] } }));
  await page.route("**/api/admin/posts", route => {
    const request = route.request();
    expect(request.method()).toBe("POST");
    expect(request.headers().authorization).toBe("Bearer demo-token");
    const body = request.postDataJSON();
    expect(body).toEqual({ id: expect.any(String), title: "社区通知", body: "周六上午\n欢迎参加！", category: "Education", imageUrls: [] });
    attempts++;
    if (attempts === 1) {
      postId = body.id;
      return route.fulfill({ status: 503, json: { error: "internal" } });
    }
    expect(body.id).toBe(postId);
    return route.fulfill({ status: 201, json: { post: {
      ...body, body: [body.body], excerpt: body.body, author_name: "CaliGuide", author_avatar: "CG", user_id: id,
      tags: ["Education", "CaliGuide"], view_count: 0, created_at: now,
    } } });
  });
  await page.goto("/admin?lang=zh-CN");
  await page.getByRole("button", { name: "拒绝非必要项", exact: true }).click();
  await page.getByRole("button", { name: "发帖", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("标题").fill("社区通知");
  await dialog.getByRole("combobox").selectOption("Education");
  await dialog.getByLabel("详细内容").fill("123-45-6789");
  await expect(dialog.getByRole("button", { name: "预览" })).toBeDisabled();
  await dialog.getByLabel("详细内容").fill("周六上午");
  await dialog.getByRole("button", { name: "预览" }).click();
  expect(attempts).toBe(0);
  await dialog.getByRole("button", { name: "返回编辑" }).click();
  await dialog.getByLabel("详细内容").fill("周六上午\n欢迎参加！");
  await dialog.getByRole("button", { name: "预览" }).click();
  await page.screenshot({ path: info.outputPath("preview.png"), scale: "css" });
  await dialog.getByRole("button", { name: "确认发布到论坛" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByRole("button", { name: "确认发布到论坛" }).click();
  await expect(page.getByRole("heading", { name: "社区通知" })).toBeVisible();
  await expect(page.getByText("周六上午 欢迎参加！", { exact: true })).toHaveCount(1);
  await expect(page).toHaveURL(new RegExp("/forum/" + postId + "$"));
  expect(attempts).toBe(2);
});

test("status changes need confirmation and refresh the inbox", async ({ page }) => {
  await account(page, true);
  let status = "open";
  await page.route("**/api/admin/users**", route => route.fulfill({ json: { section: "users", total: 0, rows: [] } }));
  await page.route("**/api/admin/feedback**", route => {
    if (route.request().method() === "POST") {
      expect(route.request().postDataJSON()).toEqual({ id, status: "resolved", previous: "open" });
      status = "resolved";
      return route.fulfill({ json: { id, status } });
    }
    return route.fulfill({ json: { section: "feedback", total: 1, rows: [
      { id, status, details: "Example", page: "/daily", reason: "bug", created_at: now },
    ] } });
  });
  await page.goto("/admin?lang=zh-CN");
  await page.getByRole("button", { name: "拒绝非必要项", exact: true }).click();
  await page.getByRole("button", { name: "建议箱", exact: true }).click();
  await page.getByRole("combobox", { name: "保存状态" }).selectOption("resolved");
  expect(status).toBe("open");
  await page.getByRole("button", { name: "保存状态" }).click();
  await expect(page.locator("li span").filter({ hasText: "已解决" })).toBeVisible();
  expect(status).toBe("resolved");
});

test("an announcement only uploads its image on confirmation and cannot be published twice", async ({ page }) => {
  await account(page, true);
  let uploads = 0;
  let url = "";
  await page.route("**/api/admin/users**", route => route.fulfill({ json: { section: "users", total: 0, rows: [] } }));
  await page.route("**/api/uploads/file", route => {
    uploads++;
    const headers = route.request().headers();
    expect(headers["x-upload-folder"]).toBe("forum");
    expect(headers["x-resource-id"]).toBe(headers["x-attached-to-id"]);
    const objectKey = `assets/users/${id}/forum/${headers["x-resource-id"]}/${id}.webp`;
    url = "https://cdn.example.com/" + objectKey;
    return route.fulfill({ json: { publicUrl: url, objectKey } });
  });
  await page.route("**/api/admin/posts", route => {
    expect(route.request().postDataJSON()).toMatchObject({ category: "Announcements", imageUrls: [url] });
    return route.fulfill({ status: 409, json: {} });
  });
  await page.goto("/admin?lang=zh-CN");
  await page.getByRole("button", { name: "拒绝非必要项", exact: true }).click();
  await page.getByRole("button", { name: "发帖", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("标题").fill("公告");
  await dialog.getByLabel("详细内容").fill("配图示例");
  await dialog.locator('input[type="file"]').setInputFiles("public/favicon.png");
  await dialog.getByRole("button", { name: "预览" }).click();
  await expect(dialog.getByText(/官方公告/)).toBeVisible();
  await expect(dialog.locator("img")).toBeVisible();
  expect(uploads).toBe(0);
  await dialog.getByRole("button", { name: "确认发布到论坛" }).click();
  await expect(dialog.getByRole("alert")).toContainText("帖子已存在");
  expect(uploads).toBe(1);
});
