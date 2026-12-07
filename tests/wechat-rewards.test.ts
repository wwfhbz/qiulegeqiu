import {it,expect,vi} from 'vitest';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';
import {AD_UNITS} from '../wechat-game/src/AdConfig';
import {C} from '../src/GameConfig';
import type {RewardedVideoAd} from '../wechat-game/src/Platform';
type Private={chooseMode(m:'campaign'|'endless'):void;busy:boolean;actions:{rect:{x:number;y:number;width:number;height:number};run:()=>void}[];guide:boolean;renderer:{cometTail:boolean;paddleSkin:string};settings():void;skins():void};
const ADS={rewarded:'adunit-rewarded-test',interstitial:'adunit-inter-test',banner:'adunit-banner-test'};
/** A rewarded ad that either finishes (isEnded) or is closed early. */
function withAds(f:ReturnType<typeof wxFixture>,ended=()=>true){let close:((r?:{isEnded?:boolean})=>void)|undefined;const shown=vi.fn();
 f.wx.createRewardedVideoAd=()=>({load:()=>Promise.resolve(),show:()=>{shown();queueMicrotask(()=>close?.({isEnded:ended()}));return Promise.resolve();},onClose:fn=>{close=fn;},onError:()=>{}} as RewardedVideoAd);
 f.wx.createInterstitialAd=()=>({show:()=>Promise.resolve(),onError:()=>{}});
 f.wx.createBannerAd=()=>({show:()=>Promise.resolve(),hide:()=>{},destroy:()=>{},style:{left:0,top:0,width:300},onResize:()=>{},onError:()=>{}});return shown;}
