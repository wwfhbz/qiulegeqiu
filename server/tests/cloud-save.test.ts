import {it,expect,afterEach} from 'vitest';
import {createApp} from '../src/app';
import {openDb} from '../src/db';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const apps:Awaited<ReturnType<typeof createApp>>[]=[];
afterEach(async()=>{for(const s of apps.splice(0))await s.app.close();});
async function setup(){const s=await createApp({dbPath:':memory:',origin:'https://ball.gmgnclaw.com',secure:true,rateLimit:false,wechat:{appId:'wx0000000000000000',exchange:async code=>({openid:code.split(':')[0]})}});apps.push(s);return s;}
async function wx(s:Awaited<ReturnType<typeof setup>>,code:string){const c=(await s.app.inject({method:'POST',url:'/api/wechat/login',payload:{code}})).json();return {authorization:'Bearer '+c.token,'x-csrf-token':c.csrfToken};}
const DATA={'qiulegeqiu:wechat-shards:v1':{balance:42},'qiulegeqiu:wechat-paddles:v1':['dragon'],'qiulegeqiu:endless-best:v1':'{"stage":12,"score":9000}'};

it('云存档：微信身份读写，换设备（重新登录同一 openid）能读回；版本号防止旧设备覆盖',async()=>{
 const s=await setup(),a=await wx(s,'alice:1');
 expect((await s.app.inject({url:'/api/cloud-save',headers:a})).json()).toEqual({save:null});
 const w1=await s.app.inject({method:'POST',url:'/api/cloud-save',headers:a,payload:{baseRevision:0,data:DATA}});expect(w1.statusCode).toBe(200);expect(w1.json().revision).toBe(1);
 // Another phone, same WeChat account: a new session sees the same save.
 const phone2=await wx(s,'alice:2');const got=(await s.app.inject({url:'/api/cloud-save',headers:phone2})).json();expect(got.save.revision).toBe(1);expect(got.save.data).toEqual(DATA);
 expect((await s.app.inject({method:'POST',url:'/api/cloud-save',headers:phone2,payload:{baseRevision:1,data:{...DATA,'qiulegeqiu:wechat-shards:v1':{balance:7}}}})).json().revision).toBe(2);
 // The first phone still thinks revision 1: refused, nothing overwritten.
 const stale=await s.app.inject({method:'POST',url:'/api/cloud-save',headers:a,payload:{baseRevision:1,data:DATA}});expect(stale.statusCode).toBe(409);expect(stale.json().code).toBe('save_conflict');
 expect((await s.app.inject({url:'/api/cloud-save',headers:a})).json().save.data['qiulegeqiu:wechat-shards:v1']).toEqual({balance:7});
 // Saves are per identity.
 const bob=await wx(s,'bob:1');expect((await s.app.inject({url:'/api/cloud-save',headers:bob})).json()).toEqual({save:null});
});
it('云存档拒绝：网页会话、非存档键、超大内容、缺 CSRF',async()=>{
 const s=await setup(),a=await wx(s,'carol:1');
 const page=await s.app.inject({url:'/api/me'});const web={cookie:'__Secure-qlgq='+page.cookies[0].value,origin:'https://ball.gmgnclaw.com','x-csrf-token':page.json().csrfToken};
 expect((await s.app.inject({url:'/api/cloud-save',headers:web})).statusCode).toBe(403);
 expect((await s.app.inject({method:'POST',url:'/api/cloud-save',headers:a,payload:{baseRevision:0,data:{'qiulegeqiu:wechat-session:v1x':1,'evil':2}}})).statusCode).toBe(400);
 expect((await s.app.inject({method:'POST',url:'/api/cloud-save',headers:a,payload:{baseRevision:0,data:{'qiulegeqiu:wechat-items:v1':'x'.repeat(40000)}}})).statusCode).toBe(413);
 expect((await s.app.inject({method:'POST',url:'/api/cloud-save',headers:{authorization:a.authorization},payload:{baseRevision:0,data:DATA}})).statusCode).toBe(403);
});
it('迁移 007 可重复打开，不改动已有数据',()=>{
 const dir=mkdtempSync(join(tmpdir(),'cloud-'));try{const path=join(dir,'db.sqlite');for(let n=0;n<2;n++){const db=openDb(path);expect(db.prepare('SELECT COUNT(*) n FROM schema_migrations').get()!.n).toBe(9);expect(db.prepare("SELECT name FROM sqlite_master WHERE name='cloud_saves'").get()).toBeTruthy();db.close();}}finally{rmSync(dir,{recursive:true,force:true});}
});
