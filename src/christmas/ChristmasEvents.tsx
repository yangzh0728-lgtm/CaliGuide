import { christmasEventCopy } from './christmasEventCopy';
export { christmasEventCopy } from './christmasEventCopy';
import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { LanguageCode } from '../i18n/translations';
import { dailyLocalDate, type DailyRegion } from '../lib/dailyResources';

type Activity = 'markets' | 'skating' | 'lights';
interface Outing {
  title: string;
  venue: string;
  region: DailyRegion;
  activity: Activity;
  start: string;
  end: string;
  url: string;
  photo?: {
    file: string;
    caption: Record<LanguageCode, string>;
    year: number;
    credit: string;
    source: string;
    license?: [string, string];
  };
  detail: Record<LanguageCode, string>;
}

const outings: Outing[] = [
  {
    title:'December Nights', venue:'Balboa Park · San Diego', region:'san-diego', activity:'markets',
    photo: {
      file: 'december-nights', year: 2015, credit: 'Roman Eugeniusz',
      caption: { en: 'Balboa Park lit up for December Nights', es: 'Balboa Park iluminado para December Nights', 'zh-CN': '十二月之夜的巴尔博亚公园', 'zh-TW': '十二月之夜的巴爾博亞公園', yue: '十二月之夜嘅巴爾博亞公園' },
      source: 'https://commons.wikimedia.org/wiki/File:Balboa_Park,_San_Diego,_CA,_USA_-_panoramio_(248).jpg',
      license: ['CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/'],
    },
    start:'2026-12-04', end:'2026-12-05', url:'https://www.sandiego.gov/december-nights',
    detail:{en:'Free park festival with music and a tree lighting. Friday 4–10 pm and Saturday noon–10 pm.', es:'Festival gratuito con música y encendido del árbol. Viernes de 16 a 22 h y sábado de 12 a 22 h.', 'zh-CN':'免费公园庆典，有音乐表演和圣诞树亮灯仪式。周五 16:00–22:00，周六 12:00–22:00。','zh-TW':'免費公園慶典，有音樂演出及聖誕樹點燈。週五 16:00–22:00，週六 12:00–22:00。', yue:'免費入場，有音樂表演同聖誕樹亮燈。星期五 16:00–22:00，星期六 12:00–22:00。'},
  },
  {
    title:'Rockin’ Around the Christmas Tree', venue:'The Original Farmers Market · Los Angeles', region:'los-angeles', activity:'markets',
    start:'2026-12-12', end:'2026-12-12', url:'https://farmersmarketla.com/events/rockin-around-the-christmas-tree-2026',
    detail:{en:'From 6–9 pm, catch live music and dance, make holiday crafts, and stop for hot cider at the market next to The Grove.',es:'De 18 a 21 h, disfruta de música, baile, manualidades y sidra caliente en el mercado junto a The Grove.', 'zh-CN':'18:00–21:00，到 The Grove 旁的农夫市场听现场音乐、看舞蹈、做手工，喝杯热苹果饮。','zh-TW':'18:00–21:00，到 The Grove 旁的農夫市集聽音樂、看舞蹈、做手作，喝杯熱蘋果飲。', yue:'18:00–21:00，去 The Grove 隔籬嘅農夫市集聽歌、睇跳舞、整手作，再飲杯熱蘋果飲。'},
  },
  {
    title:'Fort Mason Night Market', venue:'Gateway Pavilion, Fort Mason Center · San Francisco', region:'bay-area', activity:'markets',
    start:'2026-12-18', end:'2026-12-18', url:'https://www.westcoastcraft.com/attendee-calendar/fort-mason-night-market-may-mgwbf-mwf3z-9b9zk-kard7',
    detail:{en:'Browse handmade gifts and meet artists inside the Gateway Pavilion. Free entry, 5–10 pm.',es:'Mercado cubierto de artistas con artesanías y regalos. Entrada gratuita de 17 a 22 h.', 'zh-CN':'室内艺术家夜市，有手工艺品和节日礼物。17:00–22:00，免费入场。','zh-TW':'室內藝術家夜市，有手工藝品和節日禮物。17:00–22:00，免費入場。',yue:'室內藝術夜市，有手作同節日禮物。17:00–22:00，免費入場。'},
  },
  {
    title:'Nightly Snowfall at The Grove', venue:'189 The Grove Drive · Los Angeles', region:'los-angeles', activity:'lights',
    photo: {
      file: 'grove-tree', year: 2009, credit: 'Prayitno',
      caption: { en: 'The Christmas tree at The Grove', es: 'El árbol de Navidad de The Grove', 'zh-CN': 'The Grove 的圣诞树', 'zh-TW': 'The Grove 的聖誕樹', yue: 'The Grove 嘅聖誕樹' },
      source: 'https://commons.wikimedia.org/wiki/File:Christmas_Tree_at_the_Grove_(4159122936).jpg',
      license: ['CC BY 2.0', 'https://creativecommons.org/licenses/by/2.0/'],
    },
    start:'2026-11-17', end:'2026-12-31', url:'https://thegrovela.com/events/nightly-snowfall-2/',
    detail:{en:'See the holiday decorations and catch the evening snowfall show at 6 or 8 pm.',es:'Pasea entre los adornos y ve el espectáculo de nieve a las 18 o a las 20 h.', 'zh-CN':'逛节日灯景，看每晚 18:00 或 20:00 的飘雪表演。','zh-TW':'逛節日燈景，欣賞每晚 18:00 或 20:00 的飄雪秀。',yue:'行吓聖誕燈飾，夜晚六點或者八點睇飄雪表演。'},
  },
  {
    title:'Skating by the Sea', venue:'Hotel del Coronado, 1500 Orange Avenue · Coronado', region:'san-diego', activity:'skating',
    photo: {
      file: 'coronado-rink', year: 2017, credit: 'MarkValen',
      caption: { en: 'Evening skating at Hotel del Coronado', es: 'Patinaje nocturno en el Hotel del Coronado', 'zh-CN': '科罗纳多酒店的夜间滑冰场', 'zh-TW': '科羅納多飯店的夜間溜冰場', yue: '科羅納多酒店嘅夜間溜冰場' },
      source: 'https://commons.wikimedia.org/wiki/File:Ice_skating_at_Hotel_Del_Coronado.jpg',
      license: ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'],
    },
    start:'2026-11-20', end:'2027-01-03', url:'https://www.hoteldel.com/events/skating-by-the-sea/',
    detail:{en:'Book a 90-minute session at the beachfront rink. Skate rental is included. Hours and prices vary by session.',es:'Reserva 90 minutos en la pista frente al mar. Incluye patines. El horario y el precio varían según la sesión.', 'zh-CN':'预约 90 分钟的海滨滑冰体验，票价含冰鞋租用。开放时间和价格依场次而定。','zh-TW':'預約 90 分鐘的海濱溜冰體驗，票價含冰鞋租借。開放時間和價格依場次而定。',yue:'預約 90 分鐘嘅海邊溜冰時段，包租冰鞋。時間同價錢視乎場次。'},
  },
  {
    title:'Union Square Holiday Ice Rink', venue:'Union Square · San Francisco', region:'bay-area', activity:'skating',
    photo: {
      file: 'union-square-rink', year: 2022, credit: 'Kylelovesyou',
      caption: { en: 'Skaters beside the Union Square tree', es: 'Patinadores junto al árbol de Union Square', 'zh-CN': '联合广场圣诞树旁的滑冰者', 'zh-TW': '聯合廣場聖誕樹旁的溜冰者', yue: '聯合廣場聖誕樹旁邊嘅溜冰人士' },
      source: 'https://commons.wikimedia.org/wiki/File:Union_Square,_San_Francisco_ice_rink_during_December_2022.jpg',
      license: ['CC0', 'https://creativecommons.org/publicdomain/zero/1.0/'],
    },
    start:'2026-11-04', end:'2027-01-18', url:'https://unionsquareicerink.com/union-square-ice-skating/',
    detail:{en:'One-hour outdoor sessions. Standard admission is $22, or $17 for children eight and under, including skates.',es:'Sesiones al aire libre de una hora. Entrada general de $22, o $17 para menores de nueve años, con patines incluidos.','zh-CN':'户外冰场每场一小时。普通票 22 美元，8 岁及以下儿童 17 美元，含冰鞋。','zh-TW':'戶外冰場每場一小時。一般票 22 美元，8 歲以下（含）兒童 17 美元，含冰鞋。',yue:'室外冰場每節一個鐘。普通票 22 美元，8 歲或以下小朋友 17 美元，包冰鞋。'},
  },
  {
    title: "Craft Contemporary Makers Market",
    venue: "Craft Contemporary · Los Angeles",
    region: "los-angeles",
    activity: "markets",
    start: "2026-12-04",
    end: "2026-12-06",
    url: "https://www.craftcontemporary.org/makersmarket2026/",
    detail: {
      "en": "Friday’s ticketed preview runs 6–9 pm. Shop the museum courtyard Saturday or Sunday, 11 am–5 pm. Sunday admission is pay what you wish.",
      "es": "La vista previa del viernes requiere entrada y es de 18 a 21 h. El mercado del patio abre sábado y domingo de 11 a 17 h. El domingo eliges cuánto pagar.",
      "zh-CN": "周五 18:00–21:00 为购票预览。周六和周日 11:00–17:00 可逛博物馆庭院市集，周日门票金额自定。",
      "zh-TW": "週五 18:00–21:00 為售票預展。週六及週日 11:00–17:00 可逛博物館庭院市集，週日門票金額自訂。",
      "yue": "星期五 18:00–21:00 係售票預展。星期六、日 11:00–17:00 可以行博物館庭院市集，星期日入場費隨心畀。",
    },
  },
  {
    title: "Downtown Burbank Winter Arts Festival",
    venue: "San Fernando Boulevard · Burbank",
    region: "los-angeles",
    activity: "markets",
    start: "2026-12-12",
    end: "2026-12-13",
    url: "https://www.jackalopeartfair.com/burbank",
    detail: {
      "en": "Browse handmade gifts from local artists between Magnolia Boulevard and Angeleno Avenue. Free entry, 11 am–5 pm both days.",
      "es": "Encuentra regalos hechos a mano entre Magnolia Boulevard y Angeleno Avenue. Entrada gratuita ambos días, de 11 a 17 h.",
      "zh-CN": "在 Magnolia Boulevard 与 Angeleno Avenue 之间选购本地艺术家的手工礼物。两天均为 11:00–17:00，免费入场。",
      "zh-TW": "在 Magnolia Boulevard 與 Angeleno Avenue 之間選購在地藝術家的手作禮物。兩天皆為 11:00–17:00，免費入場。",
      "yue": "喺 Magnolia Boulevard 同 Angeleno Avenue 之間揀本地手作禮物。兩日都係 11:00–17:00，免費入場。",
    },
  },
  {
    title: "Unique Markets Holiday Market",
    venue: "Cooper Design Space · Downtown Los Angeles",
    region: "los-angeles",
    activity: "markets",
    start: "2026-12-12",
    end: "2026-12-13",
    url: "https://www.uniquemarkets.com/",
    detail: {
      "en": "Meet independent sellers in the Cooper Design Space penthouse for the final Unique Markets weekend. Open 10 am–4 pm both days.",
      "es": "Conoce a vendedores independientes en el último fin de semana de Unique Markets, en la última planta de Cooper Design Space. Ambos días de 10 a 16 h.",
      "zh-CN": "在 Cooper Design Space 顶层逛 Unique Markets 最后一届市集，认识独立商家。两天均为 10:00–16:00。",
      "zh-TW": "到 Cooper Design Space 頂樓逛最後一屆 Unique Markets，認識獨立商家。兩天皆為 10:00–16:00。",
      "yue": "去 Cooper Design Space 頂樓行最後一屆 Unique Markets，認識獨立小店。兩日都係 10:00–16:00。",
    },
  },
  {
    title: "Marina del Rey Holiday Boat Parade",
    venue: "Burton Chace Park · Marina del Rey",
    region: "los-angeles",
    activity: "lights",
    start: "2026-12-12",
    end: "2026-12-12",
    url: "https://mdrboatparade.org/parade-event/parade-schedule/",
    detail: {
      "en": "Watch from the waterfront. The light show begins at 5:45 pm, followed by the illuminated boat parade from 6–8 pm.",
      "es": "Mira desde el paseo marítimo. El espectáculo de luces comienza a las 17:45 y el desfile de barcos iluminados va de 18 a 20 h.",
      "zh-CN": "在海滨公园观看灯光秀和花船巡游。17:45 开始灯光秀，18:00–20:00 为亮灯船队巡游。",
      "zh-TW": "在濱水公園看燈光秀與花船遊行。17:45 開始燈光秀，18:00–20:00 為燈船遊行。",
      "yue": "喺海旁睇燈光表演同花船巡遊。17:45 開始燈光表演，18:00–20:00 到亮燈船隊出場。",
    },
  },
  {
    title: "LA Kings Holiday Ice Festival",
    venue: "L.A. LIVE · Downtown Los Angeles",
    region: "los-angeles",
    activity: "skating",
    start: "2026-11-27",
    end: "2027-01-03",
    url: "https://www.lalive.com/events/detail/holiday-ice-26-27",
    detail: {
      "en": "Outdoor skating runs through Jan 3. The holiday village ends Dec 30. The venue announced a weather closure for Dec 1. Check your session before heading out.",
      "es": "La pista abre hasta el 3 de enero y la aldea navideña hasta el 30 de diciembre. El recinto anunció un cierre por mal tiempo el 1 de diciembre. Consulta tu sesión antes de salir.",
      "zh-CN": "露天冰场开至 1 月 3 日，圣诞市集开至 12 月 30 日。场馆公告 12 月 1 日因天气关闭，出发前请确认场次。",
      "zh-TW": "露天冰場開至 1 月 3 日，聖誕市集開至 12 月 30 日。場館公告 12 月 1 日因天候關閉，出發前請確認場次。",
      "yue": "露天冰場開到 1 月 3 日，聖誕市集開到 12 月 30 日。場館公布 12 月 1 日因天氣暫停，出發前記得查場次。",
    },
  },
  {
    title: "Pershing Square Holiday Ice Skating Rink",
    venue: "532 S Olive Street · Downtown Los Angeles",
    region: "los-angeles",
    activity: "skating",
    start: "2026-11-12",
    end: "2027-01-03",
    url: "https://holidayicerinkdowntownla.com/ice-skating-downtown-la/",
    detail: {
      "en": "Skate outdoors in one-hour sessions that start every 90 minutes. The rink lists extended noon–10 pm hours for the Dec 21–Jan 3 holiday break.",
      "es": "Las sesiones al aire libre duran una hora y comienzan cada 90 minutos. Del 21 de diciembre al 3 de enero, la pista abre de 12 a 22 h.",
      "zh-CN": "露天冰场每场一小时，每隔 90 分钟开场。12 月 21 日至 1 月 3 日的假期开放时间为 12:00–22:00。",
      "zh-TW": "露天冰場每場一小時，每隔 90 分鐘開場。12 月 21 日至 1 月 3 日假期開放時間為 12:00–22:00。",
      "yue": "露天冰場每節一個鐘，每隔 90 分鐘開場。12 月 21 日至 1 月 3 日假期開放時間係 12:00–22:00。",
    },
  },
  {
    title: "Enchanted Forest of Light",
    venue: "Descanso Gardens · La Cañada Flintridge",
    region: "los-angeles",
    activity: "lights",
    start: "2026-11-22",
    end: "2027-01-09",
    url: "https://www.descansogardens.org/enchanted-faqs/",
    detail: {
      "en": "Explore the garden after dark, 5:30–10 pm. Choose a date and entry time when booking. Closed Thanksgiving and Christmas Day.",
      "es": "Recorre el jardín iluminado de 17:30 a 22 h. Elige fecha y hora al reservar. Cierra el Día de Acción de Gracias y el de Navidad.",
      "zh-CN": "17:30–22:00 可夜游灯光花园。订票时选择日期和入场时间，感恩节和圣诞节当天闭园。",
      "zh-TW": "17:30–22:00 可夜遊燈光花園。購票時選擇日期及入場時間，感恩節及聖誕節當日休園。",
      "yue": "17:30–22:00 可以夜遊燈光花園。買飛時揀日期同入場時間，感恩節同聖誕節正日休園。",
    },
  },
  {
    title: "L.A. Zoo Lights",
    photo: {
      file: 'la-zoo-lights', year: 2025, credit: 'The Mighty Shop / L.A. Zoo',
      caption: { en: 'Sumatran tiger lanterns at L.A. Zoo Lights', es: 'Tigres de Sumatra iluminados en L.A. Zoo Lights', 'zh-CN': '洛杉矶动物园灯展的苏门答腊虎花灯', 'zh-TW': '洛杉磯動物園燈展的蘇門答臘虎花燈', yue: '洛杉磯動物園燈展嘅蘇門答臘虎花燈' },
      source: 'https://drive.google.com/file/d/1TBYJgAviIrsDZSqkXOFsp3Pfa2UBYghY/view',
    },
    venue: "Los Angeles Zoo · Griffith Park",
    region: "los-angeles",
    activity: "lights",
    start: "2026-11-20",
    end: "2027-01-10",
    url: "https://lazoo.org/plan-your-visit/special-experiences/zoolights/",
    detail: {
      "en": "Walk past illuminated animals and interactive projections on select evenings. Check the ticket calendar first. The show is closed Dec 1, 24, 25 and 31, among other dates.",
      "es": "Recorre figuras de animales iluminadas y proyecciones interactivas en noches seleccionadas. Consulta el calendario: cierra el 1, 24, 25 y 31 de diciembre, entre otras fechas.",
      "zh-CN": "在指定夜晚欣赏动物灯饰与互动投影。请先查售票日历，12 月 1、24、25、31 日等日期不开放。",
      "zh-TW": "指定夜晚可欣賞動物燈飾與互動投影。請先查看售票日曆，12 月 1、24、25、31 日等日期不開放。",
      "yue": "指定夜晚可以睇動物燈飾同互動投影。記得先查售票日曆，12 月 1、24、25、31 號等日子唔開。",
    },
  },
  {
    title: "Frost on 5th Ice Rink",
    venue: "1324 5th Street · Santa Monica",
    region: "los-angeles",
    activity: "skating",
    start: "2026-11-05",
    end: "2027-01-18",
    url: "https://www.downtownsm.com/holiday-happenings",
    detail: {
      "en": "Skate outdoors at Fifth Street and Arizona Avenue. Downtown Santa Monica lists daily skating through Jan 18 and links to the rink’s ticket calendar.",
      "es": "Patina al aire libre en la esquina de Fifth Street y Arizona Avenue. Hay sesiones diarias hasta el 18 de enero. Consulta los horarios en el calendario de entradas.",
      "zh-CN": "在 Fifth Street 与 Arizona Avenue 街角的露天冰场滑冰。每天开放至 1 月 18 日，具体场次可查售票日历。",
      "zh-TW": "在 Fifth Street 與 Arizona Avenue 街角的露天冰場溜冰。每日開放至 1 月 18 日，場次可查售票日曆。",
      "yue": "喺 Fifth Street 同 Arizona Avenue 街角嘅露天冰場溜冰。每日開到 1 月 18 日，場次可以睇售票日曆。",
    },
  },
];

