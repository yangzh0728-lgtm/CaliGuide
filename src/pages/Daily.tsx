import type {LanguageCode} from '../i18n/translations';
import {dailyTranslationCopy} from '../i18n/dailyTranslationCopy';
import {useDailyTranslation} from '../components/useDailyTranslation';
import {dailyCardCopy} from '../i18n/dailyCardCopy';
import {dailyNotices} from '../i18n/dailyNotices';
import { EVENT_TOPICS, getEventTopics, isEventTopic, type EventTopic } from '../lib/eventTopics';
import { eventTopicCopy } from '../i18n/eventTopicCopy';
import {useCallback,useEffect,useMemo,useState} from 'react';
import {ArrowUpRight,CalendarDays,Gift,MapPin,RefreshCw,Search,Utensils,Leaf,Wrench,Ticket,HandHeart,Package} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import {dailyCopy,type DailyCopy} from '../i18n/dailyCopy';
import {dailyEventCopy} from '../i18n/dailyEventCopy';
import {DailyEventInfo} from '../components/DailyEventInfo';
import {DAILY_REGIONS,isDailyRegion,DAILY_CATEGORIES,EVENT_AUDIENCES,dailyLocalDate,filterDailyResources,parseDailySnapshot,type EventAudience,type DailyCategory,type DailyRegion,type DailyResource,type DailySnapshot} from '../lib/dailyResources';
import {resolveApiUrl} from '../lib/apiUrl';
const icons={events:CalendarDays,food:Utensils,coupons:Ticket,garden:Leaf,'free-goods':Package,borrowing:Wrench,culture:Ticket,services:HandHeart};
function initialFilters(){
 const p=new URLSearchParams(window.location.search);
 const region=p.get('region'),category=p.get('category');
 const age=p.get('age'), topic=p.get('topic');
 return {eventTopic:(isEventTopic(topic)?topic:'all') as EventTopic|'all',region:(isDailyRegion(region)?region:'all') as DailyRegion|'all',category:(DAILY_CATEGORIES.includes(category as DailyCategory)?category:'all') as DailyCategory|'all',query:p.get('q')??'',audience:(EVENT_AUDIENCES.includes(age as EventAudience)?age:'all') as EventAudience|'all',freeOnly:p.get('free')==='1'};
}
export default function Daily(){
 const {language}=useLanguage();const copy=dailyCopy[language];const notice=dailyNotices[language];const card=dailyCardCopy[language];const ec=dailyEventCopy[language];const topicCopy=eventTopicCopy[language];
 const [filters,setFilters]=useState(initialFilters);
 const [data,setData]=useState<DailySnapshot|null>(null);
 const [error,setError]=useState(false);const [loading,setLoading]=useState(true);
 const [limit,setLimit]=useState(24);const [now,setNow]=useState(()=>new Date());
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
  const p=new URLSearchParams(window.location.search);
  for(const [key,value] of Object.entries({region:filters.region,category:filters.category,q:filters.query,topic:filters.category==='events'?filters.eventTopic:'all',age:filters.category==='events'?filters.audience:'all',free:filters.category==='events'&&filters.freeOnly?'1':''})){
   if(value && value!=='all')p.set(key,value);else p.delete(key);
  }
  const query=p.toString();window.history.replaceState(window.history.state,'',window.location.pathname+(query?'?'+query:''));setLimit(24);
 },[filters]);
 useEffect(()=>{
  const controller=new AbortController();let disposed=false;
  async function load(){
   setLoading(true);
   try{
    let response=await fetch(resolveApiUrl('/api/daily-resources'),{signal:controller.signal,cache:'no-store'});
    if(response.status===404 || (response.ok&&!response.headers.get('content-type')?.includes('application/json')))response=await fetch('/daily/resources.json',{signal:controller.signal,cache:'no-store'});
    if(!response.ok)throw new Error('Unavailable');
    const parsed=parseDailySnapshot(await response.json());
    if(!disposed){setData(parsed);setError(false);setNow(new Date());}
   }catch(e){if(!disposed && !controller.signal.aborted)setError(true);}
   finally{if(!disposed)setLoading(false);}
  }
  void load();
  const refresh=setInterval(()=>void load(),5*60*1000);
  const tick=setInterval(()=>setNow(new Date()),1000);
  const wake=()=>{if(!document.hidden){setNow(new Date());void load();}};
  document.addEventListener('visibilitychange',wake);
  return()=>{disposed=true;controller.abort();clearInterval(refresh);clearInterval(tick);document.removeEventListener('visibilitychange',wake);};
 },[revision]);
 const rows=useMemo(()=>filterDailyResources(data?.records??[],filters,now),[data,filters,now]);
 const lastCrawl = useMemo(() => data?.lastCrawledAt ?? data?.records.reduce((latest, record) =>
   record.origin === 'crawler' && record.checkedAt > latest ? record.checkedAt : latest, ''), [data]);
 const updateCopy = dailyTranslationCopy[language];
 const setRegion=useCallback((region:DailyRegion|'all')=>setFilters(f=>({...f,region})),[]);
 return <section className="px-4 pb-10 pt-24 sm:px-6" aria-labelledby="daily-title">
  <header className="rounded-3xl bg-primary px-6 py-8 text-white sm:px-9">
   <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/25 px-3 py-1 text-xs"><Gift size={15}/>{copy.summary}</div>
   <h1 id="daily-title" className="max-w-xl text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
   <p className="mt-3 max-w-2xl text-sm leading-6 text-white/85">{copy.subtitle}</p>
   {lastCrawl && <p className="mt-4 inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-white/15 px-3 py-2 text-sm">
    <RefreshCw size={15} aria-hidden="true"/><strong>{updateCopy.updated}</strong>
    <time dateTime={lastCrawl}>{new Intl.DateTimeFormat(language==='yue'?'zh-HK':language, {timeZone:'America/Los_Angeles',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(lastCrawl))}</time>
    <span>({updateCopy.zone})</span>
   </p>}
   <div role="group" aria-label={copy.region} className="mt-6 flex flex-wrap gap-2">
    {(['all',...DAILY_REGIONS] as const).map(region=><button key={region} aria-pressed={filters.region===region} onClick={()=>setRegion(region)} className={`rounded-full px-4 py-2 text-sm font-semibold transition ${filters.region===region?'bg-white text-primary':'border border-white/35 text-white hover:bg-white/10'}`}>{region==='all'?copy.allRegions:region==='los-angeles'?copy.la:region==='san-diego'?copy.sd:copy.bay}</button>)}
   </div>
  </header>
  <div className="mt-5 grid grid-cols-2 gap-3" aria-label={ec.entry}>
   <button aria-pressed={filters.category!=='events'} onClick={()=>setFilters(f=>({...f,category:'all'}))} className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-4 text-sm font-bold ${filters.category!=='events'?'border-primary bg-white text-primary':'border-outline-variant bg-white'}`}><Gift size={19}/>{ec.resources}</button>
   <button aria-pressed={filters.category==='events'} onClick={()=>setFilters(f=>({...f,category:'events',query:''}))} className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-4 text-sm font-bold ${filters.category==='events'?'border-primary bg-primary text-white':'border-outline-variant bg-white text-primary'}`}><CalendarDays size={19}/>{ec.entry}</button>
  </div>
  {filters.category==='events'&&<div className="mt-5 rounded-2xl border border-outline-variant bg-white p-5"><h2 className="text-xl font-bold">{ec.heading}</h2><p className="mt-2 text-sm leading-6 text-on-surface-variant">{ec.intro}</p>
   <div role="group" aria-label={topicCopy.label} className="mt-4 flex flex-wrap gap-2">
    {(['all',...EVENT_TOPICS] as const).map(topic=><button key={topic} type="button" aria-pressed={filters.eventTopic===topic} onClick={()=>setFilters(f=>({...f,eventTopic:topic}))} className={`min-h-10 rounded-full border px-3 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${filters.eventTopic===topic?'border-primary bg-primary text-white':'border-outline-variant bg-white text-on-surface-variant hover:border-primary hover:text-primary'}`}>{topicCopy[topic]}</button>)}
   </div>
   <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-outline-variant/60 pt-4"><label className="flex items-center gap-2 text-sm font-semibold">{ec.audience}<select value={filters.audience} onChange={e=>setFilters(f=>({...f,audience:e.target.value as EventAudience|'all'}))} className="max-w-full rounded-lg border border-outline-variant bg-white p-2">{(['all',...EVENT_AUDIENCES] as const).map(a=><option key={a} value={a}>{ec[a]}</option>)}</select></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={filters.freeOnly} onChange={e=>setFilters(f=>({...f,freeOnly:e.target.checked}))}/>{ec.freeOnly}</label></div></div>}
  <div className="my-6 space-y-4">
   <label className="flex items-center gap-3 rounded-xl border border-outline-variant bg-white px-4 py-3"><Search size={18} className="text-on-surface-variant"/><span className="sr-only">{copy.search}</span><input type="search" value={filters.query} onChange={e=>setFilters(f=>({...f,query:e.target.value}))} placeholder={copy.search} className="w-full min-w-0 bg-transparent text-sm outline-none"/></label>
   {filters.category!=='events'&&<div role="group" aria-label={copy.category} className="flex flex-wrap gap-2">
    {(['all',...DAILY_CATEGORIES.filter(c=>c!=='events')] as const).map(category=><button key={category} aria-pressed={filters.category===category} onClick={()=>setFilters(f=>({...f,category}))} className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${filters.category===category?'bg-secondary-container text-on-secondary-container':'bg-white text-on-surface-variant hover:bg-surface-container-high'}`}>{copy[category]}</button>)}
   </div>}
  </div>
  <div className="mb-4 flex items-center justify-between gap-3 text-sm text-on-surface-variant"><p role="status">{loading&&!data?copy.loading:`${rows.length} ${copy.results}`}</p><button onClick={()=>setRevision(r=>r+1)} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 hover:bg-surface-container-high disabled:opacity-50"><RefreshCw size={14}/>{copy.refresh}</button></div>
  {error&&<div role="alert" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">{copy.error} <button className="font-bold underline" onClick={()=>setRevision(r=>r+1)}>{copy.retry}</button></div>}
  <div className="grid items-start gap-4 sm:grid-cols-2">{rows.slice(0,limit).map(row=><DailyCard key={language+':'+row.id} row={row} copy={copy} language={language} now={now}/>)}</div>
  {!loading&&!error&&!rows.length&&<div className="rounded-2xl border border-dashed border-outline-variant px-5 py-12 text-center"><Gift className="mx-auto text-on-surface-variant"/><h2 className="mt-4 text-xl font-bold">{filters.category==='events'?card.empty:copy.empty}</h2><p className="mt-2 text-sm">{filters.category==='events'?card.emptyHelp:copy.emptyHelp}</p><button className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white" onClick={()=>setFilters(f=>({...f,region:'all',category:f.category==='events'?'events':'all',eventTopic:'all',query:'',audience:'all',freeOnly:false}))}>{copy.reset}</button></div>}
  {rows.length>limit&&<div className="mt-6 text-center"><button className="rounded-full border border-outline-variant bg-white px-6 py-3 text-sm font-semibold" onClick={()=>setLimit(n=>n+24)}>{copy.more} ({Math.min(24,rows.length-limit)})</button></div>}
  <footer aria-labelledby="daily-disclaimer-title" className="mt-10 border-t border-outline-variant pt-5 text-xs leading-6 text-on-surface-variant">
   <h2 id="daily-disclaimer-title" className="mb-2 text-sm font-semibold text-on-surface">{notice.disclaimer}</h2>
   <p>{notice.resource}</p>
   <p className="mt-1">{notice.event}</p>
   <p className="mt-2">{copy.timezone}</p>
   <a href={`/disclaimer?lang=${language}`} className="mt-2 inline-block font-semibold text-primary underline underline-offset-2">{notice.disclaimer}<ArrowUpRight size={13} className="ml-1 inline"/></a>
  </footer>
 </section>;
}
function DailyCard({row:source,copy,language,now}:{key?:string;row:DailyResource;copy:DailyCopy;language:LanguageCode;now:Date}){
 const translation=useDailyTranslation(source,language);
 const {row}=translation;
 const translationCopy=dailyTranslationCopy[language];
 const notice=dailyNotices[language as keyof typeof dailyNotices];
 const card=dailyCardCopy[language as keyof typeof dailyCardCopy];
 const sourceHost=new URL(row.sourceUrl).hostname.replace(/^www\./,'');
 const ec=dailyEventCopy[language as keyof typeof dailyEventCopy];
 const topicCopy=eventTopicCopy[language as keyof typeof eventTopicCopy];
 const Icon=icons[row.category];const upcoming=Boolean(row.startsOn&&row.startsOn>dailyLocalDate(now));
 const locale=language==='yue'?'zh-HK':language;
 const checked=new Date(row.checkedAt).toLocaleString(locale,{timeZone:'America/Los_Angeles',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
 const deadline=row.deadline.at?new Date(row.deadline.at).toLocaleString(locale,{timeZone:'America/Los_Angeles',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'}):row.deadline.date;
 return <article lang={translation.machineTranslated ? language+'-x-mtfrom-und' : undefined} ref={translation.ref} data-daily-id={row.id} className="overflow-hidden rounded-2xl border border-outline-variant bg-white shadow-sm">
  <div className="p-5">
   <div className="mb-3 flex flex-wrap items-center gap-2 text-xs"><span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container px-2.5 py-1 font-semibold text-primary"><Icon size={14}/>{row.category==='events'?ec.entry:copy[row.category]}</span><span className="text-on-surface-variant">{row.regions.map(r=>r==='los-angeles'?copy.la:r==='san-diego'?copy.sd:copy.bay).join(' · ')}</span>{upcoming&&<span className="rounded-full bg-blue-50 px-2 py-1 text-blue-800">{copy.upcoming}</span>}{row.event?.status==='sold_out'&&<span className="rounded-full bg-amber-50 px-2 py-1 text-amber-900">{ec.soldOut}</span>}</div>
   {row.category==='events'&&<div className="mb-2 flex flex-wrap gap-1.5">{getEventTopics(source.title).map(topic=><span key={topic} className="rounded-md bg-surface-container-low px-2 py-1 text-[11px] font-medium text-on-surface-variant">{topicCopy[topic]}</span>)}</div>}
   <h2 className="text-lg font-bold leading-snug text-on-surface">{row.title}</h2>
   {row.address&&<p className="mt-3 flex items-start gap-1.5 text-sm text-on-surface-variant"><MapPin size={15} className="mt-0.5 shrink-0"/><span className="line-clamp-2">{row.event?.venue||row.address}</span></p>}
   {row.event?<DailyEventInfo event={row.event} language={language} compact/>:<div className="mt-4 rounded-xl bg-surface-container-low p-3 text-sm"><div className="flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant"><CalendarDays size={14}/>{copy.deadline}</div><p className="mt-1 font-medium">{deadline??copy.unknownDeadline}</p>{row.deadline.basis==='estimated'&&<p className="mt-1 text-xs text-amber-800">{copy.estimated}</p>}{upcoming&&<p className="mt-1 text-xs">{copy.starts}: {row.startsOn}</p>}</div>}
   {!row.event&&row.confirmationRequired&&<p className="mt-2 text-xs font-medium text-primary">{copy.confirm}</p>}
   <details onToggle={event=>translation.setExpanded(event.currentTarget.open)} className="group mt-4 border-t border-outline-variant/60 pt-3">
    <summary className="cursor-pointer rounded text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-4"><span className="group-open:hidden">{card.expand}</span><span className="hidden group-open:inline">{card.collapse}</span></summary>
    <div className="mt-3 space-y-4 text-sm leading-6">
     <div className="flex flex-wrap items-center gap-3 text-xs text-on-surface-variant">
      {translation.pending && <span role="status">{translationCopy.pending}</span>}
      {translation.failed && !translation.original && <><span>{translationCopy.unavailable}</span><button className="text-primary underline" onClick={translation.retry}>{translationCopy.retry}</button></>}
      <button type="button" className="text-primary underline" aria-pressed={translation.original} onClick={()=>translation.setOriginal(!translation.original)}>{translation.original?translationCopy.translated:translationCopy.original}</button>
     </div>
     {row.event&&<DailyEventInfo event={row.event} language={language}/>}
     {row.address&&<div><h3 className="font-semibold">{copy.address}</h3><p className="break-words text-on-surface-variant">{row.address}</p></div>}
     <div><h3 className="font-semibold">{row.event?ec.eligibility:copy.eligibility}</h3>{(row.eligibility.length?row.eligibility:[copy.eligibilityUnknown]).map((line,i)=><p className="break-words text-on-surface-variant" key={i}>{line}</p>)}</div>
     <div><h3 className="font-semibold">{row.event?ec.conditions:copy.conditions}</h3>{row.conditions.filter(line=>line!==row.event?.timeLabel).map((line,i)=><p key={i} className="mt-2 break-words text-on-surface-variant">{line}</p>)}</div>
     {row.schedule.length>0&&<div><h3 className="font-semibold">{copy.schedule}</h3>{row.schedule.map((line,i)=><p key={i} className="text-on-surface-variant">{line}</p>)}</div>}
     <p className="text-xs text-on-surface-variant">{row.origin==='source_review'?copy.reviewed:copy.fetched} {checked}</p>
     {row.redeemUrl&&<a href={row.redeemUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">{row.event?ec.details:copy.redeem}<ArrowUpRight size={14}/></a>}
    </div>
   </details>
  </div>
  <div className="flex flex-wrap items-baseline gap-x-2 border-t border-outline-variant px-5 py-3 text-xs text-on-surface-variant"><span>{notice.source}</span><a href={row.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1 break-all font-semibold text-primary hover:underline"><span>{sourceHost}</span><ArrowUpRight size={13} className="shrink-0"/></a>{translation.machineTranslated&&<a href="https://translate.google.com/" target="_blank" rel="noopener noreferrer" className="ml-auto hover:underline">{translationCopy.attribution}</a>}</div>
 </article>;
}
