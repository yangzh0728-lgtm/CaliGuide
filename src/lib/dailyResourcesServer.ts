import {readFile, stat} from 'node:fs/promises';
import type {RequestHandler} from 'express';
import {isDailyVisible,parseDailySnapshot} from './dailyResources';
import {dailyTexts} from './dailyTranslation';
import {createDailyTranslator} from './dailyTranslationServer';
import {isLanguageCode} from '../i18n/translations';
export function createDailyResourcesHandler(file:string,now:()=>Date=()=>new Date()):RequestHandler{
 const translate = createDailyTranslator();
 let fileVersion = '';
 let loaded: ReturnType<typeof parseDailySnapshot> | undefined;
 return async(req,res)=>{
  res.set('Cache-Control','no-store');
  try{
   const info = await stat(file, {bigint:true});
   const version = [info.ino, info.mtimeNs, info.size].join(':');
   if (!loaded || fileVersion !== version) {
     loaded = parseDailySnapshot(JSON.parse(await readFile(file, 'utf8')));
     fileVersion = version;
   }
   const snapshot = loaded;
   const current=now();
   if (req.query.id !== undefined) {
     const {id, lang, scope} = req.query;
     if (typeof id !== 'string' || typeof lang !== 'string' || !isLanguageCode(lang) ||
         (scope !== 'title' && scope !== 'details')) { res.sendStatus(400); return; }
     const row = snapshot.records.find(record => record.id === id && isDailyVisible(record,current));
     if (!row) { res.sendStatus(404); return; }
     const dictionary = await translate(dailyTexts(row,scope === 'details'),lang);
     res.json({dictionary, checkedAt:row.checkedAt}); return;
   }
   res.json({...snapshot,servedAt:current.toISOString(),records:snapshot.records.filter(r=>isDailyVisible(r,current))});
  }catch{
   res.status(503).json({error:'Daily resources are temporarily unavailable.'});
  }
 };
}
