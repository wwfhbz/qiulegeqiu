import {it,expect} from 'vitest';
import {Tutorial,TUTORIAL_KEY,MOVE_GOAL} from '../wechat-game/src/Tutorial';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';
import {C} from '../src/GameConfig';

const memory=()=>{const m=new Map<string,unknown>();return {m,read:(k:string)=>m.get(k),write:(k:string,v:unknown)=>{m.set(k,JSON.parse(JSON.stringify(v)));}};};
type Private={chooseMode(m:'campaign'|'endless'):void;settings():void;tutorialSkip?:{x:number;y:number;width:number;height:number};view:{arena:{x:number;y:number;width:number;height:number}}};
const SPOT={x:0,y:0,width:10,height:10,round:5};

it('新手引导状态：新玩家先学滑动（滑够才进入发射）、发射后记住；老玩家跳过手把手；每种提示只出一次；可跳过/重看',()=>{
 const s=memory(),t=new Tutorial(s,false);t.beginRun();expect(t.step).toBe('move');expect(t.holdsLaunch).toBe(true);
 expect(t.wants('power')).toBe(false);// tips wait until the basics are done
 t.onSlide(MOVE_GOAL/2);expect(t.step).toBe('move');t.onSlide(-MOVE_GOAL/2);expect(t.step).toBe('launch');expect(t.holdsLaunch).toBe(false);
 t.onLaunch();expect(t.step).toBeUndefined();expect(s.m.get(TUTORIAL_KEY)).toMatchObject({basics:true});
 expect(t.show('power',SPOT)).toBe(true);expect(t.show('lost',SPOT)).toBe(false);// one tip at a time
 t.dismiss();expect(t.show('power',SPOT)).toBe(false);expect(t.show('lost',SPOT)).toBe(true);
 const back=new Tutorial(s,false);back.beginRun();expect(back.step).toBeUndefined();expect(back.wants('power')).toBe(false);
 const old=new Tutorial(memory(),true);old.beginRun();expect(old.step).toBeUndefined();expect(old.wants('sink')).toBe(true);
 old.skip();expect(old.done).toBe(true);old.reset();old.beginRun();expect(old.step).toBe('move');
});
it('微信：新玩家第一局——触摸先不发射，左右滑够距离后提示点一下发射，发射后引导结束',()=>{
 const f=wxFixture();f.storage.delete(TUTORIAL_KEY);const a=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false}),p=a as unknown as Private;
 try{a.frame(16);p.chooseMode('endless');a.frame(32);expect(a.tutorial.step).toBe('move');
  f.texts.length=0;a.frame(48);expect(f.texts).toContain('第 1 步：移动挡板');
  const ar=p.view.arena,y=ar.y+ar.height*.8;f.events.down(f.touch(1,ar.x+ar.width*.5,y));expect(a.game.state).toBe('ready');
  let now=64;for(let i=1;i<=12;i++){f.events.move(f.touch(1,ar.x+ar.width*(.5+(i%2?.25:-.25)),y));now+=16;a.frame(now);}f.events.up(f.touch(1,ar.x+ar.width*.5,y));
  expect(a.tutorial.step).toBe('launch');f.texts.length=0;a.frame(now+16);expect(f.texts).toContain('第 2 步：发射小球');
  f.events.down(f.touch(2,ar.x+ar.width*.5,ar.y+ar.height*.4));return new Promise<void>(resolve=>setTimeout(()=>{try{a.frame(now+400);expect(a.game.state).toBe('running');a.frame(now+420);expect(a.tutorial.step).toBeUndefined();expect(f.storage.get(TUTORIAL_KEY)).toMatchObject({basics:true});resolve();}finally{a.dispose();}},30));
 }catch(e){a.dispose();throw e;}
});
it('微信：第一次出现掉落道具时暂停并高亮它，点一下继续；以后不再提示',()=>{
 const f=wxFixture();f.storage.set(TUTORIAL_KEY,{basics:true,power:false,lost:true,sink:true});const a=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false}),p=a as unknown as Private;
 try{a.frame(16);p.chooseMode('campaign');a.frame(32);a.game.start();a.game.physics.powers.spawn(C.arena.x,C.arena.y,'wide');a.frame(48);
  expect(a.tutorial.tip?.kind).toBe('power');expect(a.game.state).toBe('paused');f.texts.length=0;a.frame(64);expect(f.texts).toContain('接住道具');
  f.events.down(f.touch(1,50,50));f.events.up(f.touch(1,50,50));expect(a.tutorial.tip).toBeUndefined();expect(a.game.state).toBe('running');
  a.game.physics.powers.spawn(C.arena.x,C.arena.y,'triple');a.frame(80);expect(a.tutorial.tip).toBeUndefined();
 }finally{a.dispose();}
});
it('微信：「跳过引导」结束全部引导；设置里「重看新手引导」可重新开始',()=>{
 const f=wxFixture();f.storage.delete(TUTORIAL_KEY);const a=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false}),p=a as unknown as Private;
 try{a.frame(16);p.chooseMode('endless');a.frame(32);a.frame(48);const r=p.tutorialSkip!;expect(r).toBeDefined();
  f.events.down(f.touch(1,r.x+r.width/2,r.y+r.height/2));expect(a.tutorial.step).toBeUndefined();expect(a.tutorial.done).toBe(true);f.events.up(f.touch(1,r.x+r.width/2,r.y+r.height/2));
  p.settings();a.panel.actions.find(x=>x.label==='重看新手引导')!.run();expect(f.storage.get(TUTORIAL_KEY)).toEqual({basics:false,power:false,lost:false,sink:false});
 }finally{a.dispose();}
});
