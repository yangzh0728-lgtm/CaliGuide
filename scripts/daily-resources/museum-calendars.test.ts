import {expect,test} from 'bun:test';
import {parseKidspace,parseAcademy,parseDiscoveryMuseum} from './museum-calendars';
import {finalize} from './model';
import {buildDailySnapshot} from './publication';
const kid=(overrides:Record<string,unknown>={})=>({ '@type':'Event',name:'Winter Play',url:'https://kidspacemuseum.org/event/winter-play/',description:'&lt;p&gt;For families.&lt;/p&gt;',startDate:'2026-11-06T00:00:00-08:00',endDate:'2027-01-10T23:59:59-08:00',eventStatus:'https://schema.org/EventScheduled',location:{name:'Kidspace Children’s Museum',address:{addressLocality:'Pasadena',addressRegion:'CA',streetAddress:'480 N. Arroyo Blvd.'}},...overrides});
const json=(rows:unknown[])=>`<script type="application/ld+json">${JSON.stringify(rows)}</script>`;
test('Kidspace retains multi-day dates and excludes opening, closure and donation notices',async()=>{
 const rows=await parseKidspace(json([kid(),kid({name:'Museum Closed'}),kid({name:'Open Monday'}),kid({name:'Giving Tuesday'})]));
 expect(rows).toHaveLength(1);expect(rows[0].event?.endDate).toBe('2027-01-10');expect(rows[0].event?.startsAt).toBeNull();expect(rows[0].event?.endsAt).toBeNull();expect(rows[0].event?.priceKind).toBe('unknown');expect(rows[0].event?.audiences).toEqual(['children']);
});
test('Kidspace keeps toddler targeting separate from museum-wide all-ages access and rejects bad dates/hosts/venues',async()=>{
 const [r]=await parseKidspace(json([kid({name:'Toddler Tuesday',description:'Toddler Tuesday takeover: a special morning geared to our littlest guests. The museum is open for all ages.'})]));
 expect(r.event?.audiences).toEqual(['children']);
 for(const change of [{startDate:'2026-02-30T00:00:00-08:00'},{url:'https://evil.example/event/1'},{location:{address:{addressLocality:'New York',addressRegion:'NY'}}},{eventStatus:'https://schema.org/EventPostponed'}])await expect(parseKidspace(json([kid(change)]))).rejects.toThrow();
});
const academyRow=(time='10:30 a.m.',url='/events/planetarium-show/sky')=>`<tr><th><span>${time}</span></th><td><div class="events-container"><div class="planetarium-show"><div class="info-box"><a class="summary">Explore the universe.</a></div><div class="event-title"><a href="${url}">Sky Show</a></div><div class="location">Planetarium</div></div></div></td></tr>`;
const academy=(rows:string)=>`<div class="view-daily-calendar"><h3 data-date="2026-11-14">Today, November 14, 2026</h3><p>Unless otherwise noted, all events and programs below are included with admission.</p><table>${rows}</table></div>`;
test('Academy uses explicit date and row time, separates repeated showtimes and never calls admission-included free',async()=>{
 const rows=await parseAcademy(academy(academyRow()+academyRow('12 p.m.')));
 expect(rows).toHaveLength(2);expect(rows[0].event?.startsAt).toBe('2026-11-14T10:30:00-08:00');expect(rows[1].event?.startsAt).toBe('2026-11-14T12:00:00-08:00');expect(rows[0].sourceRecordId).not.toBe(rows[1].sourceRecordId);expect(rows[0].event?.priceKind).not.toBe('free');expect(rows[0].event?.audiences).toEqual(['unspecified']);
 await expect(parseAcademy(academy(academyRow('25 p.m.')))).rejects.toThrow();await expect(parseAcademy(academy(academyRow()).replace('data-date="2026-11-14"',''))).rejects.toThrow();await expect(parseAcademy(academy(academyRow('10 a.m.','https://evil.example/events/sky')))).rejects.toThrow();
});
test('Academy rejects unrecognized calendar categories rather than losing adult-only events',async()=>{
 await expect(parseAcademy(academy(academyRow().replace('/events/planetarium-show/','/events/nightlife/')))).rejects.toThrow();
});
test('Academy Wowsabout member preview verifies matching schema, venue and booking restrictions',async()=>{
 const title='Wowsabout: First Look & First WOW',url='/events/special-events/wowsabout-first-look-first-wow';
 const html=academy(academyRow('6 p.m.',url).replace('Sky Show',title).replace('<div class="event-title">','<div class="special-restriction">Member Event</div><div class="event-title">')).replaceAll('2026-11-14','2026-11-18');
 const detail=json([{'@type':'Event',name:title,startDate:'2026-11-18T18:00:00-0800',location:{name:'California Academy of Sciences',address:{addressLocality:'San Francisco',addressRegion:'CA'}}}])+`<h1>${title}</h1><div class="field-name-field-special-restriction">Member Event</div><div class="field-name-field-cta-buttons"><p>Wednesday, November 18 | 6–9 p.m.</p><p>Membership will be confirmed at check-in</p><a>Reserve your tickets</a></div>`;
 const urls:string[]=[];const [r]=await parseAcademy(html,{get:async u=>{urls.push(u);return {body:detail}}});
 expect(urls).toEqual(['https://www.calacademy.org'+url]);expect(r.event?.endsAt).toBe('2026-11-18T21:00:00-08:00');expect(r.event?.booking).toBe('required');expect(r.event?.priceKind).toBe('mixed');expect(r.event?.audiences).toEqual(['unspecified']);expect(r.conditions).toContain('会员');
 for(const changed of [detail.replace('2026-11-18T18','2026-11-19T18'),detail.replace('San Francisco','Los Angeles'),detail.replace('Membership will be confirmed at check-in','Everyone welcome'),detail.replace('6–9 p.m.','7–9 p.m.')])await expect(parseAcademy(html,{get:async()=>({body:changed})})).rejects.toThrow('conflicts');
 await expect(parseAcademy(html)).rejects.toThrow('detail');
 await expect(parseAcademy(html.replace('Member Event',''),{get:async()=>({body:detail})})).rejects.toThrow('conflicts');
});
const discoveryCard=(date:string,title='Winter Wonderlab',description='Play for the whole family.')=>`<div class="wp-block-column"><h3>${title}</h3><p>${description}</p><p><strong>${date}</strong> Weekends + Select Weekdays.</p><a class="wp-block-button__link" href="https://bayareadiscoverymuseum.org/events/winter-wonderlab/">Learn More</a></div>`;
test('Discovery calendar keeps cross-year and same-month ranges and skips undated announcements',async()=>{
 const rows=await parseDiscoveryMuseum(discoveryCard('November 21, 2026 – January, 3, 2027')+discoveryCard('May 15-16, 2027','Art Weekend')+discoveryCard('Stay Tuned For Next Year!','Book Swap'));
 expect(rows).toHaveLength(2);expect(rows[0].event?.date).toBe('2026-11-21');expect(rows[0].event?.endDate).toBe('2027-01-03');expect(rows[1].event?.endDate).toBe('2027-05-16');expect(rows[0].event?.audiences).toEqual(['children']);expect(rows[0].event?.priceKind).toBe('unknown');expect(rows[0].conditions).toContain('Weekends + Select Weekdays');
 await expect(parseDiscoveryMuseum(discoveryCard('February 30, 2027'))).rejects.toThrow();await expect(parseDiscoveryMuseum(discoveryCard('June 26 – August 30, 2027').replace('bayareadiscoverymuseum.org/events/winter','evil.example/events/winter'))).rejects.toThrow();
});
test('new sources publish within freshness window and cancelled/expired/stale events do not publish',async()=>{
 const now=new Date('2026-11-14T19:00:00Z');const rows=[...(await parseKidspace(json([kid(),kid({name:'Cancelled',url:'https://kidspacemuseum.org/event/cancelled/',eventStatus:'https://schema.org/EventCancelled'})]))),...(await parseAcademy(academy(academyRow()))),...(await parseDiscoveryMuseum(discoveryCard('December 31, 2026')))];
 const records=rows.map(r=>finalize(r,{fetchedAt:now.toISOString(),today:'2026-11-14'}));
 expect(buildDailySnapshot(records,now).records).toHaveLength(3);expect(buildDailySnapshot(records,new Date('2026-11-17T19:00:00Z')).records).toHaveLength(0);
});

