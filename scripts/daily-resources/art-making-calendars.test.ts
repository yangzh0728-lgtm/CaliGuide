import {test,expect} from 'bun:test';
import {parseLacmaEvents,parseSfmomaEvents} from './art-making-calendars';
import {finalize} from './model';
import {buildDailySnapshot} from './publication';
const now=new Date('2026-11-25T20:00:00Z');
const lu='https://www.lacma.org/event/art-making',su='https://www.sfmoma.org/event/art-making/';
const title='Art making';
const schema=(kind:'la'|'sf',url:string)=>`<script type="application/ld+json">${JSON.stringify({'@type':'Event',name:title,url,startDate:kind==='la'?'Sun, 12/13/2026 - 11:00\n - Sun, 12/13/2026 - 14:00':'2026-12-13T11:00:00-08:00',endDate:kind==='sf'?'2026-12-13T14:00:00-08:00':undefined,location:{name:kind==='la'?'LACMA':'SFMOMA',address:{addressLocality:kind==='la'?'Los Angeles':'San Francisco',addressRegion:'CA',streetAddress:kind==='la'?'5905 Wilshire Blvd.':'151 3rd. Street'}}})}</script>`;
const laCard=(u=lu,t=title)=>`<div class="card-event"><div class="card-event__name"><a href="${u}">${t}</a></div><div class="card-event__date">Sun Dec 13 | 11 am PT</div><div class="card-event__location">W.M. Keck Plaza | LACMA</div></div>`;
const sfCard=(u=su,t=title)=>`<div class="archive--grid-wrapper-grid-item"><a href="${u}"><h4 class="archive--grid-wrapper-grid-item-text-title">${t}</h4><div class="archive--grid-wrapper-grid-item-text-subtitle">Sunday, Dec 13, 2026 | 11 a.m.–2 p.m.</div></a></div>`;
const laDetail=(copy='This art space welcomes everyone. No membership required. Just drop in.',price='Free',u=lu)=>`<link rel="canonical" href="${u}">${schema('la',u)}<article class="event"><div class="module-intro"><h1>${title}</h1><ul aria-label="Event details"><li>Date: <time datetime="2026-12-13T11:00:00-08:00">Sun Dec 13, 2026</time></li><li>Time: 11 AM – 2 PM</li><li>Location: W.M. Keck Plaza</li><li>Price: ${price}</li></ul><div class="field--name-body">${copy}</div></div></article><footer>Free! All ages.</footer>`;
const sfDetail=(copy='Make a kite. Materials provided.',price='Free and open to the public; museum admission is not required',u=su)=>`<link rel="canonical" href="${u}">${schema('sf',u)}<main><div class="eventcard-wrapper-text"><h1 class="eventcard-wrapper-text-title">${title}</h1><h4 class="eventcard-wrapper-text-date">Sunday, Dec 13, 2026</h4><h4 class="eventcard-wrapper-text-timelength">11 a.m.–2 p.m.</h4><h4 class="eventcard-wrapper-text-location">Floor 1, Roberts Family Gallery</h4><div class="eventcard-wrapper-text-info">${price}</div></div><div class="wysiwygmodule-content">${copy}</div></main><footer>All ages. Free.</footer>`;
const ctx=(h:string)=>({get:async()=>({body:h})});
test('LACMA reads explicit local times and preserves open-to-all drop-in conditions',async()=>{const [r]=await parseLacmaEvents(laCard(),ctx(laDetail()),now);expect(r.event?.startsAt).toBe('2026-12-13T11:00:00-08:00');expect(r.event?.endsAt).toBe('2026-12-13T14:00:00-08:00');expect(r.event?.priceKind).toBe('free');expect(r.event?.audiences).toEqual(['all-ages']);expect(r.event?.booking).toBe('not_required');expect(r.conditions).toContain('No membership required');});
test('LACMA admission required remains conditional and NexGen ages do not restrict the activity',async()=>{const [r]=await parseLacmaEvents(laCard(),ctx(laDetail('Families are invited. Museum admission is required. NexGenLA membership for kids and teens 17 and under.','Free with museum admission')),now);expect(r.event?.priceKind).toBe('paid');expect(r.event?.audiences).toEqual(['unspecified']);expect(r.conditions).toContain('17 and under');});
test('SFMOMA art supplies and free activity do not imply free museum exhibits',async()=>{const [r]=await parseSfmomaEvents(sfCard(),ctx(sfDetail('Materials provided. Exhibition tickets sold separately.')),now);expect(r.event?.priceKind).toBe('free');expect(r.event?.audiences).toEqual(['unspecified']);expect(r.conditions).toContain('tickets sold separately');expect(r.regions).toEqual(['bay-area']);});
test('SFMOMA price tiers stay mixed and admission-required workshops stay paid',async()=>{for(const [p,k] of [['$0 — Free RSVP; $10 General','mixed'],['Free with museum admission','paid']] as const)expect((await parseSfmomaEvents(sfCard(),ctx(sfDetail('Make art.',p)),now))[0].event?.priceKind).toBe(k);});
test('member restriction and sold out persist for exclusion',async()=>{const [r]=await parseSfmomaEvents(sfCard(),ctx(sfDetail('For ages 21 and older.','Free for Members with RSVP. Tickets are currently sold out.')),now);expect(r.event?.audiences).toEqual(['adults']);expect(r.event?.status).toBe('sold_out');expect(r.eligibility).toContain('会员免费优惠');});
test('biographies and free child museum admission do not establish activity ages',async()=>{const [r]=await parseSfmomaEvents(sfCard(),ctx(sfDetail('Make art. About the artist: teaches all ages.','Free; children 18 and younger receive free museum admission.')),now);expect(r.event?.audiences).toEqual(['unspecified']);});
test('cancellation risk is not a cancelled event',async()=>{const [r]=await parseLacmaEvents(laCard(),ctx(laDetail('Volunteer-led tours are subject to cancellation.')),now);expect(r.event?.status).toBe('scheduled');const [c]=await parseLacmaEvents(laCard(),ctx(laDetail('This event is cancelled.')),now);expect(c.event?.status).toBe('cancelled');});
test('LACMA date, visible time, structured date, title and venue conflicts fail closed',async()=>{for(const h of [laDetail().replace('Sun Dec 13, 2026','Mon Dec 14, 2026'),laDetail().replace('Time: 11 AM','Time: 12 PM'),laDetail().replace('12/13/2026','12/14/2026'),laDetail().replace('<h1>Art making','<h1>Other'),laDetail().replace('Los Angeles','San Diego')])await expect(parseLacmaEvents(laCard(),ctx(h),now)).rejects.toThrow();});
test('SFMOMA list, structured time and physical venue conflict fail closed',async()=>{for(const h of [sfDetail().replace('Sunday, Dec 13','Monday, Dec 14'),sfDetail().replace('T11:00:00','T10:00:00'),sfDetail().replace('San Francisco','San Diego'),sfDetail().replace('Floor 1, Roberts Family Gallery','Online via Zoom')])await expect(parseSfmomaEvents(sfCard(),ctx(h),now)).rejects.toThrow();});
test('off-host and canonical mismatch are rejected',async()=>{let calls=0;await expect(parseSfmomaEvents(sfCard('https://evil.test/event/art/'),{get:async()=>{calls++;return {body:sfDetail()};}},now)).rejects.toThrow();expect(calls).toBe(0);await expect(parseLacmaEvents(laCard(),ctx(laDetail().replace('rel="canonical" href="'+lu,'rel="canonical" href="'+lu+'-other')),now)).rejects.toThrow();});
test('LACMA deduplicates programs and requests at most 12 details',async()=>{let calls=0;const h=Array.from({length:15},(_,i)=>laCard(lu+'-'+i,title+' '+i)).join('')+laCard();const rows=await parseLacmaEvents(h,{get:async u=>{calls++;return {body:laDetail(undefined,undefined,u).replaceAll(title,title+' '+u.split('-').at(-1))};}},now);expect(rows).toHaveLength(12);expect(calls).toBe(12);});
test('SFMOMA unsupported multi-occurrence dates are not assigned an invented session',async()=>{expect(await parseSfmomaEvents(sfCard(),ctx(sfDetail().replace('Sunday, Dec 13, 2026','Sunday, Nov 8 + Sunday, Dec 13, 2026')),now)).toEqual([]);});
test('SFMOMA start-only time preserves an unknown end instead of schema default end',async()=>{const [r]=await parseSfmomaEvents(sfCard().replace('11 a.m.–2 p.m.','11 a.m.'),ctx(sfDetail().replace('11 a.m.–2 p.m.','11 a.m.')),now);expect(r.event?.endsAt).toBeNull();});
test('ended events are excluded and next-year dates remain explicit',async()=>{expect(await parseSfmomaEvents(sfCard(),ctx(sfDetail()),new Date('2026-12-13T22:00:00Z'))).toHaveLength(0);const [r]=await parseSfmomaEvents(sfCard().replaceAll('2026','2027'),ctx(sfDetail().replaceAll('2026','2027')),now);expect(r.event?.date).toBe('2027-12-13');});
test('both sources publish by region and hide at end, sold-out or 48 hours',async()=>{const la=(await parseLacmaEvents(laCard(),ctx(laDetail()),now))[0],sf=(await parseSfmomaEvents(sfCard(),ctx(sfDetail()),now))[0];const records=[la,sf,{...sf,sourceRecordId:'sold',event:{...sf.event!,status:'sold_out' as const}}].map(r=>finalize(r,{fetchedAt:now.toISOString(),today:'2026-11-25'}));const snap=buildDailySnapshot(records,now);expect(snap.records).toHaveLength(2);expect(snap.records.map(r=>r.regions[0]).sort()).toEqual(['bay-area','los-angeles']);expect(buildDailySnapshot(records,new Date('2026-11-27T20:00:00Z')).records).toHaveLength(0);expect(buildDailySnapshot([finalize(sf,{fetchedAt:'2026-12-13T16:00:00Z',today:'2026-12-13'})],new Date('2026-12-13T22:00:00Z')).records).toHaveLength(0);});
test('official LACMA long card title may be truncated while detail and schema fully agree',async()=>{const full='Gallery Tour: Contemporary Works in Context';const short='Gallery Tour: Contemporary Works ...';const [r]=await parseLacmaEvents(laCard(lu,short),ctx(laDetail().replaceAll(title,full)),now);expect(r.title).toBe(full);await expect(parseLacmaEvents(laCard(lu,'Something else entirely and wrong ...'),ctx(laDetail().replaceAll(title,full)),now)).rejects.toThrow();});
test('SFMOMA schema smart apostrophe matches visible straight apostrophe',async()=>{const [r]=await parseSfmomaEvents(sfCard().replaceAll(title,"Let's build"),ctx(sfDetail().replaceAll(title,"Let's build").replace('"name":"Let\'s build"','"name":"Let’s build"')),now);expect(r.title).toBe("Let's build");});
test('SFMOMA virtual schema contradicting visible museum room is quarantined',async()=>{const h=sfDetail().replace('"location":{"name":"SFMOMA"','"location":{"@type":"VirtualLocation","name":"Virtual"');const [r]=await parseSfmomaEvents(sfCard(),ctx(h),now);expect(r.warnings).toContain('conflicting_event_details');expect(buildDailySnapshot([finalize(r,{fetchedAt:now.toISOString(),today:'2026-11-25'})],now).records).toHaveLength(0);});
test('explicit event 21+ keeps adult restriction and member guest privileges',async()=>{const [r]=await parseSfmomaEvents(sfCard(),ctx(sfDetail('This event is 21+; regular member guest privileges apply.','Free for Members with RSVP.')),now);expect(r.event?.audiences).toEqual(['adults']);expect(r.event?.ageLabel).toContain('21+');expect(r.conditions).toContain('guest privileges');});
test('member discounts do not claim member exclusivity; explicit exclusivity remains',async()=>{const [discount]=await parseSfmomaEvents(sfCard(),ctx(sfDetail('Make art.','Free for members; $20 general admission')),now);expect(discount.event?.priceKind).toBe('mixed');expect(discount.eligibility).not.toContain('仅限会员');const [exclusive]=await parseSfmomaEvents(sfCard(),ctx(sfDetail('Members only.','Free')),now);expect(exclusive.eligibility).toContain('仅限会员');expect(exclusive.event?.priceKind).toBe('mixed');});
test('age recommendations retain the applicable subprogram and caregivers',async()=>{const [r]=await parseSfmomaEvents(sfCard(),ctx(sfDetail('Enjoy Co-Lab. Join the Family Art Walk, designed for children ages 4–11 and their caregivers.')),now);expect(r.event?.ageLabel).toContain('Family Art Walk');expect(r.event?.ageLabel).toContain('caregivers');});

