import {it,expect,vi} from 'vitest';
import {CloudSave,CLOUD_KEYS,CLOUD_META_KEY,saveHash,summarize,isBlank,type CloudUi,type SaveData} from '../wechat-game/src/CloudSave';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';

/** In-memory server with the same revision rule as /api/cloud-save. */
function server(){const s={save:null as null|{revision:number;data:SaveData},writes:0};
 const api=(authenticated=true)=>({authenticated,request:async<T,>(path:string,body?:unknown):Promise<T>=>{expect(path).toBe('/cloud-save');
  if(body===undefined)return {save:s.save?{...s.save,data:JSON.parse(JSON.stringify(s.save.data))}:null} as T;
  const b=body as {baseRevision:number;data:SaveData};const cur=s.save?.revision??0;if(b.baseRevision!==cur)throw Object.assign(Error('stale'),{status:409,code:'save_conflict'});
  s.save={revision:cur+1,data:JSON.parse(JSON.stringify(b.data))};s.writes++;return {revision:cur+1} as T;}});
 return {s,api};}
function phone(){const m=new Map<string,unknown>();return {m,read:(k:string)=>m.get(k),write:(k:string,v:unknown)=>{m.set(k,JSON.parse(JSON.stringify(v)));},remove:(k:string)=>{m.delete(k);}};}
const ui=(pick:'local'|'cloud'='local')=>{const u={reloads:0,asked:0,reload:()=>{u.reloads++;},choose:async()=>{u.asked++;return pick;}};return u as CloudUi&{reloads:number;asked:number};};
const PLAYED=(shards:number)=>({'qiulegeqiu:wechat-shards:v1':{balance:shards,threeStars:[],videoDay:'',videos:0,dailyDay:''},'qiulegeqiu:wechat-paddles:v1':['dragon'],'qiulegeqiu:wechat-runs:v1':5,
 'qiulegeqiu:wechat-stars:v1':JSON.stringify({stars:{1:3,2:2},reached:3}),'qiulegeqiu:endless-best:v1':JSON.stringify({stage:12,score:9000})});
const fill=(p:ReturnType<typeof phone>,d:SaveData)=>{for(const [k,v] of Object.entries(d))p.write(k,v);};

it('只备份进度键；摘要读得出碎片/皮肤/星/无尽最佳；新手机判定为空',()=>{
 const p=phone();fill(p,PLAYED(42));p.write('qiulegeqiu:wechat-session:v1',{token:'secret'});p.write('qiulegeqiu:wechat-music:v1',false);
 const c=new CloudSave(p,server().api(),ui());const snap=c.snapshot();expect(Object.keys(snap).every(k=>(CLOUD_KEYS as readonly string[]).includes(k))).toBe(true);
 expect(snap).not.toHaveProperty('qiulegeqiu:wechat-session:v1');expect(summarize(snap)).toEqual({shards:42,skins:1,stars:5,best:12,runs:5});
 expect(isBlank(phone() as unknown as SaveData)).toBe(true);expect(isBlank({})).toBe(true);expect(isBlank(snap)).toBe(false);
 expect(saveHash({a:1,b:[2,{c:3}]})).toBe(saveHash({b:[2,{c:3}],a:1}));
});
it('清缓存/换手机：空手机登录后自动找回云端进度并要求重新载入；之后不再上传旧内存状态',async()=>{
 const {s,api}=server();const old=phone();fill(old,PLAYED(80));await new CloudSave(old,api(),ui()).push(true);expect(s.save?.revision).toBe(1);
 const fresh=phone(),u=ui(),c=new CloudSave(fresh,api(),u);await c.sync();
 expect(u.reloads).toBe(1);expect(summarize(c.snapshot()).shards).toBe(80);expect(fresh.read(CLOUD_META_KEY)).toMatchObject({revision:1});
 expect(c.frozen).toBe(true);fresh.write('qiulegeqiu:wechat-shards:v1',{balance:0});await c.push(true);expect(s.writes).toBe(1);
});
it('只有本机变了→上传；只有云端变了→用云端；两边都变了→让玩家选',async()=>{
 const {s,api}=server();const a=phone(),b=phone();fill(a,PLAYED(10));const A=new CloudSave(a,api(),ui());await A.push(true);
 // Phone B restores, then plays on: B uploads (revision 2).
 const B=new CloudSave(b,api(),ui());await B.sync();const B2=new CloudSave(b,api(),ui());b.write('qiulegeqiu:wechat-shards:v1',{balance:30});await B2.push(true);expect(s.save?.revision).toBe(2);
 // Phone A did nothing since: takes the cloud copy.
 const ua=ui(),A2=new CloudSave(a,api(),ua);await A2.sync();expect(ua.reloads).toBe(1);expect(summarize(A2.snapshot()).shards).toBe(30);
 // Both change: A (fresh session) plays offline, B uploads again → A must ask.
 a.write('qiulegeqiu:wechat-shards:v1',{balance:55});
 b.write('qiulegeqiu:wechat-shards:v1',{balance:31});await new CloudSave(b,api(),ui()).push(true);expect(s.save?.revision).toBe(3);
 const pick=ui('local'),A4=new CloudSave(a,api(),pick);await A4.sync();expect(pick.asked).toBe(1);expect(s.save?.revision).toBe(4);expect(summarize(s.save!.data).shards).toBe(55);
 // A stale push (old revision) is refused by the server and resolved instead of overwriting.
 const cloudPick=ui('cloud');b.write('qiulegeqiu:wechat-shards:v1',{balance:99});const Bs=new CloudSave(b,api(),cloudPick);await Bs.push(true);
 expect(cloudPick.asked).toBe(1);expect(summarize(Bs.snapshot()).shards).toBe(55);expect(s.save?.revision).toBe(4);
});
it('未登录不联网；网络失败不改本机进度；上传有 30 秒节流',async()=>{
 const p=phone();fill(p,PLAYED(5));const req=vi.fn();const off=new CloudSave(p,{authenticated:false,request:req},ui());await off.sync();await off.push(true);expect(req).not.toHaveBeenCalled();
 const broken=new CloudSave(p,{authenticated:true,request:async()=>{throw Error('offline');}},ui());await broken.sync();await broken.push(true);expect(summarize(broken.snapshot()).shards).toBe(5);
 let t=0;const {s,api}=server();const c=new CloudSave(p,api(),ui(),()=>t);await c.push();expect(s.writes).toBe(1);
 p.write('qiulegeqiu:wechat-shards:v1',{balance:6});await c.push();expect(s.writes).toBe(1);t=31000;await c.push();expect(s.writes).toBe(2);
});
it('微信：未登录的新玩家打开游戏不会发任何云存档请求',()=>{
 const f=wxFixture();const req=vi.fn();f.wx.request=req;const a=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});
 try{for(let i=1;i<=5;i++)a.frame(16*i);a.hide();expect(req).not.toHaveBeenCalled();}finally{a.dispose();}
});
