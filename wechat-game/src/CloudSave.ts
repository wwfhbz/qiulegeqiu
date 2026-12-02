/**
 * 2.27 cloud save: a copy of the mini game's local progress on our server, keyed by the player's WeChat identity,
 * so clearing the cache or changing phones no longer loses shards, skins, stars or items.
 *
 * - Only progress keys are saved (never the login session, audio settings or one-off UI flags).
 * - It only runs once the player has logged in (the same consent as online play); offline players are untouched.
 * - Every write names the revision it was based on; the server refuses a stale write (409) and the game resolves it:
 *   a blank phone restores the cloud copy, an unchanged phone takes the newer cloud copy, and if both changed the
 *   player chooses which one to keep.
 */
export const CLOUD_KEYS=[
 'qiulegeqiu:wechat-stars:v1','qiulegeqiu:wechat-shards:v1','qiulegeqiu:wechat-shards-migrated:v1','qiulegeqiu:wechat-trail-stars-kept:v1',
 'qiulegeqiu:wechat-trails:v1','qiulegeqiu:wechat-trail:v1','qiulegeqiu:wechat-paddles:v1','qiulegeqiu:wechat-paddle:v1',
 'qiulegeqiu:wechat-trail-trials:v1','qiulegeqiu:wechat-trial-day:v1','qiulegeqiu:wechat-items:v1','qiulegeqiu:wechat-signin:v1',
 'qiulegeqiu:wechat-daily:v1','qiulegeqiu:wechat-runs:v1','qiulegeqiu:endless-best:v1',
] as const;
export const CLOUD_META_KEY='qiulegeqiu:wechat-cloud:v1';
/** How often (at most) local changes are uploaded while playing. */
export const CLOUD_PUSH_MS=30000;
export type SaveData=Record<string,unknown>;
export interface SaveSummary {shards:number;skins:number;stars:number;best:number;runs:number}
export interface CloudStore {read(key:string):unknown;write(key:string,value:unknown):void;remove(key:string):void}
export interface CloudTransport {readonly authenticated:boolean;request<T>(path:string,body?:unknown):Promise<T>}
export interface CloudUi {
 /** The cloud copy was written to storage; the game must reload to pick it up. */
 reload(summary:SaveSummary):void;
 /** Both this phone and the cloud changed: which one should win? */
 choose(local:SaveSummary,cloud:SaveSummary):Promise<'local'|'cloud'>;
}
interface Meta {revision:number;hash:string}
const num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:0;

/** Stable JSON (sorted keys) so the same progress always hashes the same. */
function stable(v:unknown):string{if(Array.isArray(v))return '['+v.map(stable).join(',')+']';if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable((v as Record<string,unknown>)[k])).join(',')+'}';return JSON.stringify(v)??'null';}
export function saveHash(data:SaveData){const s=stable(data);let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36)+':'+s.length;}
export function summarize(data:SaveData):SaveSummary{
 const shards=num((data['qiulegeqiu:wechat-shards:v1'] as {balance?:unknown}|undefined)?.balance);
 const list=(k:string)=>Array.isArray(data[k])?(data[k] as unknown[]).length:0;
 let stars=0;try{const p=JSON.parse(String(data['qiulegeqiu:wechat-stars:v1']??'{}')) as {stars?:Record<string,unknown>};for(const v of Object.values(p.stars??{}))stars+=num(v);}catch{/* unreadable: 0 */}
 let best=0;try{best=num((JSON.parse(String(data['qiulegeqiu:endless-best:v1']??'{}')) as {stage?:unknown}).stage);}catch{/* unreadable: 0 */}
 return {shards,skins:list('qiulegeqiu:wechat-trails:v1')+list('qiulegeqiu:wechat-paddles:v1'),stars,best,runs:num(Number(data['qiulegeqiu:wechat-runs:v1']))};
}
/** Nothing worth keeping on this phone (new install or cleared cache). */
export function isBlank(data:SaveData){const s=summarize(data);return s.runs===0&&s.shards===0&&s.skins===0&&s.stars===0&&s.best===0;}

export class CloudSave {
 private busy=false;private nextPush=0;
 /** After a restore the in-memory game still holds the old progress: never upload again until reloaded. */
 frozen=false;
 constructor(private store:CloudStore,private api:CloudTransport,private ui:CloudUi,private now:()=>number=Date.now){}
 snapshot():SaveData{const out:SaveData={};for(const k of CLOUD_KEYS){const v=this.store.read(k);if(v!==undefined&&v!==null&&v!=='')out[k]=v;}return out;}
 private meta():Meta{const m=this.store.read(CLOUD_META_KEY) as Partial<Meta>|undefined;return {revision:Number.isInteger(m?.revision)?m!.revision!:0,hash:typeof m?.hash==='string'?m.hash:''};}
 private setMeta(m:Meta){this.store.write(CLOUD_META_KEY,m);}
 private restore(data:SaveData,revision:number){for(const k of CLOUD_KEYS){if(k in data)this.store.write(k,data[k]);else this.store.remove(k);}
  this.setMeta({revision,hash:saveHash(this.snapshot())});this.frozen=true;this.ui.reload(summarize(data));}
 /** Pull and reconcile (after login, and when a write was refused as stale). Never throws: the game works offline. */
 async sync(){if(this.busy||this.frozen||!this.api.authenticated)return;this.busy=true;
  try{const {save}=await this.api.request<{save:{revision:number;data:SaveData}|null}>('/cloud-save');
   const local=this.snapshot(),localHash=saveHash(local),meta=this.meta();
   if(!save){if(!isBlank(local))await this.upload(local,0);return;}
   const cloudHash=saveHash(save.data);
   if(cloudHash===localHash){this.setMeta({revision:save.revision,hash:localHash});return;}
   if(isBlank(local)){this.restore(save.data,save.revision);return;}
   const cloudMoved=save.revision!==meta.revision,localMoved=localHash!==meta.hash;
   if(!cloudMoved){await this.upload(local,save.revision);return;}// only this phone changed
   if(!localMoved){this.restore(save.data,save.revision);return;}// only the other phone changed
   const pick=await this.ui.choose(summarize(local),summarize(save.data));
   if(pick==='cloud')this.restore(save.data,save.revision);else await this.upload(local,save.revision);
  }catch{/* Network or server trouble: try again later; local progress is never touched. */}
  finally{this.busy=false;}
 }
 private async upload(data:SaveData,base:number){
  try{const r=await this.api.request<{revision:number}>('/cloud-save',{baseRevision:base,data});this.setMeta({revision:r.revision,hash:saveHash(data)});}
  catch(error){if((error as {code?:string}).code==='save_conflict'||(error as {status?:number}).status===409){this.busy=false;await this.sync();}}
 }
 /** Upload local changes (throttled); call every frame or at run ends. */
 async push(force=false){if(this.busy||this.frozen||!this.api.authenticated)return;const t=this.now();if(!force&&t<this.nextPush)return;this.nextPush=t+CLOUD_PUSH_MS;
  const data=this.snapshot(),meta=this.meta();if(saveHash(data)===meta.hash||isBlank(data))return;
  this.busy=true;try{await this.upload(data,meta.revision);}finally{this.busy=false;}}
}
