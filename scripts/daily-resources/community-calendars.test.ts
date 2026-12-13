import {test,expect} from 'bun:test';
import {parseLaCountyData,parseLaCountyEvents,parsePresidioDetail,parsePresidioEvents,communityUrls} from './community-calendars';
import la from './fixtures/lacounty-events.json';
import yoga from './fixtures/presidio-detail.json';
import talk from './fixtures/presidio-talk.json';
import habitat from './fixtures/presidio-habitat.json';
import fort from './fixtures/presidio-fort.json';
const html=(p:unknown)=>`<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({props:{pageProps:{pageData:p}}})}</script>`;
const clone=<T>(x:T):T=>JSON.parse(JSON.stringify(x));
const now=new Date('2026-11-17T16:00:00Z');
test('LA County ignores off-site entries without a library while preserving on-site validation',async()=>{
 const missingBranch={...la[0],library:''};
 const rows=await parseLaCountyData(JSON.stringify([{...missingBranch,venue_type:'external'},la[0]]),now);
 expect(rows.map(r=>r.title)).toEqual([la[0].title]);
 await expect(parseLaCountyData(JSON.stringify([missingBranch]),now)).rejects.toThrow('identity missing');
});
test('LA County keeps explicit ages, guardian and booking terms with Pacific time',async()=>{
 const rows=await parseLaCountyData(JSON.stringify(la),now);const r=rows[0];
 expect(r.event?.startsAt).toBe('2026-11-17T10:00:00-08:00');expect(r.event?.audiences).toEqual(['children']);
 expect(r.event?.ageLabel).toContain('2 - 5');expect(r.conditions).toContain('parent or caregiver');expect(r.event?.booking).toBe('required');
 expect(r.event?.priceKind).toBe('unknown');expect(rows[4].event?.audiences).toEqual(['teens']);
});
test('LA County excludes cancelled, full despite waitlists, and closed registrations at publication',async()=>{
 const rows=await parseLaCountyData(JSON.stringify(la),now);expect(rows[2].event?.status).toBe('sold_out');expect(rows[3].event?.status).toBe('cancelled');
 const r=clone(la[0]);r.close_registration='2026-11-17 07:00:00';expect((await parseLaCountyData(JSON.stringify([r]),now))[0].event?.status).toBe('registration_closed');
});
test('LA County rejects bad dates and foreign URLs; omits private, virtual and rescheduled old slots',async()=>{
 const bad=clone(la[0]);bad.event_start='2026-02-30 10:00:00';await expect(parseLaCountyData(JSON.stringify([bad]),now)).rejects.toThrow();
 bad.event_start=la[0].event_start;bad.url='https://example.com/event/17422416';await expect(parseLaCountyData(JSON.stringify([bad]),now)).rejects.toThrow();
 expect(await parseLaCountyData(JSON.stringify([{...la[0],private_event:'1'},{...la[0],changed:'2'},{...la[0],event_type:'VIRTUAL'}]),now)).toEqual([]);
});
test('LA County uses only the public page-linked calendar request with private=false',async()=>{
 let requested='';await parseLaCountyEvents("client: 'lacountylibrary', timezone:'America/Los_Angeles', gridDate: '2026-11-17'",{get:async u=>{requested=u;return{body:JSON.stringify(la)}}});
 const url=new URL(requested);expect(url.origin).toBe(new URL(communityUrls.laCounty).origin);expect(url.pathname).toBe('/eeventcaldata');expect(JSON.parse(url.searchParams.get('req')!).private).toBe(false);expect(JSON.parse(url.searchParams.get('req')!).days).toBe(7);
});
test('Presidio preserves explicit all ages and consent/meeting requirements without inventing yoga ages',async()=>{
 const y=(await parsePresidioDetail(html(yoga),'https://presidio.gov'+yoga.url))[0];expect(y.event?.audiences).toEqual(['unspecified']);expect(y.event?.booking).toBe('required');expect(y.conditions).toContain('paid parking');
 const h=(await parsePresidioDetail(html(habitat),'https://presidio.gov'+habitat.url))[0];expect(h.event?.audiences).toEqual(['all-ages']);expect(h.event?.priceKind).toBe('free');expect(h.conditions).toContain('Volunteer Agreement Form');expect(h.event?.venue).toContain('Location confirmed');
 const t=(await parsePresidioDetail(html(talk),'https://presidio.gov'+talk.url))[0];expect(t.event?.endsAt).toBe('2026-11-17T15:30:00-08:00');
});
test('Presidio multiple daily talks become three fifteen-minute sessions',async()=>{
 const rows=await parsePresidioDetail(html(fort),'https://presidio.gov'+fort.url);expect(rows).toHaveLength(3);expect(rows.map(r=>r.event?.startsAt?.slice(11,16))).toEqual(['11:30','13:30','14:30']);
 expect(rows[0].event?.endsAt).toBe('2026-11-20T11:45:00-08:00');expect(rows[0].event?.booking).toBe('not_required');expect(new Set(rows.map(r=>r.sourceRecordId)).size).toBe(3);
});
test('Presidio rejects conflicting dates, off-host URLs, malformed structure and ambiguous multiple sessions',async()=>{
 await expect(parsePresidioDetail(html(talk),'https://example.com'+talk.url)).rejects.toThrow();
 const bad=clone(talk);bad.schema.event.eventSchedule.startDate='2026-11-18';await expect(parsePresidioDetail(html(bad),'https://presidio.gov'+talk.url)).rejects.toThrow();
 await expect(parsePresidioEvents('<html>Unavailable</html>',{get:async()=>({body:''})})).rejects.toThrow();
 const f=clone(fort);f.block=[];await expect(parsePresidioDetail(html(f),'https://presidio.gov'+f.url)).rejects.toThrow();
});
test('Presidio list reads concrete featured occurrences, bounds one-hop discovery and validates list/detail dates',async()=>{
 const card={card_url:talk.url,Heading:talk.tribe_events.heading,cal_event_start_date:'2026-11-17 15:00:00',current_wp_time:'2026-11-17 08:00:00'};
 const list={block:[{acf_fc_layout:'featured_cards',data:{featured_cards:{select_content_type:'tribe_events',select_card:[card]}}}]};
 const calls:string[]=[];const rows=await parsePresidioEvents(html(list),{get:async u=>{calls.push(u);return{body:html(talk)}}});expect(rows).toHaveLength(1);expect(calls).toHaveLength(1);
 card.cal_event_start_date='2026-11-18 15:00:00';await expect(parsePresidioEvents(html(list),{get:async()=>({body:html(talk)})})).rejects.toThrow();
});