test('Discovery accepts its official legacy Bubble Bash landing page without accepting foreign hosts',async()=>{
 const html=discoveryCard('June 26 – August 30, 2027','Bubble Bash').replace('/events/winter-wonderlab/','/bubble-bash/');
 expect((await parseDiscoveryMuseum(html))[0].event?.endDate).toBe('2027-08-30');
});
test('Academy stays on the accessible current-day page without fetching restricted date-view links',async()=>{
 let requested=false;
 const html=academy(academyRow())+'<li class="date-next"><a href="/daily-calendar-view/2026-11-15">Next</a></li>';
 expect(await parseAcademy(html,{get:async()=>{requested=true;throw new Error('must not fetch');}})).toHaveLength(1);
 expect(requested).toBe(false);
});
test('explicit sold-out or cancelled titles never become visible events',async()=>{
 const rows=await parseAcademy(academy(academyRow().replace('Sky Show','Sky Show — Sold Out')));
 expect(rows[0].event?.status).toBe('sold_out');
 const [cancelled]=await parseDiscoveryMuseum(discoveryCard('December 31, 2026','Cancelled: Noon Year'));
 expect(cancelled.event?.status).toBe('cancelled');
});

test('admission notes follow current source text and sold-out structured ticket offers are excluded',async()=>{
 const [r]=await parseAcademy(academy(academyRow()).replace('Unless otherwise noted, all events and programs below are included with admission.',''));
 expect(r.event?.priceLabel).not.toContain('日历说明通常包含');
 const [soldOut]=await parseKidspace(json([kid({offers:{'@type':'Offer',availability:'https://schema.org/SoldOut'}})]));
 expect(soldOut.event?.status).toBe('sold_out');
});

