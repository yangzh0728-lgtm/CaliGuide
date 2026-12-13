import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, ImagePlus, PenLine, Send, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { ADMIN_COPY } from "../i18n/adminCopy";
import { WORKFLOW_COPY } from "../i18n/workflowCopy";
import { ADMIN_IMAGE_LIMIT } from "../lib/admin";
import { requestAdmin } from "../lib/adminApi";
import { FORUM_TOPICS, type ForumDiscussion } from "../lib/forumContent";
import { mapForumPostRows, type ForumPostRow } from "../lib/forumSupabase";
import { uploadImagesToR2 } from "../lib/imageUpload";
import { getImageUploadValidationError } from "../lib/r2Upload";
import { findSensitiveNumbers, redactSensitiveNumbers } from "../lib/sensitiveContent";
import { supabase } from "../lib/supabaseClient";

const topics = FORUM_TOPICS.filter(topic => topic.id !== "All Topics");
const field = "mt-1.5 w-full rounded-xl border border-outline-variant bg-white px-3 py-3 text-base font-normal";
const action = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white disabled:opacity-50";

export default function AdminPostComposer({ onPublished, onDenied }: {
  onPublished: (post: ForumDiscussion) => void;
  onDenied: (reason: "denied" | "signIn") => void;
}) {
  const { language, t } = useLanguage();
  const c = ADMIN_COPY[language];
  const w = WORKFLOW_COPY[language];
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Announcements");
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [id] = useState(() => crypto.randomUUID());
  const uploads = useRef(new Map<File, string>());
  const images = useMemo(() => files.map(file => URL.createObjectURL(file)), [files]);
  useEffect(() => () => images.forEach(url => URL.revokeObjectURL(url)), [images]);
  const sensitive = findSensitiveNumbers(title + " " + body).length > 0;
  const ready = title.trim() && body.trim() && category && !sensitive && !busy;

  function addImages(selection: FileList | null) {
    const added = Array.from(selection ?? []);
    if (files.length + added.length > ADMIN_IMAGE_LIMIT || added.some(file => getImageUploadValidationError(file.type, file.size))) {
      setError(c.photos);
      return;
    }
    setError("");
    setFiles([...files, ...added]);
  }

  async function publish() {
    if (!preview || !ready) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return onDenied("signIn");
      for (const file of files) {
        if (uploads.current.has(file)) continue;
        const [upload] = await uploadImagesToR2([file], data.session.access_token, {
          folder: "forum", resourceId: id, attachedToType: "forum_post", attachedToId: id,
        });
        uploads.current.set(file, upload.publicUrl);
      }
      const response = await requestAdmin<{ post: ForumPostRow }>("posts", {
        body: { id, category, title: title.trim(), body: body.trim(), imageUrls: files.map(file => uploads.current.get(file)) },
      });
      if (response === "denied" || response === "signIn") return onDenied(response);
      if (response === "conflict") return setError(c.duplicate);
      if (typeof response === "string") return setError(w[response]);
      if (response.post?.id !== id) return setError(w.failed);
      dialog.current?.close();
      onPublished(mapForumPostRows([response.post])[0]);
    } catch {
      setError(w.failed);
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button className={action} onClick={() => dialog.current?.showModal()}>
      <PenLine size={17} /> {c.compose}
    </button>
    <dialog ref={dialog} aria-labelledby="admin-post-title" onCancel={event => { if (busy) event.preventDefault(); }}
      className="m-auto max-h-[90dvh] w-[min(36rem,94vw)] overflow-y-auto rounded-2xl bg-white p-5 text-on-surface shadow-xl backdrop:bg-black/45 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 id="admin-post-title" className="text-2xl font-bold">{preview ? c.preview : c.compose}</h2>
        <button aria-label={w.close} disabled={busy} className="rounded-full bg-surface-container p-2" onClick={() => dialog.current?.close()}><X size={19} /></button>
      </div>
      <p className="mb-5 mt-2 text-sm text-on-surface-variant">{c.audience}</p>
      {preview ? <article className="mb-4 rounded-xl bg-surface-container-low p-4 [overflow-wrap:anywhere]">
        <span className="text-xs font-bold text-primary">CaliGuide · {t(topics.find(topic => topic.id === category)!.translationKey)}</span>
        <h3 className="my-2 text-xl font-bold">{title.trim()}</h3>
        <p className="whitespace-pre-wrap leading-7">{body.trim()}</p>
      </article> : <div className="space-y-4 text-sm font-bold">
        <label className="block">{t("forum.titleLabel")}
          <input className={field} maxLength={200} value={title} onChange={event => setTitle(event.target.value)} />
        </label>
        <label className="block">{t("forum.topicLabel")}
          <select className={field} value={category} onChange={event => setCategory(event.target.value)}>
            {topics.map(topic => <option key={topic.id} value={topic.id}>{t(topic.translationKey)}</option>)}
          </select>
        </label>
        <label className="block">{t("forum.detailsLabel")}
          <textarea className={field} rows={5} maxLength={10000} value={body} onChange={event => setBody(event.target.value)} />
        </label>
        {sensitive && <div role="alert" className="rounded-xl bg-amber-50 p-3 text-amber-900">
          {t("forum.sensitiveWarning")}
          <button className="ml-2 underline" onClick={() => {
            setTitle(redactSensitiveNumbers(title)); setBody(redactSensitiveNumbers(body));
          }}>{t("forum.redact")}</button>
        </div>}
        <label className="relative flex min-h-12 flex-wrap items-center justify-center gap-2 rounded-xl border border-dashed border-outline-variant p-2 text-primary focus-within:ring-2">
          <ImagePlus size={17} />{t("forum.imagesLabel")} <span className="text-xs font-normal">{c.photos}</span>
          <input type="file" aria-label={t("forum.imagesLabel")} multiple accept="image/png,image/jpeg,image/webp,image/gif"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            onChange={event => { addImages(event.target.files); event.target.value = ""; }} />
        </label>
        <p className="text-xs font-normal text-on-surface-variant">{t("upload.privacy")}</p>
      </div>}
      {images.length > 0 && <div className={`mt-4 grid gap-3 ${preview ? "grid-cols-2" : "grid-cols-3"}`}>
        {images.map((url, index) => <div key={url} className="relative">
          <img src={url} alt={files[index].name} className={`w-full rounded-lg ${preview ? "object-contain" : "aspect-square object-cover"}`} />
          {!preview && <button className="absolute right-1 top-1 rounded-full bg-primary p-2 text-white"
            aria-label={`${c.remove} ${files[index].name}`} onClick={() => {
              uploads.current.delete(files[index]);
              setFiles(files.filter((_, i) => i !== index)); setError("");
            }}><X size={15} /></button>}
        </div>)}
      </div>}
      {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        {preview ? <>
          <button className="min-h-11 px-3 text-sm font-bold text-primary" disabled={busy}
            onClick={() => { setPreview(false); setError(""); }}>{c.edit}</button>
          <button disabled={busy} className={action} onClick={publish}>
            <Send size={17} />{busy ? t("forum.posting") : c.publish}
          </button>
        </> : <button disabled={!ready} className={action} onClick={() => {
          setPreview(true); setError(""); dialog.current?.scrollTo(0, 0);
        }}><Eye size={17} />{c.preview}</button>}
      </div>
    </dialog>
  </>;
}
