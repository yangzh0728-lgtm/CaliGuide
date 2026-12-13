import {dailyCardCopy} from '../i18n/dailyCardCopy';
import {dailyLocalDate,type DailyEvent} from '../lib/dailyResources';
import {dailyEventCopy} from '../i18n/dailyEventCopy';
export function DailyEventInfo({event,language,compact=false}:{event:DailyEvent;language:string;compact?:boolean}){
 const copy=dailyEventCopy[language as keyof typeof dailyEventCopy];
 const locale=language==='yue'?'zh-HK':language;
 const card=dailyCardCopy[language as keyof typeof dailyCardCopy];
 const dates=`${event.date}${event.endDate&&event.endDate!==event.date?` – ${event.endDate}`:''}`;
 const start=event.startsAt?new Date(event.startsAt).toLocaleString(locale,{timeZone:'America/Los_Angeles',year:'numeric',month:'short',day:'numeric',weekday:'short',hour:'numeric',minute:'2-digit'}):dates;
 const end=event.endsAt?new Date(event.endsAt).toLocaleString(locale,{timeZone:'America/Los_Angeles',...(dailyLocalDate(new Date(event.endsAt))!==event.date?{year:'numeric',month:'short',day:'numeric'} as const:{}),hour:'numeric',minute:'2-digit'}):null;
 if(compact)return <div className="mt-3 space-y-1.5 text-sm">
  <p className="font-medium">{start}{end?` – ${end}`:''}</p>
  <p className="text-on-surface-variant">{card[event.priceKind]}</p>
  {event.booking==='required'&&<p className="text-xs font-medium text-primary">{copy.required}</p>}
 </div>;
 return <div className="mt-4 space-y-3 rounded-xl bg-surface-container-low p-3 text-sm">
  <div><h3 className="text-xs font-semibold text-on-surface-variant">{copy.when}</h3><p className="mt-1 font-semibold">{start}{end?` – ${end}`:''}</p>{event.timeLabel&&event.timeLabel!==dates&&<p className="mt-2 text-on-surface-variant">{event.timeLabel}</p>}</div>
  <div><h3 className="text-xs font-semibold text-on-surface-variant">{copy.audience}</h3><p className="mt-1">{event.audiences.map(a=>copy[a]).join(' · ')}</p></div>
  <div><h3 className="text-xs font-semibold text-on-surface-variant">{copy.cost}</h3><p className="mt-1">{event.priceLabel || card[event.priceKind]}</p>{event.priceKind==='free'&&<p className="mt-1 text-xs leading-5 text-on-surface-variant">{copy.freeNote}</p>}</div>
  <div><h3 className="text-xs font-semibold text-on-surface-variant">{copy.booking}</h3><p className="mt-1">{copy[event.booking]}</p></div>
 </div>;
}
