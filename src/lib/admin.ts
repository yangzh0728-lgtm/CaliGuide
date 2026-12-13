export const ADMIN_PAGE_SIZE = 20;
export const ADMIN_IMAGE_LIMIT = 6;
export const REPORT_STATUSES = ["open", "reviewing", "resolved", "dismissed"] as const;
export type ReportStatus = typeof REPORT_STATUSES[number];
export type AdminSection = "users" | "feedback" | "guides" | "forum";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  verified: boolean;
  createdAt: string;
  lastSignIn: string | null;
}

export interface AdminReport {
  id: string;
  reason: string;
  details: string;
  created_at: string;
  status: ReportStatus;
  language?: string;
  page?: string;
  article_id?: string;
  section_index?: number | null;
  target_type?: "post" | "comment";
  target_id?: string;
}

export type AdminResult = { total: number } & (
  | { section: "users"; rows: AdminUser[] }
  | { section: Exclude<AdminSection, "users">; rows: AdminReport[] }
);
