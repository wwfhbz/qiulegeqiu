import {afterEach,describe,expect,it} from 'vitest';
import {createApp} from '../src/app';
import {openDb} from '../src/db';

const apps:{app:{close():Promise<unknown>}}[]=[];afterEach(async()=>{for(const a of apps.splice(0))await a.app.close();});

describe('2.53 同一出口 IP 的玩家都能登记排行榜名字',()=>{
 it('30 个新玩家共用一个 IP（同一 Wi-Fi / 运营商共享出口）全部登记成功；同一会话的刷号仍被限流',async()=>{
  const item=await createApp({db:openDb(':memory:'),origin:'https://game.test',secure:true,now:()=>1_800_000_000_000,rateLimit:true});apps.push(item);
  const client=async()=>{const r=await item.app.inject({url:'/api/me'});const headers={cookie:`__Secure-qlgq=${r.cookies[0].value}`,origin:'https://game.test','x-csrf-token':r.json().csrfToken};
   return (nickname:string)=>item.app.inject({method:'POST',url:'/api/players',headers,payload:{nickname,regionCode:'ISO:CN'}});};
  for(let i=0;i<30;i++){const register=await client();expect((await register('测试玩家'+(1000+i))).statusCode).toBe(201);}
  // One session hammering registration (here: a name already taken) still stops at 10 tries an hour.
  const one=await client();const codes:number[]=[];for(let i=0;i<12;i++)codes.push((await one('测试玩家1000')).statusCode);
  expect(codes.slice(0,10).every(c=>c===409)).toBe(true);expect(codes.slice(10)).toEqual([429,429]);
 });
});
