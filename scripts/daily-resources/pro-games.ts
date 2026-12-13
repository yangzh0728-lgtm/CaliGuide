import {dailyLocalDate, type DailyRegion, type SportsLeague} from '../../src/lib/dailyResources';
import {cards,losAngelesTime,resource} from './events';
import type {Resource} from './model';
import type {Source} from './sources';

const unavailable=/\b(?:cancell?ed|postponed|sold out|rescheduled|TBD|TBA|time change pending)\b/i;
const months='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const pad=(n:number)=>String(n).padStart(2,'0');
const venues={
  lakers:['Los Angeles Lakers','Crypto.com Arena','Los Angeles','los-angeles'],
  clippers:['LA Clippers','Intuit Dome','Inglewood','los-angeles'],
  warriors:['Golden State Warriors','Chase Center','San Francisco','bay-area'],
  kings:['Los Angeles Kings','Crypto.com Arena','Los Angeles','los-angeles'],
  sharks:['San Jose Sharks','SAP Center','San Jose','bay-area'],
  lions:['San Jose Sea Lions','SAP Center','San Jose','bay-area'],
  gulls:['San Diego Gulls','Pechanga Arena','San Diego','san-diego'],
  rams:['Los Angeles Rams','SoFi Stadium','Inglewood','los-angeles'],
  chargers:['Los Angeles Chargers','SoFi Stadium','Inglewood','los-angeles'],
  niners:['San Francisco 49ers',"Levi's® Stadium",'Santa Clara','bay-area'],
} as const satisfies Record<string,readonly [string,string,string,DailyRegion]>;
type Team=keyof typeof venues;
export const gameUrls={
  lakers:'https://www.nba.com/lakers/schedule',
  clippers:'https://www.nba.com/clippers/schedule',
  kings:'https://www.cryptoarena.com/events/team/kings',
  sharks:'https://www.sapcenter.com/events/all',
  gulls:'https://www.sandiegogulls.com/games',
  rams:'https://www.therams.com/schedule/',
  chargers:'https://www.chargers.com/schedule/',
  niners:'https://www.49ers.com/schedule/',
};

function game(team:Team, league:SportsLeague, opponent:string, start:string, url:string, now:Date):Resource[] {
  const [home,arena,city,region]=venues[team];
  const time=Date.parse(start);
  if(!opponent || opponent===home || unavailable.test(opponent) || !Number.isFinite(time)
    || time<=now.getTime() || time>now.getTime()+60*86400000)return [];
  const date=dailyLocalDate(new Date(time));
  const row=resource('pro-'+(team==='lions'?'sharks':team)+'-events',url,
    league+' · '+home+' vs '+opponent,{
      league,date,startsAt:new Date(time).toISOString(),endsAt:null,timeLabel:'',
      venue:arena+', '+city+', CA',audiences:['unspecified'],ageLabel:'',
      priceKind:'unknown',priceLabel:'票价及余票请查看官方页面',booking:'unknown',status:'scheduled',
    },region);
  row.sourceRecordId=league+'-'+team+'-'+date;
  row.eligibility='现场观赛，入场年龄和购票要求以场馆规定为准。';
  row.conditions='主队列在前面。请在购票或出发前核对开赛时间、余票及场馆规定。';
  row.evidence='Official home schedule or venue listing. No ticket inventory checked.';
  return [row];
}

