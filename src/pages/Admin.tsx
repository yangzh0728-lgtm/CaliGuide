import { useEffect, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Flag, Inbox, RefreshCw, Search, ShieldCheck, Users } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { ADMIN_COPY } from "../i18n/adminCopy";
import FeedbackSource from "../components/FeedbackSource";
import { WORKFLOW_COPY } from "../i18n/workflowCopy";
import { ADMIN_PAGE_SIZE, REPORT_STATUSES, type AdminReport, type AdminResult, type AdminSection } from "../lib/admin";
import { requestAdmin, type AdminFailure } from "../lib/adminApi";
import AdminPostComposer from "../components/AdminPostComposer";
import type { ForumDiscussion } from "../lib/forumContent";
import { getGuideSlug } from "../lib/appRoutes";
import { getLocalizedBlogArticle } from "../lib/blogLocalization";
import type { GuideIssueReason } from "../lib/guideFeedback";


const sections = { users: Users, feedback: Inbox, guides: BookOpen, forum: Flag };
const control = "min-h-11 rounded-xl border border-outline-variant bg-white px-3 text-sm font-semibold text-primary";

export default function Admin({ onPublished }: { onPublished: (post: ForumDiscussion) => void }) {
  const { language } = useLanguage();
  const c = ADMIN_COPY[language];
  const w = WORKFLOW_COPY[language];
  const [section, setSection] = useState<AdminSection>("users");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [kind, setKind] = useState("");
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<AdminResult | AdminFailure | null>(null);
  const params = new URLSearchParams({ page: String(page) });
  if (status) params.set("status", status);
  if (kind) params.set("kind", kind);
  const path = `${section}?${params}`;

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    requestAdmin<AdminResult>(path, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setResult(value);
    });
    return () => controller.abort();
  }, [path, revision]);

  const data = result && typeof result === "object" && result.section === section ? result : null;
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / ADMIN_PAGE_SIZE));
  const query = search.trim().toLowerCase();
  const users = data?.section === "users" ? data.rows.filter(user =>
    [user.name, user.email, user.id].some(field => field.toLowerCase().includes(query))) : [];
  const dates = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" });
  const date = (value: string | null) => value ? dates.format(new Date(value)) : "—";

  return (
    <div className="px-4 pb-8 pt-24 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 pr-14 lg:pr-0">
        <div>
          <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-primary">
            <ShieldCheck size={16} /> CaliGuide
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-on-surface">{c.title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data && <AdminPostComposer onPublished={onPublished} onDenied={setResult} />}
          <button aria-label={c.refresh} className={control + " flex items-center gap-2 hover:bg-surface-container"} onClick={() => setRevision(n => n + 1)}>
            <RefreshCw size={16} className={result === null ? "animate-spin" : ""} /><span className="hidden sm:inline">{c.refresh}</span>
          </button>
        </div>
      </div>
      {result !== "denied" && result !== "signIn" && <>
        <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(Object.keys(sections) as AdminSection[]).map(key => {
            const Icon = sections[key];
            return <button key={key} aria-pressed={key === section}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 text-sm font-bold ${key === section ? "bg-primary text-white" : "bg-surface-container text-primary hover:bg-surface-container-high"}`}
              onClick={() => { setSection(key); setPage(1); setSearch(""); setStatus(""); setKind(""); }}>
              <Icon size={18} className="shrink-0" />{c[key]}
            </button>;
          })}
        </div>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {section === "users" ? (
            <label className={control + " flex min-w-0 flex-1 items-center gap-2 sm:max-w-md"}>
              <Search size={17} className="shrink-0" />
              <input type="search" className="min-w-0 flex-1 py-2 font-normal" aria-label={c.search} placeholder={c.search}
                value={search} onChange={event => setSearch(event.target.value)} />
            </label>
          ) : <>
            {section === "feedback" && <select aria-label={c.kind} className={control} value={kind}
              onChange={event => { setKind(event.target.value); setPage(1); }}>
              <option value="">{c.kind}</option>
              <option value="suggestion">{c.suggestion}</option><option value="bug">{c.bug}</option>
            </select>}
            <select aria-label={c.status} className={control} value={status}
              onChange={event => { setStatus(event.target.value); setPage(1); }}>
              <option value="">{c.status}</option>
              {REPORT_STATUSES.map(key => <option key={key} value={key}>{c[key]}</option>)}
            </select>
          </>}
          {data && <span className="ml-auto text-sm text-on-surface-variant">{c.total} <b className="text-primary">{data.total}</b></span>}
        </div>
      </>}
      {typeof result === "string" ? (
        <p role="alert" className="rounded-xl bg-white p-6 text-center font-medium">{result === "denied" || result === "conflict" ? c[result] : w[result]}</p>
      ) : !data ? <p role="status" className="py-12 text-center">{c.loading}</p> : <>
        <ul className="divide-y divide-outline-variant/60 rounded-2xl border border-outline-variant/70 bg-white shadow-sm">
          {(data.section === "users" ? !users.length : !data.rows.length) &&
            <li className="flex flex-col items-center gap-3 py-14 text-sm text-on-surface-variant"><Inbox size={28} />{c.empty}</li>}
          {data.section === "users" ? users.map(user => (
            <li key={user.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,2fr)_1fr_1fr] sm:items-center sm:p-5">
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <div className="flex flex-wrap items-center gap-2">
                  <strong>{user.name || "—"}</strong>
                  <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${user.verified ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>
                    {user.verified ? c.verified : c.pending}
                  </span>
                </div>
                <p className="mt-1 text-sm">{user.email || "—"}</p>
                <p className="mt-1 select-all font-mono text-xs text-on-surface-variant">{user.id}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm sm:contents">
                <p><span className="mb-1 block text-xs text-on-surface-variant">{c.registered}</span>{date(user.createdAt)}</p>
                <p><span className="mb-1 block text-xs text-on-surface-variant">{c.last}</span>{date(user.lastSignIn)}</p>
              </div>
            </li>
          )) : data.rows.map(row => (
            <li key={row.id} className="p-5 [overflow-wrap:anywhere]">
              <Report row={row} section={data.section} date={date(row.created_at)} />
              <StatusEditor row={row} section={data.section} onDenied={setResult} onSaved={() => {
                if (status && page > 1 && data.rows.length === 1) setPage(page - 1);
                else setRevision(n => n + 1);
              }} />
            </li>
          ))}
        </ul>
        {(pages > 1 || page > 1) && <div className="mt-5 flex items-center justify-center gap-4 text-sm">
          <button className={control + " disabled:opacity-40"} disabled={page === 1} aria-label={c.previous}
            onClick={() => { setPage(page - 1); setSearch(""); window.scrollTo(0, 0); }}><ChevronLeft size={18} /></button>
          {page} / {pages}
          <button className={control + " disabled:opacity-40"} disabled={page >= pages} aria-label={c.next}
            onClick={() => { setPage(page + 1); setSearch(""); window.scrollTo(0, 0); }}><ChevronRight size={18} /></button>
        </div>}
      </>}
    </div>
  );
}

function Report({ row, section, date }: { row: AdminReport; section: AdminSection; date: string }) {
  const { language, t } = useLanguage();
  const c = ADMIN_COPY[language];
  const w = WORKFLOW_COPY[language];
  const title = section === "feedback" ? (row.reason === "bug" ? c.bug : c.suggestion)
    : section === "guides" ? w[row.reason as GuideIssueReason] : t(`forum.reportReason.${row.reason}`);
  const slug = row.article_id && getGuideSlug(row.article_id);
  const target = row.target_type === "post" ? c.post : c.comment;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <strong>{title}</strong>
        <span className="rounded-md bg-surface-container px-2 py-1 text-xs font-semibold text-primary">{c[row.status]}</span>
        <span className="ml-auto text-xs text-on-surface-variant">{date}</span>
      </div>
      {row.details && <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{row.details}</p>}
      <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium text-on-surface-variant">
        {row.language && <span>{row.language}</span>}
        {section === "feedback" && <FeedbackSource page={row.page} />}
        {row.article_id && <>
          {slug ? <a className="text-primary underline" href={`/guides/${slug}`}>{getLocalizedBlogArticle(row.article_id, language)?.title ?? row.article_id}</a> : row.article_id}
          {row.section_index != null && <span>{w.section} {row.section_index + 1}</span>}
        </>}
        {row.target_id && (row.target_type === "post"
          ? <a className="text-primary underline" href={`/forum/${encodeURIComponent(row.target_id)}`}>{target} · {row.target_id}</a>
          : <span>{target} · {row.target_id}</span>)}
      </div>
    </>
  );
}

function StatusEditor({ row, section, onSaved, onDenied }: {
  row: AdminReport;
  section: Exclude<AdminSection, "users">;
  onSaved: () => void;
  onDenied: (reason: "denied" | "signIn") => void;
}) {
  const { language } = useLanguage();
  const c = ADMIN_COPY[language];
  const w = WORKFLOW_COPY[language];
  const [next, setNext] = useState(row.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    setBusy(true);
    setError("");
    const response = await requestAdmin<{ id: string; status: string }>(section, {
      body: { id: row.id, previous: row.status, status: next },
    });
    setBusy(false);
    if (response === "denied" || response === "signIn") return onDenied(response);
    if (response === "conflict") return setError(c.conflict);
    if (typeof response === "string") return setError(w[response]);
    if (response.id !== row.id || response.status !== next) return setError(w.failed);
    onSaved();
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <select className={control} aria-label={c.save} value={next} disabled={busy}
        onChange={event => { setNext(event.target.value); setError(""); }}>
        {REPORT_STATUSES.map(key => <option key={key} value={key}>{c[key]}</option>)}
      </select>
      <button disabled={next === row.status || busy} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-white disabled:opacity-40"
        onClick={save}>{busy ? w.saving : c.save}</button>
      {error && <span role="alert" className="text-sm text-error">{error}</span>}
    </div>
  );
}
