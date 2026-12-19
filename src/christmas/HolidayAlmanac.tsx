import React, { type ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, Plus } from 'lucide-react';
import type { LanguageCode } from '../i18n/translations';

const copy = {
  en: {
    title: 'The holiday almanac', tipTitle: 'At the gift exchange', outings: 'Explore Christmas events',
    tip: 'Invited to a Secret Santa? Ask about the spending limit and whose name you drew before shopping.',
    mail: 'When should I mail my gifts?', intro: 'For expected delivery before Christmas in the contiguous U.S., USPS recommends mailing by these dates.',
    mailLink: 'Check other destinations with USPS', office: 'When is the DMV closed?', christmas: 'Christmas Day', newYear: 'New Year’s Day',
    officeTip: 'Both holidays fall on a Friday. Plan your office visit around the long weekends.', officeLink: 'View the DMV holiday calendar',
    roads: 'Driving into the mountains?', roadTip: 'Before leaving for the Sierra, check your route for closures and chain controls. Follow posted signs as conditions change.',
    roadLink: 'Open Caltrans QuickMap', cards: 'Asked to pay with a gift card?', cardTip: 'Keep the card number and PIN private. If you already shared them, contact the card issuer right away with the card and receipt.',
    cardLink: 'Read the FTC gift-card guide', greeting: 'Merry Christmas from CaliGuide', wish: 'Wherever you spend December 25, we’re glad you’re here.',
  },
  es: {
    title: 'El almanaque de Navidad', tipTitle: 'En el intercambio de regalos', outings: 'Ver eventos navideños',
    tip: '¿Te invitaron a un amigo secreto? Antes de comprar, pregunta cuál es el presupuesto y a quién te toca regalar.',
    mail: '¿Cuándo envío mis regalos?', intro: 'Para que el envío llegue antes de Navidad dentro de los 48 estados contiguos, USPS recomienda estas fechas límite.',
    mailLink: 'Consultar otros destinos en USPS', office: '¿Cuándo cierra el DMV?', christmas: 'Navidad', newYear: 'Año Nuevo',
    officeTip: 'Ambos festivos caen en viernes. Ten en cuenta los fines de semana largos al planear tu visita.', officeLink: 'Ver el calendario del DMV',
    roads: '¿Vas a conducir a la montaña?', roadTip: 'Antes de salir hacia la Sierra, consulta los cierres y los requisitos de cadenas en tu ruta. Sigue las señales en carretera.',
    roadLink: 'Abrir QuickMap de Caltrans', cards: '¿Te piden pagar con una tarjeta de regalo?', cardTip: 'Guarda el número de la tarjeta y el PIN. Si ya los compartiste, contacta de inmediato al emisor con la tarjeta y el recibo a mano.',
    cardLink: 'Consultar la guía de la FTC', greeting: 'CaliGuide te desea feliz Navidad', wish: 'Dondequiera que pases el 25 de diciembre, nos alegra contar contigo.',
  },
  'zh-CN': {
    outings: '查看圣诞活动',
    title: '圣诞生活手册', tipTitle: '交换礼物小贴士', tip: '受邀参加 Secret Santa 交换礼物？买礼物前，先问清预算，确认自己抽到了谁。',
    mail: '最晚哪天寄圣诞礼物？', intro: '想在圣诞节前送达美国本土相连的 48 州，USPS 建议按以下日期寄出。',
    mailLink: '去 USPS 查其他目的地', office: 'DMV 哪几天关门？', christmas: '圣诞节', newYear: '元旦',
    officeTip: '这两个节日都在周五。去 DMV 办事时，记得避开这两个长周末。', officeLink: '查看 DMV 假日日历',
    roads: '准备开车进山？', roadTip: '出发去内华达山脉前，看看沿途是否封路或有防滑链管制。路况会变，请留意现场标志。',
    roadLink: '打开 Caltrans 实时路况地图', cards: '有人要求用礼品卡付款？', cardTip: '请保管好卡号和 PIN 码。若已把号码告诉对方，立即联系发卡方，并备好礼品卡和收据。',
    cardLink: '查看 FTC 礼品卡防骗指南', greeting: 'CaliGuide 祝你圣诞快乐', wish: '无论你在哪里过圣诞，都很高兴在这里遇见你。',
  },
  'zh-TW': {
    outings: '查看聖誕活動',
    title: '聖誕生活手冊', tipTitle: '交換禮物小提醒', tip: '受邀參加 Secret Santa 交換禮物？挑選禮物前，先問清楚預算，也確認自己抽到誰。',
    mail: '最晚哪天寄聖誕禮物？', intro: '想在聖誕節前送達美國本土相連的 48 州，USPS 建議在以下日期前寄出（含當日）。',
    mailLink: '到 USPS 查詢其他目的地', office: 'DMV 哪幾天休息？', christmas: '聖誕節', newYear: '元旦',
    officeTip: '這兩個節日都在週五。到 DMV 辦事時，記得避開這兩個連假。', officeLink: '查看 DMV 休假日曆',
    roads: '準備開車上山？', roadTip: '前往內華達山脈前，先確認沿途是否封路或實施雪鏈管制。路況隨時會變，請留意現場標誌。',
    roadLink: '開啟 Caltrans 即時路況地圖', cards: '有人要求用禮品卡付款？', cardTip: '請保管好卡號和 PIN 碼。若已將號碼告訴對方，請立即聯絡發卡公司，並備妥禮品卡和收據。',
    cardLink: '查看 FTC 禮品卡防詐指南', greeting: 'CaliGuide 祝你聖誕快樂', wish: '無論你在哪裡過聖誕，都很高興能在這裡遇見你。',
  },
  yue: {
    outings: '睇聖誕活動',
    title: '聖誕生活手冊', tipTitle: '交換禮物小貼士', tip: '有人邀請你玩 Secret Santa？買禮物之前，先問清楚預算，同埋睇吓自己抽中咗邊個。',
    mail: '聖誕禮物最遲幾時寄？', intro: '想份禮物喺聖誕前送到美國本土相連嘅 48 個州，USPS 建議最遲喺以下日子寄出。',
    mailLink: '去 USPS 查其他目的地', office: 'DMV 邊幾日唔開？', christmas: '聖誕節', newYear: '元旦',
    officeTip: '呢兩個假期都係星期五。去 DMV 辦手續，記得避開長週末。', officeLink: '睇 DMV 假期表',
    roads: '打算揸車上山？', roadTip: '出發去內華達山脈前，查吓沿途有冇封路或者雪鏈管制。路況隨時會變，記得睇現場路牌。',
    roadLink: '打開 Caltrans 即時路況地圖', cards: '有人叫你用禮品卡畀錢？', cardTip: '唔好透露卡號同 PIN 碼。如果已經畀咗人，即刻聯絡發卡公司，拎定張卡同收據。',
    cardLink: '睇 FTC 禮品卡防騙指南', greeting: 'CaliGuide 祝你聖誕快樂', wish: '無論你喺邊度過聖誕，都好開心喺呢度遇到你。',
  },
} satisfies Record<LanguageCode, Record<string, string>>;