function localStart(year:string,month:string,day:string,hour:string){
  const m=hour?.match(/^(\d{1,2}):([0-5]\d)\s*(AM|PM)$/i);
  const n=months.indexOf(month.slice(0,3).toLowerCase())+1;
  if(!m || !n || +m[1]<1 || +m[1]>12)return '';
  const date=year+'-'+pad(n)+'-'+pad(+day);
  if(!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return '';
  return losAngelesTime(date,pad(+m[1]%12+(m[3].toUpperCase()==='PM'?12:0))+':'+m[2]);
}

// Only structured schedule metadata, never executable page scripts.
function structured(body:string){
  return Array.from(body.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi),
    m=>JSON.parse(m[1])).filter(Boolean);
}
interface Match {
  '@type':string; sport:string; name:string; startDate?:string; eventStatus?:string; url?:string;
  homeTeam?:{name:string}; awayTeam?:{name:string}; offers?:{availability?:string};
  location?:{name:string;address?:{addressLocality:string;addressRegion?:string}};
}
export async function parseLeagueSchedule(body:string,team:'lakers'|'clippers'|'rams'|'chargers'|'niners',now=new Date()){
  const nba=team==='lakers'||team==='clippers';
  const data=structured(body);
  const matches:Match[]=nba ? data.find(d=>d['@type']==='ItemList')?.itemListElement?.map((e:{item:Match})=>e.item) : data;
  const [home,venue,city]=venues[team];
  if(!matches?.some(r=>r?.['@type']==='SportsEvent' && (r.homeTeam?.name===home || r.awayTeam?.name===home)))
    throw new Error('Team schedule missing for '+home);
  const times=new Map<string,string>();
  if(!nba){
    for(const m of body.matchAll(/<div\b[^>]*\bid="([\w-]+)"[^>]*>\s*<div[^>]*data-gametime="(\d\d)\/(\d\d)\/(\d{4}) (\d\d:\d\d:\d\d) ([+-]\d\d:\d\d)"/g))
      times.set(m[1],m[4]+'-'+m[2]+'-'+m[3]+'T'+m[5]+m[6]);
    if(!times.size)throw new Error('NFL kickoff times missing');
  }
  const rows:Resource[]=[];
  for(const r of matches){
    if(r?.['@type']!=='SportsEvent'||r.homeTeam?.name!==home||!r.startDate||!r.awayTeam?.name
      || r.location?.name!==venue || r.location.address?.addressLocality!==city || unavailable.test(r.name)
      || (r.eventStatus && r.eventStatus!=='https://schema.org/EventScheduled')
      || /SoldOut|OutOfStock|Discontinued/i.test(r.offers?.availability??''))continue;
    if(nba){
      if(r.sport!=='Basketball'||r.location.address.addressRegion!=='CA'||!r.startDate.endsWith('Z')||!r.eventStatus)continue;
      rows.push(...game(team,'NBA',r.awayTeam.name,r.startDate,gameUrls[team],now));
    }else{
      if(r.sport!=='Football'||!r.url?.startsWith(gameUrls[team]+'#'))continue;
      // NFL embeds UTC without a suffix. Require a matching offset-bearing game card.
      const kickoff=times.get(r.url.split('#')[1]);
      if(!kickoff||Date.parse(kickoff)!==Date.parse(r.startDate.endsWith('Z')?r.startDate:r.startDate+'Z'))continue;
      rows.push(...game(team,'NFL',r.awayTeam.name,kickoff,r.url,now));
    }
  }
  return rows;
}

export async function parseHockeyArena(body:string,team:'kings'|'sharks',now=new Date()){
  const listings=await cards(body,'.eventItem',{
    title:{selector:'h3.title a'}, detail:{selector:'.tagline'},url:{selector:'h3.title a',attr:'href'},
    date:{selector:'.date .m-date__singleDate'},time:{selector:'.time .start'},buttons:{selector:'.buttons'},
  });
  if(!listings.some(r=>r.title && r.date && r.time))throw new Error('Arena listings missing');
  const rows:Resource[]=[];
  for(const r of listings){
    if(!r.url||unavailable.test(Object.values(r).join(' '))||r['data-sold-out']==='true')continue;
    const url=new URL(r.url,gameUrls[team]);
    if(url.origin!==new URL(gameUrls[team]).origin || url.username || url.password || !url.pathname.startsWith('/events/detail/'))continue;
    const date=r.date?.match(/^(\w+)\.?\s+(\d{1,2}),\s*(\d{4})$/);
    if(!date)continue;
    const start=localStart(date[3],date[1],date[2],r.time);
    const label=[r.title,r.detail].find(s=>s && /\bvs\.? /i.test(s));
    if(!label)continue;
    const kings=label.match(/^(.+?) vs\.? Los Angeles Kings$/i);
    const sharks=label.match(/^(?:San Jose )?Sharks vs\.? (.+)$/i);
    const lions=label.match(/^San Jose Sea Lions vs\.? (.+)$/i);
    if(team==='kings'&&kings)rows.push(...game('kings','NHL',kings[1],start,url.href,now));
    if(team==='sharks'&&sharks)rows.push(...game('sharks','NHL',sharks[1],start,url.href,now));
    if(team==='sharks'&&lions)rows.push(...game('lions','PWHL',lions[1],start,url.href,now));
  }
  return rows;
}

