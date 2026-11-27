import {expect,test} from 'bun:test';
import express from 'express';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createDailyResourcesHandler} from './dailyResourcesServer';
import {getAppRouteFromPath,shouldRequireAuthentication} from './appRoutes';
import {getPageMetadataFromPath,getPublicSitemapPaths} from './pageMetadata';
test('daily route and metadata remain public',()=>{
 const route=getAppRouteFromPath('/daily');expect(route).toEqual({page:'daily'});
 expect(shouldRequireAuthentication(route!,false)).toBe(false);
 expect(getPageMetadataFromPath('/daily')?.noIndex).toBe(false);
 expect(getPublicSitemapPaths()).toContain('/daily');
});
test('API retires records without refresh, reloads changed files, and fails closed on corrupt data',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'caliguide-daily-'));const file=join(dir,'data.json');
 let now=new Date('2026-11-12T07:59:59Z');
 const row={id:'1',sourceId:'test',title:'Offer',category:'coupons',regions:['los-angeles'],sourceUrl:'https://example.org',redeemUrl:null,address:null,eligibility:[],conditions:[],schedule:[],deadline:{date:'2026-11-11',at:null,basis:'official'},startsOn:null,checkedAt:'2026-11-11T20:00:00Z',hideAfter:'2026-11-20T20:00:00Z',confirmationRequired:true,origin:'crawler'};
 const write=async(records:unknown[])=>writeFile(file,JSON.stringify({schemaVersion:1,generatedAt:'2026-11-11T20:00:00Z',records}));
 await write([row]);const app=express();app.get('/api/daily-resources',createDailyResourcesHandler(file,()=>now));const server=app.listen(0,'127.0.0.1');
 try{
  await new Promise<void>((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)});
  const address=server.address();if(!address||typeof address==='string')throw new Error('No listener');const url=`http://127.0.0.1:${address.port}/api/daily-resources`;
  const first=await fetch(url);expect(first.headers.get('cache-control')).toBe('no-store');expect((await first.json()).records).toHaveLength(1);
  now=new Date('2026-11-12T08:00:00Z');expect((await (await fetch(url)).json()).records).toHaveLength(0);
  await write([{...row,deadline:{date:'2026-11-13',at:null,basis:'official'}}]);expect((await (await fetch(url)).json()).records).toHaveLength(1);
  await writeFile(file,'broken json');const broken=await fetch(url);expect(broken.status).toBe(503);expect(await broken.text()).not.toContain(dir);
 }finally{server.closeAllConnections();await new Promise<void>(done=>server.close(()=>done()));await rm(dir,{recursive:true,force:true});}
});
