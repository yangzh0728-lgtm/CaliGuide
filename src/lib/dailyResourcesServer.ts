import {readFile} from 'node:fs/promises';
import type {RequestHandler} from 'express';
import {isDailyVisible,parseDailySnapshot} from './dailyResources';
export function createDailyResourcesHandler(file:string,now:()=>Date=()=>new Date()):RequestHandler{
 return async(_req,res)=>{
  res.set('Cache-Control','no-store');
  try{
   const snapshot=parseDailySnapshot(JSON.parse(await readFile(file,'utf8')));
   const current=now();
   res.json({...snapshot,servedAt:current.toISOString(),records:snapshot.records.filter(r=>isDailyVisible(r,current))});
  }catch{
   res.status(503).json({error:'Daily resources are temporarily unavailable.'});
  }
 };
}
