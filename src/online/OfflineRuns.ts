import {OFFLINE_FEATURE,type ChallengeEvent,type ChallengeSummary} from '../../shared/Challenge';
import type {ApiTransport} from '../../shared/ApiTransport';

/**
 * 2.39: finished runs that never reached the leaderboard (no connection at the start, login failed, or the live
 * upload failed) wait here and are uploaded later — at launch, after a login, when the game comes back to the
 * foreground and every hour while it is open. The server replays them exactly like a live run.
 */
export interface OfflineRun {key:string;rulesVersion:string;seed:number;events:ChallengeEvent[];summary:ChallengeSummary;finishedAt:number}
export interface OfflineStore {read(key:string):unknown;write(key:string,value:unknown):void;remove?(key:string):void}
export const OFFLINE_INDEX_KEY='qiulegeqiu:offline-runs:v1';
const RUN_PREFIX='qiulegeqiu:offline-run:';
/** Best few runs only; WeChat storage allows 1 MB per key and 10 MB in all. */
export const OFFLINE_LIMIT=5;
export const OFFLINE_MAX_CHARS=900_000;
export const OFFLINE_MAX_AGE_MS=30*86400000;
export interface UploadResult {uploaded:number;dropped:number;kept:number;best?:number;error?:string}
type Status={status?:number};
const permanent=(e:unknown)=>{const s=(e as Status).status;return s!==undefined&&[400,404,409,410,413,422].includes(s);};

export class OfflineRuns {
 private uploading?:Promise<UploadResult>;
 constructor(private store:OfflineStore,private api:ApiTransport,private clock:()=>number=()=>Date.now()){}
 private index():{key:string;score:number;finishedAt:number}[]{const raw=this.store.read(OFFLINE_INDEX_KEY);
  return Array.isArray(raw)?raw.filter((r):r is {key:string;score:number;finishedAt:number}=>!!r&&typeof r.key==='string'&&typeof r.score==='number'&&typeof r.finishedAt==='number'):[];}
 private saveIndex(list:{key:string;score:number;finishedAt:number}[]){this.store.write(OFFLINE_INDEX_KEY,list);}
 private drop(key:string){this.saveIndex(this.index().filter(r=>r.key!==key));try{if(this.store.remove)this.store.remove(RUN_PREFIX+key);else this.store.write(RUN_PREFIX+key,'');}catch{/* best effort */}}
 get count(){return this.index().length;}
 has(key:string){return this.index().some(r=>r.key===key);}
 /** Keep a finished run for later. Returns false when it does not fit (too long to store, or not among the best few). */
 add(run:OfflineRun){
  if(!run.events.length||this.has(run.key))return this.has(run.key);
  const text=JSON.stringify(run);if(text.length>OFFLINE_MAX_CHARS)return false;
  const list=this.index().filter(r=>this.clock()-r.finishedAt<OFFLINE_MAX_AGE_MS);
  list.push({key:run.key,score:run.summary.score,finishedAt:run.finishedAt});list.sort((a,b)=>b.score-a.score||a.finishedAt-b.finishedAt);
  const keep=list.slice(0,OFFLINE_LIMIT),out=list.slice(OFFLINE_LIMIT);if(!keep.some(r=>r.key===run.key))return false;
  try{this.store.write(RUN_PREFIX+run.key,text);}catch{return false;}
  this.saveIndex(keep);for(const r of out)this.drop(r.key);return true;
 }
 remove(key:string){if(this.has(key))this.drop(key);}
 private load(key:string):OfflineRun|undefined{try{const text=this.store.read(RUN_PREFIX+key);if(typeof text!=='string'||!text)return undefined;const run=JSON.parse(text) as OfflineRun;
  return run&&run.key===key&&Array.isArray(run.events)&&typeof run.seed==='number'&&typeof run.rulesVersion==='string'&&run.summary?run:undefined;}catch{return undefined;}}
 /** Upload every stored run once (single flight). Network trouble keeps the rest for next time. */
 upload():Promise<UploadResult>{return this.uploading??=this.work().finally(()=>{this.uploading=undefined;});}
 private async work():Promise<UploadResult>{
  const result:UploadResult={uploaded:0,dropped:0,kept:0};let list=this.index();
  for(const r of list)if(this.clock()-r.finishedAt>=OFFLINE_MAX_AGE_MS){this.drop(r.key);result.dropped++;}
  list=this.index();if(!list.length)return result;
  let health:{challengeFeatures?:unknown;supportedRulesVersions?:unknown};
  try{health=await this.api.request('/health');}catch(e){result.kept=list.length;result.error=(e as Error).message;return result;}
  if(!Array.isArray(health.challengeFeatures)||!health.challengeFeatures.includes(OFFLINE_FEATURE)){result.kept=list.length;result.error='服务器暂不支持离线成绩补传';return result;}
  const supported=Array.isArray(health.supportedRulesVersions)?health.supportedRulesVersions:[];
  for(const entry of list){const run=this.load(entry.key);
   if(!run||!supported.includes(run.rulesVersion)){this.drop(entry.key);result.dropped++;continue;}
   try{const created=await this.api.request<{id?:string;existing?:{verificationStatus:string}}>('/offline-challenges',{rulesVersion:run.rulesVersion,seed:run.seed,idempotencyKey:run.key});
    if(!created.existing){if(!created.id)throw Error('离线补传接口响应无效');
     for(let offset=0,sequence=0;offset<run.events.length;offset+=256,sequence++)await this.api.request(`/challenges/${created.id}/events`,{sequence,events:run.events.slice(offset,offset+256)});
     const done=await this.api.request<{verificationStatus:string}>(`/challenges/${created.id}/submit`,{idempotencyKey:run.key,summary:run.summary});
     if(!['verified','quarantined'].includes(done.verificationStatus))throw Error('成绩验证接口响应无效');}
    this.drop(entry.key);result.uploaded++;result.best=Math.max(result.best??0,run.summary.score);
   }catch(e){if(permanent(e)){this.drop(entry.key);result.dropped++;continue;}result.error=(e as Error).message;break;}
  }
  result.kept=this.index().length;return result;
 }
}