test('public snapshot hides full, cancelled and stale new-source events',async()=>{
 const {finalize}=await import('./model');const {buildDailySnapshot}=await import('./publication');
 const rows=await parseLaCountyData(JSON.stringify(la),now);
 const records=rows.map(r=>finalize(r,{fetchedAt:now.toISOString(),today:'2026-11-17'}));
 const visible=buildDailySnapshot(records,now).records;
 expect(visible.some(r=>r.id===records[2].id||r.id===records[3].id)).toBe(false);expect(visible.length).toBeGreaterThan(0);
 expect(buildDailySnapshot(records,new Date('2026-11-20T16:00:00Z')).records).toHaveLength(0);
});
test('Presidio discovery is bounded at twelve details even with a large related carousel',async()=>{
 const card={card_url:talk.url,Heading:talk.tribe_events.heading,cal_event_start_date:'2026-11-17 15:00:00',current_wp_time:'2026-11-17 08:00:00'};
 const related=Array.from({length:30},(_,i)=>({...card,card_url:`/explore/events/talk-${i}/2026-11-17/`,Heading:`Talk ${i}`}));
 const list={block:[{acf_fc_layout:'featured_cards',data:{featured_cards:{select_content_type:'tribe_events',select_card:[card]}}}]};let calls=0;
 const rows=await parsePresidioEvents(html(list),{get:async url=>{calls++;const c=related.find(c=>'https://presidio.gov'+c.card_url===url)??card;const p=clone(talk);p.url=c.card_url;p.tribe_events.heading=c.Heading;p.schema.event.name=c.Heading;(p.block as unknown[]).push({data:{card_carousel:{select_card_tags:related}}});return{body:html(p)}}});
 expect(calls).toBe(12);expect(rows).toHaveLength(12);
});
test('Presidio specific age guidance is preserved and never promoted to all ages',async()=>{
 const p=clone(talk);p.tribe_events.event_age_guidance='<p>Recommended for ages 12 and up.</p>';
 const r=(await parsePresidioDetail(html(p),'https://presidio.gov'+p.url))[0];expect(r.event?.ageLabel).toContain('12 and up');expect(r.event?.audiences).not.toContain('all-ages');
});
test('LA County does not advertise a Zoom program as a physical branch visit when its type tag is wrong',async()=>{
 const zoom={...la[0],title:'Virtual Book Club',description:'Join us on Zoom for our book discussion.',event_type:'INPERSON'};
 const virtual={...la[0],library:'Virtual Program',event_type:'INPERSON'};
 expect(await parseLaCountyData(JSON.stringify([zoom,virtual]),now)).toEqual([]);
});
test('Presidio page-generation seconds do not invalidate minute-precision event slots',async()=>{
 const card={card_url:talk.url,Heading:talk.tribe_events.heading,cal_event_start_date:'2026-11-17 15:00:00',current_wp_time:'2026-11-17 08:05:42'};
 const list={block:[{acf_fc_layout:'featured_cards',data:{featured_cards:{select_content_type:'tribe_events',select_card:[card]}}}]};
 expect(await parsePresidioEvents(html(list),{get:async()=>({body:html(talk)})})).toHaveLength(1);
 card.current_wp_time='2026-11-17 08:05:60';await expect(parsePresidioEvents(html(list),{get:async()=>({body:html(talk)})})).rejects.toThrow();
});
test('Presidio supports official numbered occurrences while retaining date and host checks',async()=>{
 const p=clone(talk);p.url='/explore/events/park-ranger-campfire-talks-2/2026-11-17/1/';
 expect(await parsePresidioDetail(html(p),'https://presidio.gov'+p.url)).toHaveLength(1);
 p.schema.event.eventSchedule.startDate='2026-11-18';await expect(parsePresidioDetail(html(p),'https://presidio.gov'+p.url)).rejects.toThrow();
});
test('Presidio retains required supplies and quarantines the known stale Fleet Week cleanup description',async()=>{
 const p=clone(habitat);p.block[0].data.long_description.long_desc+='<p>What to bring:</p><ul><li>Sturdy closed-toe shoes</li><li>A bottle of water</li></ul>';
 const rows=await parsePresidioDetail(html(p),'https://presidio.gov'+p.url);expect(rows[0].conditions).toContain('Sturdy closed-toe shoes');
 p.url='/explore/events/litter-pickup-on-the-presidio-tunnel-tops/2026-11-18/';p.block[0].data.long_description.long_desc='<p>San Francisco Fleet Week brings thousands of visitors to enjoy the air show.</p>';
 const held=await parsePresidioDetail(html(p),'https://presidio.gov'+p.url);expect(held[0].warnings).toContain('conflicting_event_details');
 const {finalize}=await import('./model');const {buildDailySnapshot}=await import('./publication');expect(buildDailySnapshot(held.map(r=>finalize(r,{fetchedAt:now.toISOString(),today:'2026-11-17'})),now).records).toHaveLength(0);
});
test('LA County month ranges are infants, not teens or adults; year ranges remain unchanged',async()=>{
 for(const label of ['For ages 0 - 18 months with their parent or caregiver.','For ages 0 - 24 months with an adult caregiver.']){
  const r={...clone(la[0]),description:label,agesArray:['Babies']};const [row]=await parseLaCountyData(JSON.stringify([r]),now);
  expect(row.event?.audiences).toEqual(['children']);expect(row.event?.ageLabel).toContain('months');expect(row.conditions).toContain('caregiver');
 }
 const [teen]=await parseLaCountyData(JSON.stringify([{...clone(la[0]),description:'For ages 13 - 17 years.'}]),now);expect(teen.event?.audiences).toEqual(['teens']);
});
test('Presidio reads explicit public price and volunteer ages from the event description',async()=>{
 const p=clone(habitat);
 p.tribe_events.event_price='';p.tribe_events.event_age_guidance='';
 const details=p.block[0].data.long_description;
 details.long_desc='<p>This event is free and open to the public, but registration is required.</p><p>All ages are welcome at this volunteer program! Volunteers under the age of 15 must be accompanied by an adult.</p>';
 const read=async()=>(await parsePresidioDetail(html(p),'https://presidio.gov'+p.url))[0];
 const row=await read();
 expect(row.event?.audiences).toEqual(['all-ages']);expect(row.event?.priceKind).toBe('free');
 expect(row.event?.booking).toBe('required');expect(row.conditions).toContain('under the age of 15');
 details.long_desc='<p>This event is free for members. All experience levels are welcome.</p>';
 const conditional=await read();
 expect(conditional.event?.audiences).toEqual(['unspecified']);expect(conditional.event?.priceKind).not.toBe('free');
});
