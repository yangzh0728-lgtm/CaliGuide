import { expect, test } from 'bun:test';
import {parseCcfm, parseClaremontMarket, parseFoodwiseMarkets, parseSdMarkets} from './market-calendars';
import {parseJuniorBadminton, parseBayRaces, parseSanDiegoRaces, parseLaRaces} from './sports-calendars';
import {finalize} from './model';
import {buildDailySnapshot} from './publication';
import {filterDailyResources} from '../../src/lib/dailyResources';

const now = new Date('2026-12-13T07:52:00Z');
const claremont='Claremont Farmers &amp; Artisans Market Sundays | 8 AM to 1 PM | Rain or Shine Location: Harvard Avenue (between 1st St &amp; Bonita Ave)';
const ccfm=(title:string,description:string)=>`<div class="et_pb_blurb_container"><h4>${title} Farmers Market</h4><div class="et_pb_blurb_description">${description}</div></div>`;
const calabasas=ccfm('Calabasas','23504 Calabasas Rd,<br/>Calabasas CA 91302<br/>8:00am-1:00pm, Saturdays');

test('markets roll forward at closing time in Los Angeles and survive normal publication and search',async()=>{
 const listings=await parseCcfm(calabasas+ccfm('Downey','Downey CA 90241 Closed Saturdays 9am-12pm')+ccfm('Oxnard','Oxnard CA 93035 9am-12pm Saturdays'),now);
 expect(listings).toHaveLength(1);
 const [sat]=listings;
 const [sun]=await parseClaremontMarket(claremont,now);
 expect(sat.event?.startsAt).toBe('2026-12-19T08:00:00-08:00');
 expect(sun.event?.endsAt).toBe('2026-12-13T13:00:00-08:00');
 expect((await parseClaremontMarket(claremont,new Date('2026-12-13T21:00:00Z')))[0].event?.date).toBe('2026-12-20');
 expect((await parseCcfm(calabasas,new Date('2027-07-03T16:00:00Z')))[0].event?.startsAt).toBe('2027-07-03T08:00:00-07:00');
 const records=buildDailySnapshot([sat,sun].map(r=>finalize(r,{today:'2026-12-12',fetchedAt:now.toISOString()})),now).records;
 const f={category:'events',region:'los-angeles',eventTopic:'markets',query:'农夫市集'} as const;
 expect(filterDailyResources(records,f,now)).toHaveLength(2);
 expect(filterDailyResources(records,{...f,query:'claremont farm market'},now)[0].title).toContain('Claremont');
 expect(filterDailyResources(records,{...f,freeOnly:true},now)).toEqual([]);
 expect(filterDailyResources(records,{...f,audience:'all-ages'},now)).toEqual([]);
 expect(filterDailyResources(records,f,new Date('2026-12-15T07:52:00Z'))).toEqual([]);
});
test('Foodwise skips both announced holiday closures and San Diego fails closed on unknown hours',async()=>{
 const html='Ferry Plaza Farmers Market Sat 8 am – 2 pm, Tue & Thu 10 am – 2 pm 1 Ferry Building, San Francisco Alemany Farmers Market Sat 7 am – 2 pm 100 Alemany Blvd., San Francisco';
 const rows=await parseFoodwiseMarkets(html,new Date('2026-12-20T18:00:00Z'));
 expect(rows.find(r=>r.title.includes('Thursday'))?.event?.date).toBe('2027-01-07');
 await expect(parseSdMarkets('New schedule coming soon')).rejects.toThrow('schedule changed');
 await expect(parseClaremontMarket(claremont+' Closed')).rejects.toThrow('closure');
});
test('junior badminton excludes postponed and nonlocal venues without implying spectator eligibility',async()=>{
 const row=(dates:string,city:string)=>`<tr><td>${dates}</td><td>YONEX SOCAL</td><td>SoCal</td><td>Arena (${city}, CA)</td></tr>`;
 const dates='1/16/27 – 1/18/27';
 const rows=await parseJuniorBadminton('<table>'+row(dates,'Pomona')+row('POSTPONED','Pomona')+row(dates,'Sacramento')+'</table>');
 expect(rows).toHaveLength(1);
 expect(rows[0].event).toMatchObject({date:'2027-01-16',endDate:'2027-01-18',priceKind:'unknown',audiences:['unspecified']});
});
test('race cards require consistent dates, local links and open listings, with duplicate layouts collapsed',async()=>{
 const la='<li><h6><a href="https://www.abetterworldrunning.com/reindeer-run-12-19-26-gp">Reindeer Run &middot; December 19 &middot; Griffith Park</a></h6></li>';
 expect(await parseLaRaces(la+la.replace('December 19','December 20')+la.replace('www.abetterworldrunning.com','example.org'))).toHaveLength(1);
 const sd='<div class="event-cta-tile"><div class="event-tile-content-col"><a href="/race/"><h2 class="event-title">5K</h2><div class="meta-info-row"><span>January 9 2027</span><span>•</span><span>Mission Bay</span></div></a></div><div class="event-tile-link-col"><a class="button">Register</a></div></div>';
 expect(await parseSanDiegoRaces(sd+sd)).toHaveLength(1);
 expect(await parseSanDiegoRaces(sd.replace('Register','Results'))).toHaveLength(0);
 const bay='<div class="eventon_list_event"><div class="evo_event_schema"><span itemprop="name">5K</span><a itemprop="url" href="/race"></a><meta itemprop="startDate" content="2027-1-1T07:00"/><meta itemprop="eventStatus" content="on-schedule"/><span itemprop="streetAddress">Fremont, CA</span></div></div>';
 expect(await parseBayRaces(bay+bay+bay.replace('on-schedule','cancelled').replace('5K','other'))).toHaveLength(1);
});
