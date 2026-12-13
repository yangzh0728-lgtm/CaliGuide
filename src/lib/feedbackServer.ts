import type { RequestHandler } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isLanguageCode } from "../i18n/translations";
import { FEEDBACK_LIMIT, type Feedback } from "./feedback";

export function parseFeedback(input: unknown): Feedback | null {
  if (!input || typeof input !== "object") return null;
  const { kind, message, page, language } = input as Record<string, unknown>;
  if (kind !== "bug" && kind !== "suggestion") return null;
  if (typeof message !== "string" || !message.trim() || message.length > FEEDBACK_LIMIT || message.includes("\0")) return null;
  if (typeof page !== "string" || page.length > 200 || !/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/i.test(page)) return null;
  if (typeof language !== "string" || !isLanguageCode(language)) return null;
  return { kind, message: message.trim(), page, language };
}

export function createFeedbackHandler(client: SupabaseClient | null): RequestHandler {
  return async (req, res) => {
    const feedback = parseFeedback(req.body);
    if (!feedback) {
      res.status(400).json({ code: "INVALID_FEEDBACK" });
      return;
    }
    try {
      if (client) {
        const { error } = await client.from("site_feedback").insert(feedback);
        if (!error) {
          res.status(201).json({ ok: true });
          return;
        }
      }
    } catch {
      // Keep feedback and database details out of logs and error responses.
    }
    res.status(503).json({ code: "FEEDBACK_FAILED" });
  };
}
