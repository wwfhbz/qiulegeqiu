import {it,expect,vi} from 'vitest';
import {Inventory,DailyBonus,WELFARE,WELFARE_KEYS,type Reward} from '../src/campaign/Welfare';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';
import {C} from '../src/GameConfig';
import {RESCUE_MIN_PRESSURE} from '../shared/Challenge';
import type {RewardedVideoAd} from '../wechat-game/src/Platform';
import {welfareLayout} from '../wechat-game/src/WelfareView';

type Act={rect:{x:number;y:number;width:number;height:number};run:()=>void};
type Private={chooseMode(m:'campaign'|'endless'):void;busy:boolean;actions:Act[];offlinePreference:boolean;onWelfare(id:string):void;welfareCenter(tab?:string):void;modePicker():void};
const ADS={rewarded:'adunit-rewarded-test',interstitial:'adunit-inter-test',banner:'adunit-banner-test'};
function withAds(f:ReturnType<typeof wxFixture>){let close:((r?:{isEnded?:boolean})=>void)|undefined;const shown=vi.fn();
 f.wx.createRewardedVideoAd=()=>({load:()=>Promise.resolve(),show:()=>{shown();queueMicrotask(()=>close?.({isEnded:true}));return Promise.resolve();},onClose:fn=>{close=fn;},onError:()=>{}} as RewardedVideoAd);
 f.wx.createInterstitialAd=()=>({show:()=>Promise.resolve(),onError:()=>{}});
 f.wx.createBannerAd=()=>({show:()=>Promise.resolve(),hide:()=>{},destroy:()=>{},style:{left:0,top:0,width:300},onResize:()=>{},onError:()=>{}});return shown;}
function mk(f:ReturnType<typeof wxFixture>,ads=true){const a=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false,...(ads?{ads:ADS}:{})});a.frame(16);return a;}
const memStore=()=>{const m=new Map<string,unknown>();return {m,read:(k:string)=>m.get(k),write:(k:string,v:unknown)=>{m.set(k,JSON.parse(JSON.stringify(v)));}};};
const lose=(a:MiniGameApp)=>{const g=a.game;if(g.state==='ready')g.start();for(const b of g.physics.balls)Object.assign(b,{x:400,y:1080,vx:0,vy:760,outsideArena:true});g.update(C.step);};

