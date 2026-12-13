import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { Bug, Check, Lightbulb, MessageSquarePlus, Send, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { usePrivacyConsent } from '../context/PrivacyConsentContext';
import { FEEDBACK_COPY } from '../i18n/feedbackCopy';
import { WORKFLOW_COPY } from '../i18n/workflowCopy';
import { FEEDBACK_LIMIT, sendFeedback, type Feedback } from '../lib/feedback';
import { FEEDBACK_POSITION_KEY, readPreferenceStorage, writePreferenceStorage } from '../lib/privacyConsent';
import { getUserFacingError } from '../lib/userFacingErrors';

type Position = { x: number; y: number };
const clamp = (value: number) => Math.max(0, Math.min(1, value));

function readPosition(allowed: boolean): Position | null {
  try {
    const raw = readPreferenceStorage(localStorage, FEEDBACK_POSITION_KEY, allowed);
    const point = raw && JSON.parse(raw);
    if (Number.isFinite(point?.x) && Number.isFinite(point?.y)) {
      return { x: clamp(point.x), y: clamp(point.y) };
    }
  } catch { /* Keep the button usable without browser storage. */ }
  return null;
}

export default function FeedbackBox({ page }: { page: string }) {
  const { language } = useLanguage();
  const copy = FEEDBACK_COPY[language];
  const { hasDecided, isPreferencesAllowed } = usePrivacyConsent();
  const [position, setPosition] = useState(() => readPosition(isPreferencesAllowed));
  const point = position ?? { x: 1, y: hasDecided ? 1 : 0 };
  const [openPage, setOpenPage] = useState<string | null>(null);
  useEffect(() => { setOpenPage(null); }, [page]);
  const drag = useRef<{ id: number; start: Position; origin: Position; bounds: DOMRect } | null>(null);
  const moved = useRef(false);

  function move(next: Position, save: boolean) {
    const bounded = { x: clamp(next.x), y: clamp(next.y) };
    setPosition(bounded);
    if (save) {
      try {
        writePreferenceStorage(localStorage, FEEDBACK_POSITION_KEY, JSON.stringify(bounded), isPreferencesAllowed);
      } catch { /* Position still persists across in-app navigation. */ }
    }
  }

  function track(event: PointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    if (!active || event.pointerId !== active.id) return;
    const dx = event.clientX - active.start.x;
    const dy = event.clientY - active.start.y;
    if (!moved.current && Math.hypot(dx, dy) < 6) return;
    moved.current = true;
    move({
      x: active.origin.x + dx / Math.max(1, active.bounds.width),
      y: active.origin.y + dy / Math.max(1, active.bounds.height),
    }, event.type === 'pointerup');
  }

  // The track excludes the button size, navigation and fixed page actions.
  const raised = page === '/forum' || page === '/chatbot';
  return (
    <>
      <div className={`pointer-events-none fixed left-4 right-16 top-19 z-45 ${raised ? 'bottom-60' : 'bottom-36'}`}>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={page === '/admin' ? copy.submit : copy.title}
          aria-description={copy.drag}
          title={`${copy.title} · ${copy.drag}`}
          className="pointer-events-auto absolute grid size-12 touch-none select-none place-items-center rounded-full border-2 border-white bg-primary text-white shadow-lg shadow-primary/25 transition-colors hover:bg-primary-container focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-secondary active:cursor-grabbing cursor-grab"
          style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = {
              id: event.pointerId, start: { x: event.clientX, y: event.clientY },
              origin: point, bounds: event.currentTarget.parentElement!.getBoundingClientRect(),
            };
            moved.current = false;
          }}
          onPointerMove={track}
          onPointerUp={track}
          onLostPointerCapture={() => { drag.current = null; }}
          onKeyDown={(event) => {
            const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
            const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
            if (!dx && !dy) return;
            event.preventDefault();
            move({ x: point.x + dx * 0.05, y: point.y + dy * 0.05 }, true);
          }}
          onClick={(event) => {
            if (event.detail && moved.current) return;
            setOpenPage(page);
          }}
        >
          <MessageSquarePlus size={24} aria-hidden="true" className="pointer-events-none" />
        </button>
      </div>
      <FeedbackDialog key={page} page={page} open={openPage === page} onClose={() => setOpenPage(null)} />
    </>
  );
}