export function getChristmasEvents(region: DailyRegion | 'all', activity: Activity | 'all', today: string) {
  return outings.filter(event => event.end >= today && (region === 'all' || event.region === region) && (activity === 'all' || event.activity === activity));
}

export function ChristmasEvents({ language, region, today = dailyLocalDate(new Date()), activity: selected, onActivityChange }: {
  language: LanguageCode; region: DailyRegion | 'all'; today?: string;
  activity?: Activity | 'all'; onActivityChange?: (value: Activity | 'all') => void;
}) {
  const [localActivity, setLocalActivity] = useState<Activity | 'all'>('all');
  const activity = selected ?? localActivity;
  const setActivity = onActivityChange ?? setLocalActivity;
  const copy = christmasEventCopy[language];
  const events = getChristmasEvents(region, activity, today);
  const dates = new Intl.DateTimeFormat(language, { month:'short', day:'numeric', year:'numeric', timeZone:'UTC' });
  return (
    <section className="christmas-outings" aria-label={copy.tab}>
      <div className="outing-filters" role="group" aria-label={copy.tab}>
        {(['all','markets','skating','lights'] as const).map(key => <button key={key} type="button" aria-pressed={key === activity} onClick={() => setActivity(key)}>{copy[key]}</button>)}
      </div>
      <div className="outing-list">
        {events.map(event => (
          <article key={event.url} className="outing">
            <div className="outing-when">
              <small>{copy[event.activity]}</small>
              <p className="outing-date">{dates.formatRange(new Date(event.start), new Date(event.end))}</p>
            </div>
            <div className="outing-info">
              <h3 lang="en">{event.title}</h3>
              <p className="outing-venue">{event.venue}</p>
              <p>{event.detail[language]}</p>
              <a href={event.url} target="_blank" rel="noopener noreferrer">{copy.source} <ArrowUpRight size={15} aria-hidden="true" /></a>
            </div>
            {event.photo && (
              <figure className="outing-photo">
                <img src={'/christmas-2026/' + event.photo.file + '.webp'} loading="lazy" decoding="async" alt="" />
                <figcaption>
                  {event.photo.caption[language]} ({event.photo.year})
                  <span><a href={event.photo.source} target="_blank" rel="noopener noreferrer">{event.photo.credit}</a>
                    {event.photo.license && <> · <a href={event.photo.license[1]} target="_blank" rel="noopener noreferrer">{event.photo.license[0]}</a></>}
                  </span>
                </figcaption>
              </figure>
            )}
          </article>
        ))}
      </div>
      {!events.length && <p role="status">{copy.empty}</p>}
    </section>
  );
}