it('背包：每种道具最多 9 个；每天每种 2 次视频；跨天恢复；满了视频不发',()=>{
 const s=memStore(),inv=new Inventory(s);
 expect(inv.add('supply',20)).toBe(9);expect(inv.count('supply')).toBe(9);expect(inv.earnVideo('supply','d1')).toBe(0);expect(inv.videosLeft('supply','d1')).toBe(2);
 expect(inv.earnVideo('rescue','d1')).toBe(1);expect(inv.earnVideo('rescue','d1')).toBe(1);expect(inv.earnVideo('rescue','d1')).toBe(0);expect(inv.videosLeft('rescue','d1')).toBe(0);
 expect(inv.videosLeft('revive','d1')).toBe(2);expect(inv.videosLeft('rescue','d2')).toBe(2);expect(inv.earnVideo('rescue','d2')).toBe(1);expect(inv.count('rescue')).toBe(3);
 expect(inv.use('revive')).toBe(false);expect(inv.use('rescue')).toBe(true);
 const again=new Inventory(s);expect(again.count('rescue')).toBe(2);expect(again.count('supply')).toBe(9);expect(again.total).toBe(11);
 s.write(WELFARE_KEYS.items,{supply:-3,rescue:'x',revive:99});const bad=new Inventory(s);expect([bad.count('supply'),bad.count('rescue'),bad.count('revive')]).toEqual([0,0,9]);
});
it('七日签到：累计天数，断签不重置，每天一次；双倍只翻倍一次；第 8 天从头开始',()=>{
 const paid:Reward[]=[];const s=memStore(),d=new DailyBonus(s,r=>paid.push(r));
 expect(d.signState('d1')).toEqual({signed:false,index:0,count:0});
 expect(d.claimSign(2,'d1')).toEqual({supply:2,trailTrial:2});expect(d.claimSign(1,'d1')).toBeNull();expect(d.claimSign(2,'d1')).toBeNull();
 expect(d.signState('d1')).toEqual({signed:true,index:0,count:1});
 expect(d.claimSign(1,'d5')).toEqual({shards:3});// missed days do not reset
 for(let i=3;i<=7;i++)d.claimSign(1,`e${i}`);expect(paid.at(-1)).toEqual(WELFARE.signIn[6]);
 expect(new DailyBonus(s,()=>{}).signState('f').index).toBe(0);expect(paid).toHaveLength(7);
});
it('每日任务：进度、领取一次、宝箱需全部领完；零点重置',()=>{
 const paid:Reward[]=[];const d=new DailyBonus(memStore(),r=>paid.push(r));
 expect(d.pending('d1')).toBe(true);d.claimSign(1,'d1');expect(d.pending('d1')).toBe(false);
 d.record('endless',2,'d1');expect(d.claimTask('endless3',1,'d1')).toBeNull();d.record('endless',1,'d1');expect(d.pending('d1')).toBe(true);
 expect(d.claimTask('endless3',2,'d1')).toEqual({shards:6});expect(d.claimTask('endless3',1,'d1')).toBeNull();
 d.record('stars3',1,'d1');d.record('bricks',1499,'d1');d.record('bricks',1,'d1');d.record('stage',12,'d1');d.record('stage',4,'d1');expect(d.progress('stage','d1')).toBe(12);
 expect(d.chestState('d1').ready).toBe(false);for(const id of ['stars3','bricks','stage10'] as const)expect(d.claimTask(id,1,'d1')).not.toBeNull();
 expect(d.chestState('d1')).toEqual({ready:true,claimed:false});expect(d.claimChest(2,'d1')).toEqual({shards:10,revive:2});expect(d.claimChest(1,'d1')).toBeNull();
 expect(d.tasks('d2').every(t=>t.value===0&&!t.claimed)).toBe(true);expect(d.chestState('d2')).toEqual({ready:false,claimed:false});
});
it('微信：福利中心签到 / 看视频双倍 / 背包视频，奖励进碎片与背包并打点',async()=>{
 const f=wxFixture();const shown=withAds(f);const a=mk(f),p=a as unknown as Private;const track=vi.spyOn(a.analytics,'track');
 try{expect(a.panel.actions.map(x=>x.label)).toContain('福利');a.panel.actions.find(x=>x.label==='福利')!.run();expect(a.panel.welfare).toBeTruthy();a.frame(32);
  expect(a.panel.welfare!.view.sign.signed).toBe(false);p.onWelfare('sign:2');await vi.waitFor(()=>expect(p.busy).toBe(false));
  expect(shown).toHaveBeenCalledTimes(1);expect(a.inventory.count('supply')).toBe(2);expect(a.panel.welfare!.view.sign.signed).toBe(true);
  p.onWelfare('sign:1');expect(a.inventory.count('supply')).toBe(2);
  p.onWelfare('tab:bag');expect(a.panel.welfare!.view.tab).toBe('bag');
  for(let i=0;i<3;i++){p.onWelfare('item:revive');await vi.waitFor(()=>expect(p.busy).toBe(false));}
  expect(a.inventory.count('revive')).toBe(2);expect(a.panel.welfare!.view.items.find(x=>x.kind==='revive')!.videosLeft).toBe(0);
  expect(track.mock.calls.map(c=>c[0])).toEqual(expect.arrayContaining(['signin_claim','item_video','reward_grant']));
  p.onWelfare('close');a.frame(400);expect(a.panel.welfare).toBeUndefined();expect(a.panel.title).toBe('选择游戏模式');
 }finally{a.dispose();}
});
it('微信：没有广告位时也能普通领取，背包视频与双倍按钮不出现',()=>{
 const f=wxFixture();const a=mk(f,false),p=a as unknown as Private;
 try{p.welfareCenter('sign');a.frame(32);expect(f.texts.join()).not.toContain('看视频');p.onWelfare('sign:1');expect(a.inventory.count('supply')).toBe(1);}finally{a.dispose();}
});
it('微信：无尽用库存补给 / 救援不看视频，仍受每局一次限制',()=>{
 const f=wxFixture();const shown=withAds(f);const a=mk(f),p=a as unknown as Private;p.offlinePreference=true;
 try{a.inventory.add('supply',2);a.inventory.add('rescue',2);p.chooseMode('endless');a.frame(32);f.texts.length=0;a.frame(48);
  expect(f.texts).toContain('使用开局补给（剩 2）');p.actions.find(x=>x.rect.width===240)!.run();expect(a.game.supplyArmed).toBe(true);expect(a.inventory.count('supply')).toBe(1);
  f.texts.length=0;a.frame(64);expect(f.texts.join()).not.toContain('开局补给（剩');
  a.game.start();const fld=a.game.physics.endless!;for(let i=0;i<40;i++)(fld as unknown as {descend():void}).descend();fld.shieldUntil=0;fld.pressure=RESCUE_MIN_PRESSURE;f.texts.length=0;a.frame(80);expect(f.texts).toContain('救命！使用压线救援（剩 2）');
  p.actions.find(x=>x.rect.width===200)!.run();expect(a.game.rescueUsed).toBe(true);expect(a.inventory.count('rescue')).toBe(1);
  a.game.physics.endless!.pressure=RESCUE_MIN_PRESSURE;f.texts.length=0;a.frame(96);expect(f.texts.join()).not.toContain('救命！');
  expect(shown).not.toHaveBeenCalled();
 }finally{a.dispose();}
});
it('微信：复活卡在无广告时也能复活，最多 2 次，事件照常记录',()=>{
 const f=wxFixture();const a=mk(f,false),p=a as unknown as Private;
 try{a.inventory.add('revive',5);p.chooseMode('campaign');a.frame(32);
  for(let round=1;round<=3;round++){while(a.game.state!=='gameOver')lose(a);a.frame(100*round);
   if(round<=2){expect(a.panel.title).toBe('生命耗尽');expect(a.panel.actions.some(x=>x.label.startsWith('▶'))).toBe(false);a.panel.actions.find(x=>x.label.startsWith('使用复活卡'))!.run();expect(a.game.state).toBe('ready');expect(a.panel.open).toBe(false);}
   else expect(a.game.awaitingRevive).toBe(false);}
  expect(a.inventory.count('revive')).toBe(3);expect(a.game.journal.events.filter(e=>e.type==='revive')).toHaveLength(2);
 }finally{a.dispose();}
});
it('微信：打开游戏总是主页面（模式选择），不自动弹签到；福利键用红点提示',()=>{
 for(const runs of [0,3]){const f=wxFixture();if(runs)f.storage.set('qiulegeqiu:wechat-runs:v1',runs);const a=mk(f),p=a as unknown as Private;
  try{a.frame(32);expect(a.panel.welfare).toBeUndefined();expect(a.panel.title).toBe('选择游戏模式');expect(a.panel.welfareDot).toBe(true);
   p.modePicker();a.frame(48);expect(a.panel.welfare).toBeUndefined();}finally{a.dispose();}}
});
it('微信：任务进度来自游戏（无尽局数、三星、消砖），福利键有红点',()=>{
 const f=wxFixture();const a=mk(f);
 try{a.frame(32);expect(a.panel.welfareDot).toBe(true);a.daily.claimSign(1);a.frame(48);expect(a.panel.welfareDot).toBe(false);
  a.game.onLevelCleared?.(1,3);expect(a.daily.progress('stars3')).toBe(1);a.frame(64);expect(a.panel.welfareDot).toBe(true);
 }finally{a.dispose();}
});
it('福利中心四种屏幕布局：每页按钮都在屏幕内',()=>{
 for(const [w,h,dpr] of [[320,568,2],[375,667,2],[390,844,3],[430,932,3]]){
  const f=wxFixture(w,h,dpr);withAds(f);const a=mk(f),p=a as unknown as Private;
  try{a.inventory.add('revive',1);for(const tab of ['sign','tasks','bag']){p.welfareCenter(tab);a.frame(32+tab.length);
    const hits=(a.panel as unknown as {hits:{rect:{x:number;y:number;width:number;height:number}}[]}).hits;expect(hits.length).toBeGreaterThanOrEqual(tab==='tasks'?4:5);
    for(const {rect:r} of hits){expect(r.x).toBeGreaterThanOrEqual(0);expect(r.x+r.width).toBeLessThanOrEqual(w+0.5);expect(r.y).toBeGreaterThanOrEqual(0);expect(r.y+r.height).toBeLessThanOrEqual(h);}
    const L=welfareLayout(w,20,h-20);expect(L.body.height).toBeGreaterThan(300);}
  }finally{a.dispose();}}
});
it('2.28 碎片换道具：补给/救援 10 片、复活卡 20 片；碎片不足或背包满时不扣碎片',()=>{
 expect(WELFARE.shardPrice).toEqual({supply:10,rescue:10,revive:20,paddleTrial:0,trailTrial:0});
 const f=wxFixture();const a=mk(f),p=a as unknown as Private;
 try{a.shards.earnBonus(25);p.welfareCenter('bag');a.frame(32);
  expect(a.panel.welfare!.view.items.map(i=>i.price)).toEqual([10,10,20,0,0]);
  p.onWelfare('buy:revive');expect(a.inventory.count('revive')).toBe(1);expect(a.shards.balance).toBe(5);
  p.onWelfare('buy:supply');expect(a.inventory.count('supply')).toBe(0);expect(a.shards.balance).toBe(5);// not enough
  a.shards.earnBonus(200);a.inventory.add('rescue',9);p.onWelfare('buy:rescue');expect(a.inventory.count('rescue')).toBe(9);expect(a.shards.balance).toBe(205);// full
  f.texts.length=0;a.frame(48);expect(f.texts).toContain('10 碎片换 1 个');expect(f.texts).toContain('20 碎片换 1 个');
 }finally{a.dispose();}
});
it('2.28 福利键有可领取内容时显示「可领取」，领完后恢复「福利」',()=>{
 const f=wxFixture();const a=mk(f);
 try{f.texts.length=0;a.frame(32);expect(f.texts).toContain('可领取');a.daily.claimSign(1);f.texts.length=0;a.frame(48);expect(f.texts).toContain('福利');expect(f.texts).not.toContain('可领取');}finally{a.dispose();}
});