test('LACMA accepts matching start-only schedules and rejects inconsistent ends', async () => {
 const single = laDetail().replace('11:00\\n - Sun, 12/13/2026 - 14:00', '11:00');
 const startOnly = single.replace('Time: 11 AM – 2 PM', 'Time: 11 AM');
 const [row] = await parseLacmaEvents(laCard(), ctx(startOnly), now);
 expect(row.event?.startsAt).toBe('2026-12-13T11:00:00-08:00');
 expect(row.event?.endsAt).toBeNull();
 await expect(parseLacmaEvents(laCard(), ctx(single), now)).rejects.toThrow();
 await expect(parseLacmaEvents(laCard(), ctx(startOnly.replace('12/13/2026 - 11:00','12/13/2026 - 12:00')), now)).rejects.toThrow();
});

test('LACMA omits an off-site screening despite generic museum venue metadata', async () => {
 const detail = laDetail('This in-person screening will take place at an off-site theater. Location details will be shared in the email invitation.');
 expect(await parseLacmaEvents(laCard(), ctx(detail), now)).toEqual([]);
});

test('LACMA online viewing windows are skipped before requiring an in-person time',async()=>{
 const detail=laDetail('You will receive a link to view the film and conversation on the event date.')
  .replace('Sun Dec 13, 2026','Dec 13 – Dec 19, 2026').replace('<li>Time: 11 AM – 2 PM</li>','');
 expect(await parseLacmaEvents(laCard(),ctx(detail),now)).toEqual([]);
});
test('LACMA skips a dated range without individual session times but still validates single days',async()=>{
 const noTime=laDetail().replace('<li>Time: 11 AM – 2 PM</li>','');
 const range=noTime.replace('Sun Dec 13, 2026</time>','Dec 13, 2026 – Jan 15, 2027</time>');
 expect(await parseLacmaEvents(laCard(),ctx(range),now)).toEqual([]);
 await expect(parseLacmaEvents(laCard(),ctx(noTime),now)).rejects.toThrow('time');
});

test('SFMOMA skips shared multi-day previews with a line break in the title',async()=>{
 const preview=sfDetail()
  .replace('<h1>Art making','<h1>Art<br>making')
  .replace('Sunday, Dec 13, 2026','Sunday, Dec 13, noon–5 p.m.<br>Monday, Dec 14, 10 a.m.–noon')
  .replace('2026-12-13T14:00:00','2026-12-14T12:00:00');
 const another=su.replace('art-making','preview');
 const list=sfCard(another)+sfCard();
 const rows=await parseSfmomaEvents(list,{get:async url=>({body:url===another?preview.replaceAll(su,another):sfDetail()})},now);
 expect(rows.map(row=>row.sourceUrl)).toEqual([su]);
});
