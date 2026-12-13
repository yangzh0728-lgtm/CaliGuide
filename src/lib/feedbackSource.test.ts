import { expect, test } from "bun:test";
import { getFeedbackSource } from "./feedbackSource";
import { LANGUAGES } from "../i18n/translations";

test("feedback links identify individual pages in the administrator's language", () => {
  for (const [path, title] of [
    ["/", "首页"], ["/daily", "日常"], ["/guides/topics/dmv", "指南 · DMV 与身份证件"],
    ["/guides/california-real-id-documents", "REAL ID 材料准备指南"],
    ["/agencies/ca-dmv", "California Department of Motor Vehicles"], ["/privacy", "隐私政策"],
  ]) {
    expect(getFeedbackSource(path, "zh-CN")).toEqual({ title, href: path });
  }
  for (const { code } of LANGUAGES) {
    for (const path of ["/guides", "/agencies", "/forum", "/forum/post-1", "/forum/11111111-1111-4111-8111-111111111111", "/chatbot", "/profile", "/admin", "/donate"]) {
      const source = getFeedbackSource(path, code);
      expect(source.href).toBe(path);
      expect(source.title).toBeTruthy();
    }
  }
});

test("legacy placeholders, private URL data and unrecognized destinations never become links", () => {
  expect(getFeedbackSource("/auth", "zh-CN")).toEqual({ title: "登录" });
  expect(getFeedbackSource("/forum/detail", "zh-CN")).toEqual({ title: "帖子" });
  expect(getFeedbackSource("/404", "en")).toEqual({ title: "Page not found" });
  for (const page of [undefined, "//example.com", "/api/feedback", "/guides?secret=test", "/forum/unknown", "/guides/removed"]) {
    expect(getFeedbackSource(page, "en").href).toBeUndefined();
  }
});
