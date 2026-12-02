import {it,expect} from 'vitest';
import {findSkin} from '../src/campaign/SkinCatalog';
import {ShardWallet} from '../src/campaign/Shards';
import {Wardrobe} from '../wechat-game/src/Wardrobe';
import {Analytics,ANALYTICS_EVENTS} from '../wechat-game/src/Analytics';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';
import {C} from '../src/GameConfig';

const memory=()=>{const m=new Map<string,unknown>();return {read:(k:string)=>m.get(k),write:(k:string,v:unknown)=>{m.set(k,JSON.parse(JSON.stringify(v)));}};};
type Private={chooseMode(m:'campaign'|'endless'):void;offlinePreference:boolean};

it('皮肤开放资格：闯关 ★N 或 无尽最佳第 N 阶段，满足任意一个即可兑换',()=>{
 const w=new ShardWallet();w.earnBonus(500);let stars=0,stage=0;const wr=new Wardrobe(memory(),w,()=>stars,()=>{},()=>stage);const dragon=findSkin('paddle','dragon')!;
 expect(wr.status(dragon)).toMatchObject({starsNeeded:30,stageNeeded:30,canRedeem:false});expect(wr.redeem('paddle','dragon')).toBe('locked');
 stage=29;expect(wr.status(dragon)).toMatchObject({starsNeeded:30,stageNeeded:1,bestStage:29});
 stage=30;expect(wr.status(dragon)).toMatchObject({starsNeeded:0,stageNeeded:0,canRedeem:true});expect(wr.redeem('paddle','dragon')).toBe('ok');
 stage=0;stars=24;const phoenix=findSkin('trail','phoenix')!;expect(wr.status(phoenix).canRedeem).toBe(true);// stars alone still work
 // No endless getter (old callers): stars only, exactly as before.
 const old=new Wardrobe(memory(),w,()=>10);expect(old.status(phoenix)).toMatchObject({starsNeeded:14,canRedeem:false});
});
it('玩法统计：新增 run_end / level_fail / first_run，只带白名单字段',()=>{
 for(const e of ['run_end','level_fail','first_run'])expect(ANALYTICS_EVENTS).toContain(e);
 const sent:[string,unknown][]=[];const a=new Analytics({reportEvent:(e:string,d:unknown)=>{sent.push([e,d]);}});
 a.track('run_end',{mode:'endless',reached:7,seconds:95,revives:1,score:1234,openid:'secret',nickname:'x'});
 expect(sent[0]).toEqual(['run_end',{mode:'endless',reached:7,seconds:95,revives:1,score:1234}]);
});
it('微信：每局结束上报一次 run_end；第一局另报 first_run；闯关失败报 level_fail',()=>{
 const f=wxFixture();const a=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});const p=a as unknown as Private;
 const events:[string,Record<string,unknown>][]=[];a.analytics.track=(e,d={})=>{events.push([e,d]);};
 const lose=()=>{const g=a.game;for(let k=0;k<6000&&g.state!=='gameOver';k++){if(g.state==='ready')g.start();for(const b of g.physics.balls)Object.assign(b,{x:400,y:1080,vx:0,vy:760,outsideArena:true});g.update(C.step);}};
 try{a.frame(16);p.offlinePreference=true;p.chooseMode('endless');a.frame(32);lose();a.frame(48);a.frame(64);
  const first=events.filter(e=>e[0]==='run_end');expect(first).toHaveLength(1);expect(first[0][1]).toMatchObject({mode:'endless',reached:1,revives:0});
  expect(events.filter(e=>e[0]==='first_run')).toHaveLength(1);
  p.chooseMode('campaign');a.frame(80);lose();a.frame(96);a.frame(112);
  expect(events.filter(e=>e[0]==='run_end')).toHaveLength(2);expect(events.filter(e=>e[0]==='first_run')).toHaveLength(1);
  expect(events.find(e=>e[0]==='level_fail')?.[1]).toMatchObject({level:1});
 }finally{a.dispose();}
});
it('无尽顶栏进度条带文字说明「下一行下沉」，闯关显示「清砖」',()=>{
 const f=wxFixture();const a=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});const p=a as unknown as Private;
 try{a.frame(16);p.offlinePreference=true;p.chooseMode('endless');f.texts.length=0;a.frame(32);expect(f.texts.some(t=>/^下一行下沉 \d+%$/.test(t))).toBe(true);
  p.chooseMode('campaign');f.texts.length=0;a.frame(48);expect(f.texts.some(t=>/^清砖 \d+%$/.test(t))).toBe(true);}finally{a.dispose();}
});
