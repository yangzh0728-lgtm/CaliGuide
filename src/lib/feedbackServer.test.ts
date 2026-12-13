import { expect, test } from "bun:test";
import { createFeedbackHandler, parseFeedback } from "./feedbackServer";

const input = { kind: "bug", message: "Broken link", page: "/guides/topics/dmv", language: "en" };

test("accepts both feedback types, trims text and drops untrusted fields", () => {
  expect(parseFeedback({ ...input, message: " Broken link\n", status: "resolved", user_id: "123" })).toEqual(input);
  const idea = { kind: "suggestion", message: "希望增加搜索", language: "zh-CN", page: "/" };
  expect(parseFeedback(idea)).toEqual(idea);
  expect(parseFeedback({ ...input, message: "好".repeat(1500) })).not.toBeNull();
});

test("rejects empty, oversized and malformed feedback and URL parameters", () => {
  for (const patch of [
    { kind: "other" }, { message: 123 }, { message: " \n " }, { message: "x".repeat(1501) },
    { language: "xx" }, { page: "https://example.org" }, { page: "//other" },
    { page: "/profile?token=private" }, { page: "/#private" }, { page: "/../private" },
  ]) {
    expect(parseFeedback({ ...input, ...patch })).toBeNull();
  }
});

test("confirms writes only after a successful insert and hides database errors", async () => {
  const rows: unknown[] = [];
  let fail = false;
  const client = {
    from: (table: string) => ({
      insert: async (row: unknown) => {
        rows.push({ table, row });
        return { error: fail ? Error("private database details") : null };
      },
    }),
  };
  async function post(body: unknown, db: typeof client | null) {
    const response = {
      code: 0, body: null as unknown,
      status(code: number) { this.code = code; return this; },
      json(value: unknown) { this.body = value; },
    };
    await createFeedbackHandler(db as any)({ body } as any, response as any, () => {});
    return { status: response.code, body: response.body };
  }
  expect((await post({}, client)).status).toBe(400);
  expect(await post(input, client)).toEqual({ status: 201, body: { ok: true } });
  expect(rows).toEqual([{ table: "site_feedback", row: input }]);
  fail = true;
  for (const db of [client, null]) {
    expect(await post(input, db)).toEqual({ status: 503, body: { code: "FEEDBACK_FAILED" } });
  }
});
