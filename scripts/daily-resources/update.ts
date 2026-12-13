import {mkdir,open,readFile,rename,rm,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {resolve,join} from 'node:path';
import {buildDailySnapshot} from './publication';
import {finalize,localDate,type Resource,type ResourceRecord} from './model';
const args=process.argv.slice(2);
if(args.some(a=>a!=='--publish-only'))throw new Error('Usage: bun --no-env-file scripts/daily-resources/update.ts [--publish-only]');
const output=resolve('artifacts/daily-resources');
await mkdir(output,{recursive:true});
const lockPath=join(output,'.update.lock');
const lock=await open(lockPath,'wx');
await lock.writeFile(JSON.stringify({pid:process.pid,startedAt:new Date().toISOString()}));
async function run(file:string){
 return await new Promise<number>((done,reject)=>{
  const child=spawn(process.execPath,['--no-env-file',file],{stdio:'inherit'});
  const timeout=setTimeout(()=>child.kill('SIGTERM'),9*60*1000);
  child.once('error',error=>{clearTimeout(timeout);reject(error)});
  child.once('exit',code=>{clearTimeout(timeout);done(code??1)});
 });
}
try{
 let crawlExit=0,discoveryExit=0;
 if(!args.includes('--publish-only')){
  crawlExit=await run('scripts/daily-resources/run.ts');
  discoveryExit=await run('scripts/daily-resources/discover.ts');
 }
 const archive=JSON.parse(await readFile(join(output,'latest.json'),'utf8'));
 if(archive.schemaVersion!==1||!Array.isArray(archive.records))throw new Error('Invalid crawler archive');
 const reviewed=JSON.parse(await readFile('scripts/daily-resources/reviewed-offers.json','utf8')) as Array<Resource&{checkedAt:string}>;
 const now=new Date();
 const manual=reviewed.map(({checkedAt,...row})=>finalize(row,{today:localDate(now),fetchedAt:checkedAt}));
 const snapshot=buildDailySnapshot([...archive.records as ResourceRecord[],...manual],now,archive.finishedAt);
 const target=resolve(process.env.DAILY_RESOURCES_FILE || 'public/daily/resources.json');
 await mkdir(resolve(target,'..'),{recursive:true});
 const temp=target+`.${process.pid}.tmp`;
 await writeFile(temp,JSON.stringify(snapshot,null,2)+'\n');
 await rename(temp,target);
 const report={finishedAt:now.toISOString(),lastCrawledAt:snapshot.lastCrawledAt,crawlExit,discoveryExit,published:snapshot.records.length,archived:archive.records.length,reviewed:manual.length,output:target};
 await writeFile(join(output,'publication-report.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report));
 if(crawlExit||discoveryExit)process.exitCode=1;
}finally{await lock.close();await rm(lockPath);}
