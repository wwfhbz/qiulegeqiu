import {afterEach,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {Game} from '../../src/Game';
import {C} from '../../src/GameConfig';
import {ENDLESS_RULES_VERSION,CHALLENGE_FEATURES,OFFLINE_FEATURE} from '../../shared/Challenge';
import {createApp} from '../src/app';
const apps:Awaited<ReturnType<typeof createApp>>[]=[];
afterEach(async()=>{for(const s of apps.splice(0))await s.app.close();});
/** A real endless run (scripted contacts, same order as Physics.update) that ends in game over. */
function run(seed:number,ticks=3000){
 const g=new Game();g.setMode('endless');g.journal.seed=seed;g.physics.setSeed(seed);g.physics.reset();g.start();const p=g.physics,field=p.endless!;
 for(let t=1;t<=ticks;t++){p.onStep?.(C.step);field.tick();if(t%6===0){const alive=Array.from(field.alive.keys()).filter(i=>field.alive[i]);if(alive.length)field.hit(alive[(t*7919)%alive.length]);}
  const target=p.powers.items.filter(d=>d.alive).sort((a,b)=>b.y-a.y)[0];p.powers.update(C.step,target?.x??400,p.paddleWidth,(kind,id)=>p.collect(kind,id));}
 for(let life=0;life<5&&g.state!=='gameOver';life++){for(const b of p.balls)Object.assign(b,{x:400,y:1080,vx:0,vy:760,outsideArena:true});g.update(C.step);if(g.state==='ready')g.start();}
 expect(g.state).toBe('gameOver');return g;
}
async function setup(){let now=Date.now();const s=await createApp({dbPath:':memory:',secure:true,origin:'https://test.local',rateLimit:false,now:()=>now});apps.push(s);
 const me=await s.app.inject({url:'/api/me?board=endless&rulesVersion='+ENDLESS_RULES_VERSION}),headers={cookie:'__Secure-qlgq='+me.cookies[0].value,origin:'https://test.local','x-csrf-token':me.json().csrfToken};
 return {s,headers,tick:(ms:number)=>{now+=ms;}};}
async function upload(s:Awaited<ReturnType<typeof setup>>['s'],headers:Record<string,string>,cid:string,g:Game){
 for(let offset=0;offset<g.journal.events.length;offset+=256){const up=await s.app.inject({method:'POST',url:`/api/challenges/${cid}/events`,headers,payload:{sequence:offset/256,events:g.journal.events.slice(offset,offset+256)}});expect(up.statusCode,up.body).toBe(200);}}

it('2.39 服务器公布离线补传能力',()=>{expect(CHALLENGE_FEATURES).toContain(OFFLINE_FEATURE);});
it('2.39 离线局补传：同一回放校验后进无尽榜；不需要实时服务器时钟；同一幂等键只记一次；伪分拒绝；未登记玩家不能补传',async()=>{
 const {s,headers}=await setup(),g=run(5),summary=g.journal.summary(g.score.total,g.reachedLevel,false),key=randomUUID();
 const anonymous=await s.app.inject({method:'POST',url:'/api/offline-challenges',headers,payload:{rulesVersion:ENDLESS_RULES_VERSION,seed:5,idempotencyKey:key}});expect(anonymous.statusCode).toBeGreaterThanOrEqual(400);
 await s.app.inject({method:'POST',url:'/api/players',headers,payload:{nickname:'离线测试',regionCode:'ISO:CN'}});
 // Control: a live challenge cannot accept a run longer than the server clock it saw.
 const live=(await s.app.inject({method:'POST',url:'/api/challenges',headers,payload:{rulesVersion:ENDLESS_RULES_VERSION,seed:5}})).json().id;await upload(s,headers,live,g);
 const late=await s.app.inject({method:'POST',url:`/api/challenges/${live}/submit`,headers,payload:{idempotencyKey:randomUUID(),summary}});expect(late.statusCode).toBe(422);expect(late.json().error??late.body).toContain('模拟时间超过');
 const created=await s.app.inject({method:'POST',url:'/api/offline-challenges',headers,payload:{rulesVersion:ENDLESS_RULES_VERSION,seed:5,idempotencyKey:key}});expect(created.statusCode,created.body).toBe(201);const cid=created.json().id;
 await upload(s,headers,cid,g);
 expect((await s.app.inject({method:'POST',url:`/api/challenges/${cid}/submit`,headers,payload:{idempotencyKey:key,summary:{...summary,score:summary.score+10}}})).statusCode).toBe(422);
 const ok=await s.app.inject({method:'POST',url:`/api/challenges/${cid}/submit`,headers,payload:{idempotencyKey:key,summary}});expect(ok.statusCode,ok.body).toBe(200);expect(ok.json().verificationStatus).toBe('verified');
 const board=(await s.app.inject({url:'/api/leaderboard?board=endless&rulesVersion='+ENDLESS_RULES_VERSION})).json();expect(board.items[0]).toMatchObject({score:summary.score,nickname:'离线测试'});
 const again=await s.app.inject({method:'POST',url:'/api/offline-challenges',headers,payload:{rulesVersion:ENDLESS_RULES_VERSION,seed:5,idempotencyKey:key}});expect(again.statusCode).toBe(200);expect(again.json().existing.verificationStatus).toBe('verified');
 expect(s.db.prepare('SELECT COUNT(*) n FROM offline_challenges').get()!.n).toBe(1);
 const wrongSeed=(await s.app.inject({method:'POST',url:'/api/offline-challenges',headers,payload:{rulesVersion:ENDLESS_RULES_VERSION,seed:6,idempotencyKey:randomUUID()}})).json().id;await upload(s,headers,wrongSeed,g);
 expect((await s.app.inject({method:'POST',url:`/api/challenges/${wrongSeed}/submit`,headers,payload:{idempotencyKey:randomUUID(),summary}})).statusCode).toBe(422);
 expect((await s.app.inject({method:'POST',url:'/api/offline-challenges',headers,payload:{rulesVersion:'9.9.9-fake',seed:1,idempotencyKey:randomUUID()}})).statusCode).toBe(400);
});
it('2.39 客户端离线队列 → 真实服务端：断网时保留，联网后自动补传进无尽榜；只留最好的5局；重复补传不重复记分',async()=>{
 const {OfflineRuns,OFFLINE_LIMIT}=await import('../../src/online/OfflineRuns');
 const {s,headers}=await setup();await s.app.inject({method:'POST',url:'/api/players',headers,payload:{nickname:'队列测试',regionCode:'ISO:CN'}});
 let offline=true;const calls:string[]=[];
 const api={request:async<T>(path:string,body?:unknown)=>{calls.push(path);if(offline)throw Error('网络暂不可用');const r=await s.app.inject({method:body===undefined?'GET':'POST',url:'/api'+path,headers,...(body===undefined?{}:{payload:body as object})});
  if(r.statusCode>=400)throw Object.assign(Error(r.json().error??r.body),{status:r.statusCode});return r.json() as T;}};
 const mem=new Map<string,unknown>(),store={read:(k:string)=>mem.get(k),write:(k:string,v:unknown)=>{mem.set(k,v);},remove:(k:string)=>{mem.delete(k);}};
 const q=new OfflineRuns(store,api);const games=[5,7].map(seed=>run(seed,2400));
 games.forEach((g,i)=>expect(q.add({key:randomUUID(),rulesVersion:ENDLESS_RULES_VERSION,seed:g.journal.seed,events:g.journal.events.slice(),summary:g.journal.summary(g.score.total,g.reachedLevel,false),finishedAt:Date.now()+i})).toBe(true));
 expect(q.count).toBe(2);
 const first=await q.upload();expect(first).toMatchObject({uploaded:0,kept:2});expect(first.error).toContain('网络');
 offline=false;const second=await q.upload();expect(second).toMatchObject({uploaded:2,kept:0});expect(q.count).toBe(0);
 const board=(await s.app.inject({url:'/api/leaderboard?board=endless&rulesVersion='+ENDLESS_RULES_VERSION})).json();
 expect(board.items[0]).toMatchObject({nickname:'队列测试',score:Math.max(...games.map(g=>g.score.total))});
 expect([...mem.keys()].filter(k=>k.startsWith('qiulegeqiu:offline-run:'))).toEqual([]);
 // Best five only: a sixth, lower run is not kept.
 const g=games[0],base=g.journal.summary(g.score.total,g.reachedLevel,false);
 for(let i=0;i<OFFLINE_LIMIT;i++)q.add({key:randomUUID(),rulesVersion:ENDLESS_RULES_VERSION,seed:5,events:g.journal.events.slice(),summary:{...base,score:base.score+100+i},finishedAt:Date.now()});
 expect(q.add({key:randomUUID(),rulesVersion:ENDLESS_RULES_VERSION,seed:5,events:g.journal.events.slice(),summary:base,finishedAt:Date.now()})).toBe(false);expect(q.count).toBe(OFFLINE_LIMIT);
 // Forged scores are dropped by the server's replay (not retried forever), and never reach the board.
 const third=await q.upload();expect(third).toMatchObject({uploaded:0,dropped:OFFLINE_LIMIT,kept:0});
 expect((await s.app.inject({url:'/api/leaderboard?board=endless&rulesVersion='+ENDLESS_RULES_VERSION})).json().items).toHaveLength(1);
});
