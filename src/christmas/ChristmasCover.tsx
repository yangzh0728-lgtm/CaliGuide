import React, { type ReactNode } from 'react';
import { Lightbulb, Sun } from 'lucide-react';
import { HolidayAlmanac } from './HolidayAlmanac';
import type { LanguageCode } from '../i18n/translations';

export const christmasCopy = {
  en: {
    edition: 'Christmas edition', first: 'Your first', accent: 'Christmas', last: 'in California?',
    intro: 'Mailing a gift, planning a DMV visit, or driving into the mountains? A few things to check before you go.',
    guides: 'Explore the guides', lights: 'Light up the bay', daylight: 'Back to daylight',
  },
  es: {
    edition: 'Edición de Navidad', first: '¿Tu primera', accent: 'Navidad', last: 'en California?',
    intro: '¿Vas a enviar un regalo, visitar el DMV o viajar a la montaña? Consulta estos recursos antes de salir.',
    guides: 'Explorar las guías', lights: 'Iluminar la bahía', daylight: 'Volver al día',
  },
  'zh-CN': {
    edition: '圣诞特辑', first: '第一次在加州', accent: '过圣诞', last: '？',
    intro: '想寄份礼物、去 DMV 办事，或是开车进山？出发前，先看看这几条节日提醒。',
    guides: '浏览攻略', lights: '点亮圣诞夜', daylight: '回到白天',
  },
  'zh-TW': {
    edition: '聖誕特輯', first: '第一次在加州', accent: '過聖誕', last: '？',
    intro: '想寄份禮物、到 DMV 辦事，或是開車上山？出發前，先看看這幾則節日提醒。',
    guides: '瀏覽指南', lights: '點亮聖誕夜', daylight: '回到白天',
  },
  yue: {
    edition: '聖誕特輯', first: '第一次喺加州', accent: '過聖誕', last: '？',
    intro: '想寄禮物、去 DMV 辦手續，定係揸車上山？出發之前，先睇吓呢幾個節日提示。',
    guides: '睇指南', lights: '著聖誕燈', daylight: '返去日頭',
  },
} satisfies Record<LanguageCode, Record<string, string>>;

export function BayScene({ language, children, lightLabel, onToggleLights }: {
  language: LanguageCode;
  children?: ReactNode;
  lightLabel?: string;
  onToggleLights?: () => void;
}) {
  const copy = christmasCopy[language];
  return (
    <button
      type="button"
      className="christmas-scene"
      onClick={onToggleLights ?? (() => document.documentElement.classList.toggle('christmas-night'))}
    >
      {children ?? <span className="bay-art" aria-hidden="true">
        <img src="/christmas-2026/bay-day.webp" width="2057" height="765" alt="" />
        <img src="/christmas-2026/bay-night.webp" width="2057" height="765" fetchPriority="low" alt="" />
      </span>}
      <span className="bay-switch">
        <span className="bay-lights"><Lightbulb size={16} aria-hidden="true" />{lightLabel ?? copy.lights}</span>
        <span className="bay-daylight"><Sun size={16} aria-hidden="true" />{copy.daylight}</span>
      </span>
    </button>
  );
}

export function ChristmasCover({ language, children, onToggleLights, eventsHref = '/daily?view=christmas&lang=' + language }: {
  language: LanguageCode; children: ReactNode; eventsHref?: string; onToggleLights?: () => void;
}) {
  const copy = christmasCopy[language];
  const cjk = language.startsWith('zh') || language === 'yue';
  return (
    <section className="christmas-cover" aria-labelledby="christmas-title">
      <div className="christmas-spread">
        <div className="christmas-lead">
          <div className="christmas-edition">{copy.edition} · 2026</div>
          <h1 id="christmas-title" className={cjk ? 'christmas-cjk' : undefined}>
            {copy.first}{!cjk && ' '}<em>{copy.accent}</em>{!cjk && ' '}{!cjk && <br />}{copy.last}
          </h1>
          <p>{copy.intro}</p>
          <div className="christmas-actions">{children}</div>
        </div>
        <BayScene language={language} onToggleLights={onToggleLights} />
      </div>
      <HolidayAlmanac language={language} eventsHref={eventsHref} />
    </section>
  );
}
