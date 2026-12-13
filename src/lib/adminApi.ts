import { resolveApiUrl } from "./apiUrl";
import { supabase } from "./supabaseClient";

export type AdminFailure = "signIn" | "denied" | "rateLimited" | "failed" | "conflict";

export async function requestAdmin<T>(path: string, options: { body?: object; signal?: AbortSignal } = {}): Promise<T | AdminFailure> {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) return "signIn";
    const response = await fetch(resolveApiUrl(`/api/admin/${path}`), {
      method: options.body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${data.session.access_token}`,
        ...(options.body && { "Content-Type": "application/json" }),
      },
      body: options.body && JSON.stringify(options.body),
      cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", signal: options.signal,
    });
    if (response.status === 403) return "denied";
    if (response.status === 401) return "signIn";
    if (response.status === 429) return "rateLimited";
    if (response.status === 409) return "conflict";
    if (!response.ok) return "failed";
    return await response.json() as T;
  } catch {
    return "failed";
  }
}
