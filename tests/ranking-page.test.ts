import {it,expect} from 'vitest';
import {rankingFlowGeometry} from '../src/online/ranking/ReferenceLayout';
import {RANKING_PAGE_SIZE,MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';

it('全球榜每页 10 条，请求 limit=10',async()=>{
 expect(RANKING_PAGE_SIZE).toBe(10);
 const f=wxFixture();const a=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});
 try{a.frame(16);await (a as unknown as {board():Promise<void>}).board();expect(f.requests.some(r=>/\/leaderboard\?offset=0&limit=10&/.test(r.url))).toBe(true);}finally{a.dispose();}
});
it('常见屏幕上 10 条一页不需要滚动；行高最低 30px，不会挤成一团',()=>{
 const rows=Array.from({length:10},(_,i)=>({rank:i+1}));
 for(const [w,h] of [[375,812],[390,844],[414,896],[430,932]]){const g=rankingFlowGeometry(w,90,h-40,rows,56,58),body=g.reference.body.height*g.scale,total=rows.reduce((n,r)=>n+g.rowHeight(r.rank)*g.scale+6,0)-6;
  expect(total).toBeLessThanOrEqual(body+0.5);for(const r of rows)expect(g.rowHeight(r.rank)*g.scale).toBeGreaterThanOrEqual(30-1e-6);}
 // A single row keeps the comfortable 44px height.
 const one=rankingFlowGeometry(375,90,772,[{rank:7}],56);expect(one.rowHeight(7)*one.scale).toBeCloseTo(44,5);
});
