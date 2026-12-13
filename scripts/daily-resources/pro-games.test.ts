import {expect,test} from 'bun:test';
import {parseChaseGame,parseGulls,parseHockeyArena,parseLeagueSchedule} from './pro-games';
import {buildDailySnapshot} from './publication';
import {finalize} from './model';
import {filterDailyResources,isDailyVisible} from '../../src/lib/dailyResources';
import {knownTranslation} from '../../src/lib/dailyTranslation';

const now=new Date('2026-12-13T12:00:00Z');
const base={
  '@type':'SportsEvent',sport:'Basketball',name:'Los Angeles Lakers vs. New Orleans Pelicans',
  startDate:'2026-12-15T03:00:00Z',eventStatus:'https://schema.org/EventScheduled',
  homeTeam:{name:'Los Angeles Lakers'},awayTeam:{name:'New Orleans Pelicans'},
  location:{name:'Crypto.com Arena',address:{addressLocality:'Los Angeles',addressRegion:'CA'}},
};
const metadata=(value:unknown)=>'<script type="application/ld+json">'+JSON.stringify(value)+'</script>';
const nba=(...items:unknown[])=>metadata({'@type':'ItemList',itemListElement:items.map(item=>({item}))});
test('NBA keeps scheduled local home games, filters unavailable listings, and retires at tipoff',async()=>{
  const games=await parseLeagueSchedule(nba(base,
    {...base,homeTeam:base.awayTeam,awayTeam:base.homeTeam},
    {...base,startDate:'2027-06-12T20:00:00Z'},{...base,eventStatus:'https://schema.org/EventPostponed'},
    {...base,offers:{availability:'https://schema.org/SoldOut'}},{...base,location:{name:'Another venue'}}),'lakers',now);
  expect(games).toHaveLength(1);
  const snapshot=buildDailySnapshot([finalize(games[0],{today:'2026-12-13',fetchedAt:now.toISOString()})],now);
  const row=snapshot.records[0];
  expect(row.event).toMatchObject({date:'2026-12-14',league:'NBA',priceKind:'unknown',audiences:['unspecified'],endsAt:null});
  expect(isDailyVisible(row,new Date('2026-12-15T02:59:59Z'))).toBe(true);
  expect(isDailyVisible(row,new Date(base.startDate))).toBe(false);
  const f={region:'los-angeles',category:'events',query:'湖人',eventTopic:'sports',league:'NBA'} as const;
  expect(filterDailyResources([row],f,now)).toHaveLength(1);
  expect(filterDailyResources([row],{...f,query:'篮球'},now)).toHaveLength(1);
  expect(filterDailyResources([row],{...f,league:'NHL'},now)).toHaveLength(0);
  expect(filterDailyResources([row],{...f,freeOnly:true},now)).toHaveLength(0);
  expect(knownTranslation(row.title,'zh-CN')).toContain('湖人');
  await expect(parseLeagueSchedule('No schedule','lakers',now)).rejects.toThrow('schedule missing');
});
test('NFL checks the schedule UTC time against the visible offset, ignoring flex dates',async()=>{
  const data=metadata({...base,sport:'Football',name:'Cowboys at Rams',homeTeam:{name:'Los Angeles Rams'},
    awayTeam:{name:'Dallas Cowboys'},location:{name:'SoFi Stadium',address:{addressLocality:'Inglewood'}},
    startDate:'2026-12-20T21:25:00',url:'https://www.therams.com/schedule/#game-1'});
  const entry='<div id="game-1"><div data-gametime="12/20/2026 13:25:00 -08:00"></div></div>';
  expect((await parseLeagueSchedule(data+entry,'rams',now))[0].event?.startsAt).toBe('2026-12-20T21:25:00.000Z');
  expect(await parseLeagueSchedule(data+entry.replace('13:25','11:00'),'rams',now)).toEqual([]);
  expect(await parseLeagueSchedule(data.replace('2026-12-20T21:25:00','')+entry,'rams',now)).toEqual([]);
});
test('arena listings separate NHL and PWHL and ignore other events, unsafe links and cancellations',async()=>{
  const item=(title:string,detail='')=>`<div class="eventItem"><h3 class="title"><a href="/events/detail/fixture">${title}</a></h3>
    <h4 class="tagline">${detail}</h4><div class="date"><span class="m-date__singleDate">Dec. 26, 2026</span></div>
    <div class="time"><span class="start">7:00 PM</span></div></div>`;
  const rows=await parseHockeyArena(item('Next Gen','Sharks vs Maple Leafs')+item('San Jose Sea Lions vs. New York Sirens')+
    item('Music concert')+item('Sharks vs Stars','Cancelled')+item('Sharks vs Oilers').replace('/events','https://other.org/events'),'sharks',now);
  expect(rows.map(r=>r.event?.league)).toEqual(['NHL','PWHL']);
  const [game]=await parseHockeyArena(item('Utah Mammoth vs Los Angeles Kings'),'kings',now);
  expect(game.title).toBe('NHL · Los Angeles Kings vs Utah Mammoth');
  expect(game.event?.startsAt).toBe('2026-12-27T03:00:00.000Z');
});
test('Gulls games require a home listing and matching local day',async()=>{
  const item='<div class="entry"><div class="date-time"><span class="date">Sat, Dec 19</span><span class="time">6:00PM</span></div><div class="home-or-away">Home</div><span class="team-title">Coachella Valley Firebirds</span></div>';
  const games=await parseGulls('<div id="December2026"><div class="entry-wrapper">'+item+item.replace('Home','Away')+item.replace('Sat','Wed')+'</div></div>',now);
  expect(games).toHaveLength(1);
  expect(games[0].regions).toEqual(['san-diego']);
  expect(games[0].event?.league).toBe('AHL');
});
test('Chase Center requires the listed Warriors opponent, local date and home pregame status',()=>{
  const slug='20261225-gsw-vs-den';
  const page=JSON.stringify({uid:slug,eventType:'gsw',datetime:'2026-12-26T03:30:00+0000',dateTimeUTC:'2026-12-26T03:30:00+0000',
    opponent:{city:'Denver',name:'Nuggets',abbrev:'den'},postponed:false,locationOfficial:'home',pregame:true,isNeutral:false});
  expect(parseChaseGame(page,slug,now)[0].event?.date).toBe('2026-12-25');
  expect(parseChaseGame(page.replace('home','away'),slug,now)).toEqual([]);
  expect(parseChaseGame(page.replace('postponed":false','postponed":true'),slug,now)).toEqual([]);
  expect(()=>parseChaseGame(page.replace('"den"','"lal"'),slug,now)).toThrow('matchup changed');
});