function FeedbackDialog({ page, open, onClose }: { key?: string; page: string; open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);
  const { language } = useLanguage();
  const copy = FEEDBACK_COPY[language];
  const common = WORKFLOW_COPY[language];
  const [kind, setKind] = useState<Feedback['kind']>('suggestion');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const sending = status === 'sending';
  if (!open) return null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending || !message.trim()) return;
    setStatus('sending');
    setError('');
    try {
      await sendFeedback({ kind, page, language, message: message.trim() });
      setStatus('sent');
      setMessage('');
      setKind('suggestion');
    } catch (cause) {
      setStatus('idle');
      setError(getUserFacingError(cause, language));
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="feedback-title"
      className="m-auto max-h-[90dvh] w-[min(28rem,92vw)] overflow-y-auto overscroll-contain rounded-3xl bg-white p-5 text-on-surface shadow-2xl backdrop:bg-black/45 sm:p-6"
      onClose={() => {
        if (status === 'sent') setStatus('idle');
        onClose();
      }}
    >
      <div className="flex items-center gap-3">
        <MessageSquarePlus className="text-primary" aria-hidden="true" />
        <h2 id="feedback-title" className="flex-1 text-xl font-bold">{copy.title}</h2>
        <button type="button" aria-label={common.close} onClick={() => dialog.current?.close()}
          className="grid size-10 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container">
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {status === 'sent' ? (
        <p role="status" className="flex items-center gap-3 py-8 font-medium text-primary">
          <Check aria-hidden="true" /> {copy.thanks}
        </p>
      ) : (
        <form onSubmit={submit} className="mt-5 space-y-4">
          <fieldset disabled={sending} className="grid grid-cols-2 gap-2">
            {(['suggestion', 'bug'] as const).map((value) => {
              const Icon = value === 'bug' ? Bug : Lightbulb;
              return (
                <label key={value} className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-outline-variant px-2 py-3 text-center text-sm font-semibold has-checked:border-primary has-checked:bg-surface-container-low has-checked:text-primary has-focus-visible:outline-2">
                  <input type="radio" name="kind" value={value} checked={kind === value}
                    onChange={() => setKind(value)} className="sr-only" />
                  <Icon size={18} className="shrink-0" aria-hidden="true" />
                  {copy[value]}
                </label>
              );
            })}
          </fieldset>
          <div>
            <label htmlFor="feedback-message" className="text-sm font-bold">
              {kind === 'bug' ? copy.problem : copy.idea}
            </label>
            <textarea
              id="feedback-message" required maxLength={FEEDBACK_LIMIT} rows={5} disabled={sending}
              value={message} onChange={(event) => setMessage(event.target.value)}
              placeholder={kind === 'bug' ? copy.bugHint : copy.ideaHint}
              aria-describedby="feedback-note"
              className="mt-2 block w-full resize-y rounded-xl border border-outline-variant p-3 leading-6 outline-primary"
            />
            <div className="mt-2 flex gap-3 text-xs leading-5 text-on-surface-variant">
              <p id="feedback-note" className="flex-1">{copy.note}</p>
              <span className="tabular-nums">{message.length}/{FEEDBACK_LIMIT}</span>
            </div>
          </div>
          {error && <p role="alert" className="text-sm text-error">{error}</p>}
          <button type="submit" disabled={sending || !message.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-bold text-white hover:bg-primary-container disabled:opacity-50">
            <Send size={17} aria-hidden="true" /> {sending ? common.sending : copy.submit}
          </button>
        </form>
      )}
    </dialog>
  );
}
