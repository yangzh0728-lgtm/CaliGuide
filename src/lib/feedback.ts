import type { LanguageCode } from "../i18n/translations";
import { resolveApiUrl } from "./apiUrl";

export const FEEDBACK_LIMIT = 1500;
export interface Feedback {
  kind: "bug" | "suggestion";
  message: string;
  page: string;
  language: LanguageCode;
}

export async function sendFeedback(feedback: Feedback) {
  const response = await fetch(resolveApiUrl("/api/feedback"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify(feedback),
  });
  if (response.status === 429) throw new Error("RATE_LIMITED");
  if (!response.ok || (await response.json()).ok !== true) throw new Error("FEEDBACK_FAILED");
}