test('Academy skips Sunday member opening hours and preserves restrictions on actual programs',async()=>{
 const hours='<tr><th><span>10 a.m.</span></th><td><div class="events-container"><div class="museum-hours solo boring"><div class="special-restriction">Member Event</div><div class="event-title">Jerry Hume Sunday Member Hour</div><div class="location">Entrance</div></div></div></td></tr>';
 const program=academyRow().replace('<div class="event-title">','<div class="special-restriction">Member Event</div><div class="event-title">');
 const rows=await parseAcademy(academy(hours+program));expect(rows).toHaveLength(1);expect(rows[0].conditions).toContain('Member Event');expect(rows[0].eligibility).toContain('Member Event');expect(rows[0].event?.priceKind).not.toBe('free');
});
test('Academy sensory morning requires matching dated detail and retains quiet-hour and admission restrictions',async()=>{
 const html=academy(academyRow('10 a.m.','/events/special-events/sensory-inclusive-science-morning').replace('Sky Show','Sensory Inclusive Science Morning')).replaceAll('2026-11-14','2026-11-15');
 const detail='<h1>Sensory Inclusive Science Morning</h1><p>Sunday, November 15, 2026</p><p>10–11 a.m.: Quiet hour, open to Academy members and event attendees</p><p>11 a.m.–1 p.m.: Open to the public</p><p>Daytime Admission or Academy membership are required for entry</p>';
 const urls:string[]=[];const [r]=await parseAcademy(html,{get:async url=>{urls.push(url);return {body:detail}}});
 expect(urls).toEqual(['https://www.calacademy.org/events/special-events/sensory-inclusive-science-morning']);expect(r.event?.endsAt).toBe('2026-11-15T13:00:00-08:00');expect(r.event?.audiences).toEqual(['unspecified']);expect(r.event?.priceKind).toBe('mixed');expect(r.conditions).toContain('10:00–11:00');expect(r.conditions).toContain('会员');
 await expect(parseAcademy(html)).rejects.toThrow('detail');
 await expect(parseAcademy(html,{get:async()=>({body:detail.replace('November 15','November 16')})})).rejects.toThrow('conflicts');
});

