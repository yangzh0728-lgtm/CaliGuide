import { dailyLocalDate } from '../../src/lib/dailyResources';
import { cards, losAngelesTime, resource } from './events';
import { plainText } from './html';
import type { Resource, Region } from './model';

export const marketUrls = {
  la:'https://ccfm.com/locations/',
  claremont:'https://www.claremontforum.org/farmers-artisans-market',
  sf:'https://foodwise.org/markets/ferry-plaza-farmers-market/',
  sd:'https://sandiegomarkets.com/markets',
};
const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const closed=/\b(?:closed|cancell?ed|postponed|suspended|temporarily relocated)\b/i;
const normalized=(body:string)=>plainText(body).replace(/\s+/g,' ');

// Publish one next occurrence per location and weekday. Never duplicate a weekly listing across months.
function nextMarket(now:Date, id:string,region:Region,url:string,title:string,venue:string,
  day:number, start:string, end:string, exceptions:string[]=[]):Resource {
  const localDay=new Date(dailyLocalDate(now)+'T00:00:00Z');
  localDay.setUTCDate(localDay.getUTCDate()+(day-localDay.getUTCDay()+7)%7);
  for(let i=0;i<5;i++,localDay.setUTCDate(localDay.getUTCDate()+7)){
    const date=localDay.toISOString().slice(0,10);
    if(exceptions.includes(date))continue;
    const startsAt=losAngelesTime(date,start), endsAt=losAngelesTime(date,end);
    if(Date.parse(endsAt)<=now.getTime())continue;
    const row=resource(id,url,title,{date,startsAt,endsAt,timeLabel:'',venue,
      audiences:['unspecified'],ageLabel:'',priceKind:'unknown',priceLabel:'',
      booking:'unknown',status:'scheduled'},region);
    row.sourceRecordId+='#'+title;
    row.conditions='按主办方每周公布的时段推算下一场。节假日或天气可能影响开市，出发前请查看原始公告。现场购物另付费。';
    row.warnings.push('weekly_schedule');
    row.evidence='Next occurrence calculated from the published weekly schedule, not confirmed for this specific date.';
    return row;
  }
  throw new Error('No upcoming market day in the published schedule');
}

function hour(value:string){
  const match=value.match(/^(\d{1,2})(?::([0-5]\d))?\s*(am|pm)$/i);
  if(!match || +match[1]<1 || +match[1]>12)throw new Error('Invalid market hours');
  return String(+match[1]%12+(match[3].toLowerCase()==='pm'?12:0)).padStart(2,'0')+':'+(match[2]??'00');
}
export async function parseCcfm(body:string,now=new Date()):Promise<Resource[]>{
  const rows=await cards(body.replace(/<br\s*\/?>/gi,'\n'),'.et_pb_blurb_container',{
    title:{selector:'h4'},details:{selector:'.et_pb_blurb_description'},
  });
  const events:Resource[]=[];
  for(const {title,details} of rows){
    if(!title?.endsWith('Farmers Market') || !details || closed.test(title+' '+details))continue;
    const match=details.replace(/\s+/g,' ').match(/^(.+?\bCA \d{5})\s+(.+)$/);
    if(!match || !/\b(?:Los Angeles|Woodland Hills|Calabasas|Downey|La Canada|Monrovia|Porter Ranch|Westlake Village|Palmdale),? CA \d{5}$/.test(match[1]))continue;
    const hours=match[2].split('*')[0];
    const day=weekdays.findIndex(d=>new RegExp('\\b'+d+'s?\\b','i').test(hours));
    const range=hours.match(/(\d{1,2}(?::\d{2})?\s*[ap]m)\s*[-–]\s*(\d{1,2}(?::\d{2})?\s*[ap]m)/i);
    if(day<0 || !range || /winter|summer|season|april|october/i.test(hours))continue;
    const url=title==='Calabasas Farmers Market'?'https://ccfm.com/calabasas-farmers-market/':marketUrls.la;
    events.push(nextMarket(now,'ccfm-events','los-angeles',url,title,match[1],day,hour(range[1]),hour(range[2])));
  }
  return events;
}

export async function parseClaremontMarket(body:string,now=new Date()){
  const text=normalized(body);
  const match=text.match(/Claremont Farmers & Artisans Market Sundays \| (\d{1,2}(?::\d{2})? [AP]M) to (\d{1,2}(?::\d{2})? [AP]M) \| Rain or Shine Location: (Harvard Avenue \(between 1st St & Bonita Ave\))/i);
  if(!match || closed.test(text))throw new Error('Claremont Forum schedule changed or closure announced');
  return [nextMarket(now,'claremont-market-events','los-angeles',marketUrls.claremont,
    'Claremont Farmers & Artisans Market',match[3]+', Claremont, CA',0,hour(match[1]),hour(match[2]))];
}

export async function parseFoodwiseMarkets(body:string,now=new Date()){
  const text=normalized(body);
  if(!/Ferry Plaza Farmers Market Sat 8 am [–-] 2 pm, Tue & Thu 10 am [–-] 2 pm 1 Ferry Building, San Francisco Alemany Farmers Market Sat 7 am [–-] 2 pm 100 Alemany Blvd\., San Francisco/i.test(text) || closed.test(text))
    throw new Error('Foodwise schedule changed or closure announced');
  // https://foodwise.org/articles/farmers-market-winter-holiday-guide/
  const exceptions=['2026-12-24','2026-12-31'];
  return [
    ...[2,4,6].map(day=>nextMarket(now,'foodwise-market-events','bay-area',marketUrls.sf,
      'Ferry Plaza Farmers Market · '+weekdays[day],'1 Ferry Building, San Francisco, CA',day,day===6?'08:00':'10:00','14:00',exceptions)),
    nextMarket(now,'foodwise-market-events','bay-area',marketUrls.sf,'Alemany Farmers Market','100 Alemany Blvd., San Francisco, CA',6,'07:00','14:00'),
  ];
}

export async function parseSdMarkets(body:string,now=new Date()){
  const text=normalized(body);
  if(!/WEDNESDAYS,\s*9:30 am to 1:30 pm West Date Street from Kettner to State Wednesday Vendors SATURDAYS,\s*8:00 am to 2:00 pm West Date Street from west of Kettner Blvd to Front St Saturday Vendors Chula Vista Farmers Market SUNDAYS,\s*10 am to 2 pm 300 Park Way/i.test(text) || closed.test(text))
    throw new Error('San Diego Markets schedule changed or closure announced');
  const market=(title:string,venue:string,day:number,start:string,end:string)=>nextMarket(now,'sd-market-events','san-diego',marketUrls.sd,title,venue,day,start,end);
  return [
    market('Little Italy Mercato Farmers Market · Wednesday','West Date St, Kettner to State, San Diego, CA',3,'09:30','13:30'),
    market('Little Italy Mercato Farmers Market · Saturday','West Date St, Kettner to Front St, San Diego, CA',6,'08:00','14:00'),
    market('Chula Vista Farmers Market','300 Park Way, Chula Vista, CA',0,'10:00','14:00'),
  ];
}
