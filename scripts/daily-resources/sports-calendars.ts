import { cards, resource } from './events';
import type { Resource, Region } from './model';

export const sportsUrls = {
  juniors: 'https://usabadminton.org/athletes/juniors/junior-tournament-schedule/',
  la: 'https://www.abetterworldrunning.com/calendar-best-running-races',
  bay: 'https://brazenracing.com/races/calendar/',
  sd: 'https://www.sandiegorunningco.com/sdrc-events/',
};

const unavailable = /\b(?:cancell?ed|postponed|sold out|registration closed|waitlist|virtual|results)\b/i;
const months = 'January February March April May June July August September October November December'.split(' ');
function iso(year:string, month:string, day:string) {
  return [year.length===2 ? '20'+year : year, month.padStart(2,'0'), day.padStart(2,'0')].join('-');
}
function officialLink(href:string, calendar:string) {
  if (!href) return false;
  const url = new URL(href, calendar);
  return url.origin===new URL(calendar).origin && !url.username && !url.password && url.pathname!=='/' && url.href!==calendar;
}

// Some calendars include a second copy of the same event for mobile layouts.
function uniqueRaces(events:Resource[]){
  const unique=new Map<string,Resource>();
  for(const event of events){
    const previous=unique.get(event.sourceRecordId);
    if(previous && previous.address!==event.address)throw new Error('Conflicting race venues');
    unique.set(event.sourceRecordId,event);
  }
  return [...unique.values()];
}

function sport(id:string, region:Region, url:string, title:string, venue:string, date:string, endDate?:string) {
  const junior = id==='usab-junior-events';
  const row = resource(id,url,title,{
    date, ...(endDate ? {endDate} : {}), startsAt:null, endsAt:null, timeLabel:'',
    venue, audiences:['unspecified'], ageLabel:'', priceKind:'unknown', priceLabel:'',
    booking:junior?'unknown':'required', status:'scheduled',
  },region);
  row.sourceRecordId += '#'+title;
  row.conditions = junior
    ? '美国羽协青少年暂定赛程。参赛资格、报名期限和观众入场规定请向主办方确认。'
    : '参赛须报名。组别、年龄限制、费用、剩余名额和起跑时间请查看主办方赛事页。';
  return row;
}

export async function parseJuniorBadminton(body:string):Promise<Resource[]> {
  const rows = await cards(body,'table tr',{
    dates:{selector:'td:nth-child(1)'}, title:{selector:'td:nth-child(2)'},
    venue:{selector:'td:nth-child(4)'}, details:{selector:'td:nth-child(6)'},
  });
  const events:Resource[]=[];
  for (const row of rows) {
    const m=row.dates?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\s*[-–—]\s*(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
    if(!m || !row.title || !row.venue || unavailable.test(Object.values(row).join(' ')))continue;
    const city=row.venue.match(/\(([^(),]+),\s*CA\)/i)?.[1];
    const region=city==='San Diego'?'san-diego':
      /^(El Monte|Pomona|Arcadia|Los Angeles|Baldwin Park|City of Industry)$/.test(city??'')?'los-angeles':
      /^(Fremont|Milpitas|San Jose|Burlingame|Dublin|Hayward|South San Francisco|Union City)$/.test(city??'')?'bay-area':null;
    if(region)events.push(sport('usab-junior-events',region,sportsUrls.juniors,
      'Junior Badminton · '+row.title,row.venue,iso(m[3],m[1],m[2]),iso(m[6],m[4],m[5])));
  }
  return events;
}

export async function parseLaRaces(body:string):Promise<Resource[]> {
  const rows=await cards(body,'li',{label:{selector:'h6'},url:{selector:'h6 a',attr:'href'}});
  const events:Resource[]=[];
  for(const {label,url} of rows){
    if(!label || unavailable.test(label) || !officialLink(url,sportsUrls.la))continue;
    // The calendar spans two years. Require the date in the link to agree with the visible month/day.
    const m=label.replace(/&middot;/g,'·').match(/^(.+?)\s+(?:·\s+)?([A-Za-z]+) (\d{1,2})\s+·\s+(Griffith Park|Long Beach|Van Nuys|Sylmar|Valencia|Whittier Narrows)$/);
    const slug=new URL(url,sportsUrls.la).pathname.match(/-(\d{1,2})-(\d{1,2})-(\d{2})(?:-|\/?$)/);
    if(!m || !slug || months[Number(slug[1])-1]!==m[2] || Number(slug[2])!==Number(m[3]))continue;
    events.push(sport('abwr-events','los-angeles',new URL(url,sportsUrls.la).href,'Road Race · '+m[1],m[4]+', CA',iso(slug[3],slug[1],slug[2])));
  }
  return events;
}

export async function parseBayRaces(body:string):Promise<Resource[]> {
  const rows=await cards(body,'.eventon_list_event',{
    title:{selector:'.evo_event_schema > span[itemprop=name]'},url:{selector:'[itemprop=url]',attr:'href'},
    start:{selector:'[itemprop=startDate]',attr:'content'},status:{selector:'[itemprop=eventStatus]',attr:'content'},
    address:{selector:'[itemprop=streetAddress]'},distances:{selector:'em[data-tagid]'},info:{selector:'.evcal_desc'},
  });
  const events:Resource[]=[];
  for(const r of rows){
    const m=r.start?.match(/^(\d{4})-(\d{1,2})-(\d{1,2})T/);
    if(!m || !r.title || r.status!=='on-schedule' || unavailable.test(r.title+' '+r.info) || !officialLink(r.url,sportsUrls.bay) || r.url.includes('/results/'))continue;
    if(!/\b(?:Saratoga|Castro Valley|Fremont|San Leandro|Richmond|Walnut Creek|Pinole|San Ramon|Concord|Brentwood),\s*CA\b/i.test(r.address))continue;
    const distances=r.distances?.replace(/\s+/g,' ');
    events.push(sport('brazen-events','bay-area',new URL(r.url,sportsUrls.bay).href,
      'Running Race · '+r.title+(distances?' · '+distances:''),r.address,iso(m[1],m[2],m[3])));
  }
  return uniqueRaces(events);
}

export async function parseSanDiegoRaces(body:string):Promise<Resource[]> {
  const rows=await cards(body,'.event-cta-tile',{
    title:{selector:'.event-title'},url:{selector:'.event-tile-content-col a',attr:'href'},
    date:{selector:'.meta-info-row span:first-child'},venue:{selector:'.meta-info-row span:nth-child(3)'},
    action:{selector:'.event-tile-link-col .button'},
  });
  const events:Resource[]=[];
  for(const r of rows){
    const m=r.date?.match(/^([A-Za-z]+) (\d{1,2}),? (\d{4})$/);
    if(!m || !months.includes(m[1]) || !r.title || !r.venue || r.action!=='Register' || unavailable.test(r.title) || !officialLink(r.url,sportsUrls.sd))continue;
    events.push(sport('sdrc-events','san-diego',new URL(r.url,sportsUrls.sd).href,'Road Race · '+r.title,r.venue,iso(m[3],String(months.indexOf(m[1])+1),m[2])));
  }
  return uniqueRaces(events);
}