function app(f:ReturnType<typeof wxFixture>,ads=true){const a=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false,ads:ads?ADS:{rewarded:'',interstitial:'',banner:''}});a.frame(16);(a as unknown as Private).chooseMode('campaign');a.frame(32);return a;}
const lose=(a:MiniGameApp)=>{const g=a.game;if(g.state==='ready')g.start();for(const b of g.physics.balls)Object.assign(b,{x:400,y:1080,vx:0,vy:760,outsideArena:true});g.update(C.step);};
it('正式配置只填了激励视频广告位；没填的广告位：所有对应入口隐藏，生命耗尽直接结算（与之前完全一致）',()=>{
 expect(AD_UNITS).toEqual({rewarded:'adunit-79ec61869c568024',interstitial:'',banner:''});expect(AD_UNITS.rewarded).toMatch(/^adunit-[0-9a-f]{16}$/);
 const f=wxFixture();const a=app(f,false);try{for(let i=0;i<5;i++)lose(a);expect(a.game.state).toBe('gameOver');expect(a.game.awaitingRevive).toBe(false);a.frame(48);expect(a.panel.title).not.toBe('生命耗尽');expect(f.texts.join()).not.toContain('看视频');}finally{a.dispose();}
});
it('生命耗尽：弹出复活卡，看完视频+1命继续本局；最多2次，第3次直接结算',async()=>{
 const f=wxFixture();const shown=withAds(f);const a=app(f),p=a as unknown as Private;
 try{for(let round=1;round<=3;round++){
   while(a.game.state!=='gameOver')lose(a);a.frame(100*round);
   if(round<=2){expect(a.panel.title).toBe('生命耗尽');expect(a.panel.lines.join()).toContain(`还可复活 ${3-round} 次`);a.panel.actions[0].run();await vi.waitFor(()=>expect(p.busy).toBe(false));expect(a.game.state).toBe('ready');expect(a.game.lives).toBe(1);expect(a.panel.open).toBe(false);}
   else{expect(a.game.awaitingRevive).toBe(false);expect(a.panel.title).not.toBe('生命耗尽');expect(a.game.journal.events.at(-1)!.type).toBe('finish');}
  }
  expect(shown).toHaveBeenCalledTimes(2);expect(a.game.journal.events.filter(e=>e.type==='revive')).toHaveLength(2);
 }finally{a.dispose();}
});
it('中途关闭视频不发奖励；选择放弃则正常结算',async()=>{
 const f=wxFixture();withAds(f,()=>false);const a=app(f),p=a as unknown as Private;
 try{while(a.game.state!=='gameOver')lose(a);a.frame(64);a.panel.actions[0].run();await vi.waitFor(()=>expect(p.busy).toBe(false));expect(a.game.state).toBe('gameOver');expect(a.game.awaitingRevive).toBe(true);
  a.panel.actions[1].run();expect(a.game.journal.events.at(-1)!.type).toBe('finish');a.frame(80);a.frame(96);expect(a.panel.title).toContain('生命耗尽');expect(a.panel.actions.map(x=>x.label)).toEqual(['再来一次','回到主界面','▶ 看视频领 5 碎片（今日剩 5 次）']);
 }finally{a.dispose();}
});
it('丢一条命后才出现"看视频：下一球+3"，开局不出现；看完后下一次发射多3个球',async()=>{
 const f=wxFixture();withAds(f);const a=app(f),p=a as unknown as Private;
 try{a.frame(40);expect(f.texts).not.toContain('看视频：下一球 +3');
  lose(a);expect(a.game.state).toBe('ready');f.texts.length=0;a.frame(56);expect(f.texts).toContain('看视频：下一球 +3');
  p.actions.find(x=>x.rect.width===192)!.run();await vi.waitFor(()=>expect(p.busy).toBe(false));expect(a.game.boostArmed).toBe(true);
  a.game.start();expect(a.game.physics.balls.length).toBe(4);expect(a.game.journal.events.at(-1)!.type).toBe('boost');
 }finally{a.dispose();}
});
it('设置（⚙）：音乐/音效/震动为开关行并记住；皮肤页：星星开放、碎片兑换、看视频得碎片/试用24小时',async()=>{
 const f=wxFixture();withAds(f);const a=app(f),p=a as unknown as Private;
 try{p.settings();const label=(t:string)=>a.panel.actions.find(x=>x.label.startsWith(t))!;
  expect(a.panel.actions.filter(x=>x.toggle!==undefined).map(x=>x.label)).toEqual(['音乐','音效','震动']);
  label('音乐').run();expect(a.game.audio.musicOn).toBe(false);expect(a.panel.actions.find(x=>x.label==='音乐')!.toggle).toBe(false);expect(f.storage.get('qiulegeqiu:wechat-music:v1')).toBe(false);
  label('音效').run();expect(a.game.audio.sfxOn).toBe(false);label('震动').run();expect(f.storage.get('qiulegeqiu:wechat-vibrate:v1')).toBe(false);
  // Settings does not repeat the pause menu.
  for(const l of ['继续游戏','重新开始','回到主界面','皮肤','排行榜'])expect(a.panel.actions.some(x=>x.label===l)).toBe(false);p.skins();
  // 2.22 收藏馆: stars open a skin; rarity prices 30/60/100 buy it; a video gives 5 shards (5 a day) or a 2-hour trial (1 a day).
  const hall=()=>a.panel.collection!,tap=(id:string)=>(a as unknown as {onCollection(id:string):void}).onCollection(id),card=(key:string)=>hall().view.cards.find(c=>`${c.skin.kind}:${c.skin.id}`===key)!;
  expect(a.panel.title).toBe('球球幻装');expect(hall().view.tab).toBe('trail');tap('tab:paddle');expect(card('paddle:neon').starsNeeded).toBe(6);
  tap('tab:trail');expect(card('trail:comet')).toMatchObject({starsNeeded:3,price:30,owned:false});
  for(let n=1;n<=4;n++)a.progress.record(n,3);p.skins();tap('tab:trail');expect(card('trail:comet').starsNeeded).toBe(0);
  // Daily trial from the detail sheet; afterwards no trial is offered until tomorrow.
  tap('card:trail:comet');expect(hall().view.detail).toBe('trail:comet');tap('detail:trial');await vi.waitFor(()=>expect(p.busy).toBe(false));
  expect(p.renderer.cometTail).toBe(true);expect(card('trail:comet').trialHours).toBe(2);expect((a as unknown as {trialsLeft:number}).trialsLeft).toBe(0);expect(hall().view.trialsLeft).toBe(0);
  // Shard videos: 5 shards each, 5 a day, then the button reports none left.
  for(let i=0;i<5;i++){tap('video');await vi.waitFor(()=>expect(p.busy).toBe(false));}
  expect(a.shards.balance).toBe(25);expect(hall().view.videosLeft).toBe(0);tap('video');await vi.waitFor(()=>expect(p.busy).toBe(false));expect(a.shards.balance).toBe(25);
  // 30 for a rare skin: short by 5 → nothing spent; with 30 it is owned for good and worn at once.
  tap('card:trail:comet');tap('detail:redeem');expect(a.shards.balance).toBe(25);a.shards.earnBonus(5);tap('detail:redeem');
  expect(a.shards.balance).toBe(0);expect(f.storage.get('qiulegeqiu:wechat-trails:v1')).toEqual(['comet']);expect(card('trail:comet')).toMatchObject({owned:true,equipped:true,trialHours:0});
  // Paddle and trail mix freely: wearing a paddle keeps the trail.
  tap('detail:back');tap('tab:paddle');tap('card:paddle:default');expect(p.renderer.paddleSkin).toBe('default');expect(p.renderer.cometTail).toBe(true);
  // A new day brings a new trial (only for an open skin that is not owned).
  f.storage.set('qiulegeqiu:wechat-trial-day:v1','2000-01-01');p.skins();expect((a as unknown as {trialsLeft:number}).trialsLeft).toBe(1);
  tap('tab:paddle');tap('card:paddle:flame');tap('detail:trial');await vi.waitFor(()=>expect(p.busy).toBe(false));expect(p.renderer.paddleSkin).toBe('flame');expect(p.renderer.cometTail).toBe(true);
  expect((a as unknown as {trialsLeft:number}).trialsLeft).toBe(0);
  const again=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false,ads:ADS});try{expect((again as unknown as Private).renderer.paddleSkin).toBe('flame');expect(again.game.audio.musicOn).toBe(false);expect((again as unknown as {renderer:{trail:string}}).renderer.trail).toBe('comet');}finally{again.dispose();}
 }finally{a.dispose();}
});
it('第二局结束后只出现一次"添加到我的小程序"引导，点任意处关闭',()=>{
 const f=wxFixture();const a=app(f,false),p=a as unknown as Private;
 try{for(let run=1;run<=3;run++){while(a.game.state!=='gameOver')lose(a);f.texts.length=0;a.frame(200*run);a.frame(200*run+16);
   expect(p.guide).toBe(run===2);if(run===2){expect(f.texts).toContain('添加到我的小程序');const t=f.touch(1,100,300);f.events.down(t);f.events.up(t);expect(p.guide).toBe(false);}
   p.chooseMode('campaign');a.frame(200*run+32);}
 }finally{a.dispose();}
});
it('2.9 的冰晶挡板已改为烈焰燃烧：已解锁/已选择冰晶的玩家自动得到火焰挡板',()=>{
 const f=wxFixture();f.storage.set('qiulegeqiu:wechat-paddles:v1',['crystal']);f.storage.set('qiulegeqiu:wechat-paddle:v1','crystal');
 const a=app(f,false),p=a as unknown as Private;try{expect(p.renderer.paddleSkin).toBe('flame');p.skins();(a as unknown as {onCollection(id:string):void}).onCollection('tab:paddle');expect(a.panel.collection!.view.cards.find(c=>c.skin.id==='flame')).toMatchObject({owned:true,equipped:true});}finally{a.dispose();}
});
it('暂停键打开菜单：只有继续/重新开始/回到主界面（不与设置重复）；有广告时闯关可看视频跳关（最多2次）',async()=>{
 const f=wxFixture();withAds(f);const a=app(f),p=a as unknown as Private&{view:{width:number;titleY:number}};
 try{const g=a.game;g.start();a.frame(50);const t=f.touch(1,p.view.width-126,p.view.titleY+18);f.events.down(t);f.events.up(t);
  expect(g.state).toBe('paused');expect(a.panel.title).toBe('游戏暂停');
  expect(a.panel.actions.map(x=>x.label).filter(l=>!l.startsWith('▶'))).toEqual(['继续游戏','重新开始','回到主界面']);
  const skip=()=>a.panel.actions.find(x=>x.label.startsWith('▶ 看视频跳过本关'));expect(skip()!.label).toContain('还可 2 次');
  skip()!.run();await vi.waitFor(()=>expect(p.busy).toBe(false));expect(g.levels.current.number).toBe(2);expect(g.state).toBe('ready');expect(g.journal.events.at(-1)!.type).toBe('skip');
  (a as unknown as {menu():void}).menu();skip()!.run();await vi.waitFor(()=>expect(p.busy).toBe(false));expect(g.levels.current.number).toBe(3);
  (a as unknown as {menu():void}).menu();expect(skip()).toBeUndefined();
  a.panel.actions.find(x=>x.label==='继续游戏')!.run();expect(a.panel.open).toBe(false);
  // 回到主界面 asks first (inside the panel) while a run is in progress, then shows the mode picker.
  g.start();(a as unknown as {menu():void}).menu();a.panel.actions.find(x=>x.label==='回到主界面')!.run();expect(a.panel.title).toBe('回到主界面');a.panel.actions.find(x=>x.label==='回到主界面')!.run();expect(a.panel.title).toBe('选择游戏模式');expect(g.journal.events).toHaveLength(0);
  // Endless never offers a skip.
  (a as unknown as Private).chooseMode('endless');a.game.start();(a as unknown as {menu():void}).menu();expect(skip()).toBeUndefined();
 }finally{a.dispose();}
});
