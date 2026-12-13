import { ExternalLink } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { ADMIN_COPY } from "../i18n/adminCopy";
import { getFeedbackSource } from "../lib/feedbackSource";

export default function FeedbackSource({ page }: { page?: string }) {
  const { language } = useLanguage();
  const { title, href } = getFeedbackSource(page, language);
  return (
    <div className="order-first flex w-full min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 pr-8 lg:pr-0">
      <span>{ADMIN_COPY[language].sourcePage}</span>
      {href ? (
        <>
          <a href={href} target="_blank" rel="noopener noreferrer"
            className="text-sm font-semibold text-primary underline underline-offset-4">
            {title} <ExternalLink size={13} aria-hidden="true" className="inline-block align-middle" />
          </a>
          <code className="select-all font-mono">{href}</code>
        </>
      ) : <span className="text-sm font-semibold text-on-surface">{title}</span>}
    </div>
  );
}