test('Academy NightLife requires matching evening details and retires at last admission',async()=>{
 const title='NightLife: Naughty or Nice';
 const html=academy(academyRow('6 p.m.','/nightlife/nightlife-naughty-or-nice').replace('Sky Show',title)).replaceAll('2026-11-14','2026-12-03');
 const detail=json([{'@type':'Event',name:title,startDate:'2026-12-03T18:00:00-0800',location:{name:'California Academy of Sciences',address:{addressLocality:'San Francisco',addressRegion:'CA'}}}])+
  `<h1>${title}</h1><div class="field-content">Join us tonight for ${title} from 6 to 10 p.m. 21+; last entry 9 p.m.</div><h2>Buy ahead to skip the line. 21+ only.</h2><p>Valid, physical photo ID required.</p>`;
 const parse=(body:string)=>parseAcademy(html,{get:async()=>({body})});
 const [r]=await parse(detail);
 expect(r.event?.audiences).toEqual(['adults']);expect(r.eligibility).toContain('21');expect(r.event?.endsAt).toBe('2026-12-03T22:00:00-08:00');expect(r.exactEndAt).toBe('2026-12-03T21:00:00-08:00');
 const record=finalize(r,{today:'2026-12-03',fetchedAt:'2026-12-04T03:00:00Z'});
 expect(buildDailySnapshot([record],new Date('2026-12-04T04:59:59Z')).records).toHaveLength(1);
 expect(buildDailySnapshot([record],new Date('2026-12-04T05:00:00Z')).records).toHaveLength(0);
 for(const changed of [detail.replace('12-03T18','12-04T18'),detail.replace('San Francisco','Oakland'),detail.replace('21+; last entry','All ages; last entry')])await expect(parse(changed)).rejects.toThrow();
 expect((await parse(detail+'<p>Sold out</p>'))[0].event?.status).toBe('sold_out');
});

test('Academy member book talk retains boardroom, free member ticket and age restrictions as published',async()=>{
 const title='Book Talk with Obi Kaufmann';
 const path='/events/special-events/book-talk-with-obi-kaufmann';
 const listing=academy(academyRow('3 p.m.',path).replace('Sky Show',title)
  .replace('Planetarium</div>','Boardroom</div>')
  .replace('<div class="event-title">','<div class="special-restriction">Member Event</div><div class="event-title">'))
  .replaceAll('2026-11-14','2026-12-09');
 const detail=json([{'@type':'Event',name:title,startDate:'2026-12-09T15:00:00-0800',location:{name:'California Academy of Sciences',address:{addressLocality:'San Francisco',addressRegion:'CA'}}}])+
  '<h1>'+title+'</h1><div class="field-name-field-special-restriction">Member Event</div><div class="field-name-field-cta-buttons">Wednesday, December 9 | 3:00 p.m. In-Person or online. Reserve your free tickets</div>';
 const parse=(h:string)=>parseAcademy(listing,{get:async()=>({body:h})});
 const [row]=await parse(detail);
 expect(row.event?.priceKind).toBe('mixed');expect(row.event?.audiences).toEqual(['unspecified']);
 expect(row.conditions).toContain('线上');expect(row.eligibility).toContain('会员');expect(row.event?.endsAt).toBeNull();
 expect((await parse(detail.replace('Reserve your free tickets','Sold out')))[0].event?.status).toBe('sold_out');
 await expect(parse(detail.replace('3:00 p.m.','4:00 p.m.'))).rejects.toThrow('conflicts');
 await expect(parse(detail.replace('Member Event','Public event'))).rejects.toThrow('conflicts');
});