export async function parseGulls(body:string,now=new Date()){
  const sections=body.split(/<div\b[^>]*\bid="([A-Z][a-z]+20\d\d)"[^>]*>/);
  const rows:Resource[]=[];
  let recognized=false;
  for(let i=1;i<sections.length;i+=2){
    const month=sections[i].slice(0,3),year=sections[i].slice(-4);
    const games=await cards(sections[i+1],'.entry-wrapper .entry',{
      home:{selector:'.home-or-away'},date:{selector:'.date-time .date'},hour:{selector:'.date-time .time'},
      opponent:{selector:'.team-title'},info:{selector:'.game-detail'},buttons:{selector:'.game-button'},
    });
    for(const r of games){
      if(r.home==='Home'||r.home==='Away')recognized=true;
      if(r.home!=='Home'||!r.opponent||unavailable.test(Object.values(r).join(' ')))continue;
      const m=r.date?.match(/^(\w{3}), (\w{3}) (\d{1,2})$/);
      if(!m||m[2]!==month)continue;
      const start=localStart(year,month,m[3],r.hour);
      if(start && new Date(start.slice(0,10)).toUTCString().slice(0,3)!==m[1])continue;
      rows.push(...game('gulls','AHL',r.opponent,start,gameUrls.gulls+'#'+sections[i],now));
    }
  }
  if(!recognized)throw new Error('Gulls monthly home/away schedule missing');
  return rows;
}

const warriorsPages=['20261222-gsw-vs-dal','20261225-gsw-vs-den','20270102-gsw-vs-bkn',
  '20270112-gsw-vs-sac','20270113-gsw-vs-cha','20270124-gsw-vs-okc','20270130-gsw-vs-sas'];
const chaseUrl=(slug:string)=>'https://chasecenter.com/events/'+slug+'/';
export function parseChaseGame(body:string,slug:string,now=new Date()){
  const page=body.replace(/\\"/g,'"');
  const i=page.indexOf('"uid":"'+slug+'","eventType":"gsw"');
  if(i<0)throw new Error('Warriors event missing: '+slug);
  const info=page.slice(i,i+20000);
  const rival=info.match(/"opponent":\{"city":"([^"]+)","name":"([^"]+)","abbrev":"([a-z]+)"/);
  const start=info.match(/"dateTimeUTC":"([^"]+)"/)?.[1];
  if(!rival||!start||!slug.endsWith('-'+rival[3]))throw new Error('Warriors matchup changed: '+slug);
  if(!info.includes('"postponed":false')||!info.includes('"locationOfficial":"home"')||!info.includes('"pregame":true')
    ||!info.includes('"isNeutral":false')||!info.includes('"datetime":"'+start+'"')||unavailable.test(info.match(/"title":"([^"]+)"/)?.[1]??'')||/"(?:cancelled|canceled|soldOut)":true/.test(info))return [];
  if(dailyLocalDate(new Date(start)).replaceAll('-','')!==slug.slice(0,8))return [];
  return game('warriors','NBA',rival[1]+' '+rival[2],start,chaseUrl(slug),now);
}

export const proSources:Source[]=(Object.keys(gameUrls) as Array<keyof typeof gameUrls>).map(team=>({
  id:'pro-'+team+'-events',publisher:venues[team][0],dataUrl:gameUrls[team],pageUrl:gameUrls[team],
  parse:body=>team==='gulls'?parseGulls(body):team==='kings'||team==='sharks'?parseHockeyArena(body,team):parseLeagueSchedule(body,team),
  minRecords:0,futureSessionsOnly:true,
}));
const upcomingPages=warriorsPages.filter(slug=>slug.slice(0,8)>=dailyLocalDate(new Date()).replaceAll('-',''));
if(upcomingPages.length){
  const pageUrl=chaseUrl(upcomingPages[0]);
  proSources.push({id:'pro-warriors-events',pageUrl,dataUrl:pageUrl,publisher:'Chase Center',minRecords:0,futureSessionsOnly:true,
    async parse(body,context){
      if(!context)throw new Error('Missing event transport');
      const result=parseChaseGame(body,upcomingPages[0]);
      for(const slug of upcomingPages.slice(1)){
        const page=await context.get(chaseUrl(slug));
        result.push(...parseChaseGame(page.body,slug));
      }
      return result;
    }});
}
