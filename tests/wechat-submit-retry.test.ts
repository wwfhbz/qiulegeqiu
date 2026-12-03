import {it,expect,vi} from 'vitest';
import {Game,type GameMode} from '../src/Game';
import {C} from '../src/GameConfig';
import {ChallengeSync} from '../src/online/ChallengeSync';
import {CHALLENGE_FEATURES,CHALLENGE_PROTOCOL_VERSION,RULES_VERSION} from '../shared/Challenge';
import type {ApiTransport} from '../shared/ApiTransport';
function ended(mode:GameMode){const g=new Game();g.setMode(mode);for(let n=0;n<5&&g.state!=='gameOver';n++){g.start();for(const b of g.physics.balls)Object.assign(b,{x:C.arena.x,y:C.height+C.ball.radius*2,vx:0,vy:C.ball.speed,outsideArena:true});g.update(C.step);}expect(g.state).toBe('gameOver');return g;}
function fixture(mode:GameMode){const g=ended(mode),calls:{path:string;body?:unknown}[]=[],metadata={ok:true,rulesVersion:g.rulesVersion,supportedRulesVersions:[...new Set([RULES_VERSION,g.rulesVersion])],challengeProtocolVersion:CHALLENGE_PROTOCOL_VERSION,challengeFeatures:CHALLENGE_FEATURES};let failEvents=false,failSubmit=false;
 const api:ApiTransport={request:async<T>(path:string,body?:unknown)=>{calls.push({path,body});if(path==='/health')return metadata as T;if(path==='/challenges')return {...metadata,id:'fixture-run'} as T;
 if(path.endsWith('/events')&&failEvents){failEvents=false;throw Error('临时网络异常');}if(path.endsWith('/submit')&&failSubmit){failSubmit=false;throw Error('响应丢失，服务器可能已保存');}return {verificationStatus:'verified'} as T;}};
 const sync=new ChallengeSync(api,g,()=>0,()=> 'stable-fixture-key');return {g,api,sync,calls,eventsFail:()=>{failEvents=true;},submitFail:()=>{failSubmit=true;}};}
it.each(['campaign','endless'] as const)('%s临时网络失败保留同一事件序号、日志、挑战ID和幂等键，恢复后安全重试',async mode=>{
 const f=fixture(mode),before=JSON.stringify(f.g.journal.events);f.eventsFail();f.sync.observe();await expect(f.sync.submit()).rejects.toThrow('临时网络异常');
 expect(JSON.stringify(f.g.journal.events)).toBe(before);f.submitFail();await expect(f.sync.submit()).rejects.toThrow('响应丢失');
 const result=await f.sync.submit();expect(result.verificationStatus).toBe('verified');const batches=f.calls.filter(c=>c.path.endsWith('/events'));expect(batches[0].body).toEqual(batches[1].body);
 const posts=f.calls.filter(c=>c.path.endsWith('/submit'));expect(posts[0]).toEqual(posts[1]);expect(f.calls.filter(c=>c.path==='/challenges')).toHaveLength(1);expect(JSON.stringify(f.g.journal.events)).toBe(before);
});
it('验证超过10秒不再被旧外层提前截断；并发点击只送出一次提交',async()=>{
 vi.useFakeTimers();try{const f=fixture('endless'),original=f.api.request;f.api.requestTimeoutMs=()=>60000;f.api.request=async<T>(path:string,body?:unknown)=>path.endsWith('/submit')?new Promise<T>(r=>setTimeout(()=>{void original<T>(path,body).then(r);},20000)):original<T>(path,body);
 f.sync.observe();let done=false;const one=f.sync.submit().then(r=>{done=true;return r;}),two=f.sync.submit();await vi.advanceTimersByTimeAsync(11000);expect(done).toBe(false);await vi.advanceTimersByTimeAsync(10000);
 expect((await one).verificationStatus).toBe('verified');expect((await two).verificationStatus).toBe('verified');expect(f.calls.filter(c=>c.path.endsWith('/submit'))).toHaveLength(1);
 }finally{vi.useRealTimers();}
});
it('验证失败不被当网络成功；错误响应后保留同一挑战，401不另建挑战冒领旧局',async()=>{
 const f=fixture('campaign'),base=f.api.request;let status=422;f.api.request=async<T>(path:string,body?:unknown)=>{if(path.endsWith('/submit'))throw Object.assign(Error('服务端拒绝该成绩'),{status});return base<T>(path,body);};
 f.sync.observe();await expect(f.sync.submit()).rejects.toMatchObject({status:422});status=401;await expect(f.sync.submit()).rejects.toMatchObject({status:401});expect(f.calls.filter(c=>c.path==='/challenges')).toHaveLength(1);
});

it.each(['campaign','endless'] as const)('%s首发前创建原挑战：网络等待不推进物理，发射后不重复创建',async mode=>{
 const g=new Game();g.setMode(mode);const calls:string[]=[],metadata={ok:true,rulesVersion:g.rulesVersion,supportedRulesVersions:[...new Set([RULES_VERSION,g.rulesVersion])],challengeProtocolVersion:CHALLENGE_PROTOCOL_VERSION,challengeFeatures:CHALLENGE_FEATURES};
 const api:ApiTransport={request:async<T>(path:string)=>{calls.push(path);return (path==='/health'?metadata:path==='/challenges'?{...metadata,id:'prepared'}:{nextSequence:1}) as T;}};
 const sync=new ChallengeSync(api,g,()=>2000,()=> 'prepared-key'),seed=g.journal.seed;await sync.prepare();expect(g.state).toBe('ready');expect(g.journal.tick).toBe(0);expect(g.journal.events).toHaveLength(0);expect(g.journal.seed).toBe(seed);
 g.start();sync.observe();await sync.flush();expect(calls.filter(p=>p==='/challenges')).toHaveLength(1);expect(calls.some(p=>p==='/challenges/prepared/events')).toBe(true);
});