function HolidayNote({ title, children, href, source, icon }: {
  title: string; children: ReactNode; href: string; source: string; icon: 'mail' | 'calendar' | 'road' | 'gift';
}) {
  return (
    <details className="holiday-note">
      <summary>
        <span className={'holiday-sketch sketch-' + icon} aria-hidden="true" />
        {title}
        <Plus size={19} strokeWidth={1.7} aria-hidden="true" />
      </summary>
      <div className="holiday-answer">
        {children}
        <a href={href}>{source} <ArrowUpRight size={15} aria-hidden="true" /></a>
      </div>
    </details>
  );
}

function DateList({ rows, language }: { rows: string[][]; language: LanguageCode }) {
  const format = new Intl.DateTimeFormat(language, { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return (
    <dl className="holiday-dates">
      {rows.map(([label, iso]) => (
        <div key={iso}><dt>{label}</dt><dd><time dateTime={iso}>{format.format(new Date(iso))}</time></dd></div>
      ))}
    </dl>
  );
}

export function HolidayAlmanac({ language, eventsHref }: { language: LanguageCode; eventsHref: string }) {
  const t = copy[language];
  return (
    <section className="holiday-almanac" aria-labelledby="holiday-almanac-title">
      <div className="holiday-frontispiece">
        <h2 id="holiday-almanac-title">{t.title}</h2>
        <aside><h3>{t.tipTitle}</h3><p>{t.tip}</p></aside>
        <a className="holiday-events-link" href={eventsHref}>{t.outings}<ArrowRight size={17} aria-hidden="true" /></a>
      </div>
      <div className="holiday-pages">
        <HolidayNote icon="mail" title={t.mail} href="https://www.usps.com/holiday/" source={t.mailLink}>
          <p>{t.intro}</p>
          <DateList language={language} rows={[
            ['Ground Advantage / First-Class Mail', '2026-12-17'],
            ['Priority Mail', '2026-12-18'],
            ['Priority Mail Express', '2026-12-19'],
          ]} />
        </HolidayNote>
        <HolidayNote icon="calendar" title={t.office} href="https://www.dmv.ca.gov/portal/holidays/" source={t.officeLink}>
          <DateList language={language} rows={[[t.christmas, '2026-12-25'], [t.newYear, '2027-01-01']]} />
          <p>{t.officeTip}</p>
        </HolidayNote>
        <HolidayNote icon="road" title={t.roads} href="https://quickmap.dot.ca.gov/" source={t.roadLink}><p>{t.roadTip}</p></HolidayNote>
        <HolidayNote icon="gift" title={t.cards} href="https://consumer.ftc.gov/avoiding-reporting-gift-card-scams" source={t.cardLink}><p>{t.cardTip}</p></HolidayNote>
      </div>
    </section>
  );
}

export function ChristmasGreeting({ language }: { language: LanguageCode }) {
  const t = copy[language];
  return (
    <div className="christmas-greeting">
      <div className="christmas-greeting-copy"><p>{t.greeting}</p><span>{t.wish}</span></div>
      <div className="christmas-greeting-art" aria-hidden="true">
        <img src="/christmas-2026/evergreen.webp" width="495" height="680" loading="lazy" alt="" />
        <img src="/christmas-2026/citrus-garland.webp" width="960" height="640" loading="lazy" alt="" />
      </div>
    </div>
  );
}
