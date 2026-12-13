import { dailyLocalDate, type DailyEvent } from '../../src/lib/dailyResources';
import { losAngelesTime, resource, type EventContext } from './events';
import { plainText, select } from './html';
import type { Resource } from './model';

export const filoliHolidayCalendar = 'https://filoli.org/holidays';
const programs = new Set(['/whats-on/events/holiday-teas/', '/whats-on/events/flora-party-holiday-wreaths/']);
const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function clock(hour: string, minute: string | undefined, meridiem: string) {
  if (+hour < 1 || +hour > 12 || Number(minute ?? 0) > 59) throw new Error('Invalid Filoli time');
  return String(+hour % 12 + (meridiem === 'pm' ? 12 : 0)).padStart(2,'0') + ':' + (minute ?? '00');
}

async function programSessions(html: string, title: string, url: string): Promise<Resource[]> {
  const heading = (await select(html,'main h1'))[0]?.text;
  if (heading !== title) throw new Error('Filoli calendar and event titles disagree');
  const metadata = (await select(html,'main script[type="application/ld+json"]'))
    .map(node => JSON.parse(node.text)).filter(event => event['@type'] === 'Event' && event.name === title);
  const fields = (await select(html,'main ul.icon-list.strong li')).map(node => node.text);
  const [dates, ...terms] = fields;
  const price = terms.find(line => /^Tickets:\s*\$\d/i.test(line));
  if (!dates || !price || !metadata.length) throw new Error('Filoli schedule or admission terms missing');
  const visible = plainText(html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? '');
  const unavailable = /\bcancell?ed\b/i.test(visible) ? 'cancelled' : /\b(?:sold out|fully booked)\b/i.test(visible) ? 'sold_out' : null;
  const lines = dates.split('\n').map(s => s.trim()).filter(s => s && s !== 'More dates');
  if (lines.length !== metadata.length) throw new Error('Filoli visible and structured session counts differ');

  return lines.map((line, index) => {
    const match = /^(\w{3}) (\d{1,2})(?:st|nd|rd|th)? (\d{4}): (\d{1,2})(?::(\d{2}))?(am|pm)\s*[-–]\s*(\d{1,2})(?::(\d{2}))?(am|pm)$/i.exec(line);
    if (!match) throw new Error('Unrecognized Filoli session: ' + line);
    const [, month, day, year, h1, m1, ap1, h2, m2, ap2] = match;
    const date = [year,String(months.indexOf(month)+1).padStart(2,'0'),day.padStart(2,'0')].join('-');
    const meta = metadata[index];
    const address = meta.location?.address;
    if (meta.startDate?.slice(0,10) !== date || meta.endDate?.slice(0,10) !== date || address?.addressLocality !== 'Woodside, CA' || !address.streetAddress)
      throw new Error('Filoli session date or venue conflicts with calendar');
    const startsAt = losAngelesTime(date,clock(h1,m1,ap1.toLowerCase()));
    const endsAt = losAngelesTime(date,clock(h2,m2,ap2.toLowerCase()));
    if (Date.parse(endsAt) <= Date.parse(startsAt) || dailyLocalDate(new Date(startsAt)) !== date) throw new Error('Invalid Filoli session range');
    const event: DailyEvent = { date, startsAt, endsAt, timeLabel:line, venue:'Filoli · '+address.streetAddress+', '+address.addressLocality,
      priceKind:'paid', priceLabel:price, booking:'required', audiences:['unspecified'], ageLabel:'来源未注明适合年龄',
      status:unavailable ?? (meta.eventStatus === 'https://schema.org/EventScheduled' ? 'scheduled' : 'cancelled') };
    const row = resource('filoli-holiday-events',url,title,event,'bay-area');
    row.sourceRecordId = url+'#'+startsAt;
    row.conditions += '\n'+terms.filter(term => term !== price).join('\n');
    return row;
  });
}

export async function parseFiloliHolidays(body: string, context?: EventContext): Promise<Resource[]> {
  if (!context || !(await select(body,'main h1, main h2')).some(n => n.text === 'Holidays at Filoli'))
    throw new Error('Filoli holiday calendar missing');
  const links = await select(body,'h3[data-hm-section="panel-title"] a');
  const seen = new Set<string>();
  const rows: Resource[] = [];
  for (const link of links) {
    if (!link.text || !link.attrs.href || !programs.has(link.attrs.href) || seen.has(link.attrs.href)) continue;
    seen.add(link.attrs.href);
    const url = new URL(link.attrs.href,filoliHolidayCalendar).href;
    rows.push(...await programSessions((await context.get(url)).body,link.text,url));
  }
  return rows;
}
