import {it,expect,vi} from 'vitest';
import {RARITY,SKIN_CATALOG,skinPrice,skinsOf,findSkin} from '../src/campaign/SkinCatalog';
import {SHARD_RULES,SKIN_STAR_GATES,ShardWallet} from '../src/campaign/Shards';
import {Wardrobe,WARDROBE_KEYS} from '../wechat-game/src/Wardrobe';
import {RewardGate} from '../wechat-game/src/RewardGate';
import {WechatAds} from '../wechat-game/src/Ads';
import {Analytics,ANALYTICS_EVENTS} from '../wechat-game/src/Analytics';
import {collectionLayout,drawSkinDetail,type CollectionView} from '../wechat-game/src/Collection';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';
import type {RewardedVideoAd} from '../wechat-game/src/Platform';

const memory=()=>{const m=new Map<string,unknown>();return {m,read:(k:string)=>m.get(k),write:(k:string,v:unknown)=>{m.set(k,JSON.parse(JSON.stringify(v)));}};};
const wallet=(balance:number)=>{const w=new ShardWallet();w.earnBonus(balance);return w;};

it('价格与奖励集中配置：稀有30/史诗60/传说100；视频每次5片每天5次；每日首局2片；三星2片、无尽每10阶段1片不变',()=>{
 expect([RARITY.rare.price,RARITY.epic.price,RARITY.legendary.price]).toEqual([30,60,100]);
 expect(SHARD_RULES).toMatchObject({video:5,videosPerDay:5,dailyFirstGame:2,firstThreeStars:2,endlessStageStep:10,endlessShards:1});
 // The first six keep their 2.17 star gates; each kind has every rarity represented.
 expect(SKIN_CATALOG.map(s=>`${s.kind}:${s.id}:${s.stars}`)).toEqual(['trail:comet:3','paddle:neon:6','trail:heart:9','paddle:flame:12','trail:rainbow:15','paddle:gold:18','trail:prism:20','paddle:frost:22','trail:phoenix:24','paddle:thunder:26','trail:galaxy:28','paddle:dragon:30']);
 expect(SKIN_STAR_GATES).toEqual({'trail:comet':3,'paddle:neon':6,'trail:heart':9,'paddle:flame':12,'trail:rainbow':15,'paddle:gold':18,'trail:prism':20,'paddle:frost':22,'trail:phoenix':24,'paddle:thunder':26,'trail:galaxy':28,'paddle:dragon':30});
 expect(SKIN_CATALOG.map(skinPrice)).toEqual([30,30,60,60,100,100,30,30,60,60,100,100]);expect(skinsOf('paddle')).toHaveLength(6);expect(skinsOf('trail')).toHaveLength(6);
 expect(new Set(SKIN_CATALOG.map(s=>`${s.kind}:${s.id}`)).size).toBe(SKIN_CATALOG.length);
});
it('兑换：星星不够不扣碎片；碎片不够不扣；够了扣对应价格、永久拥有并立即装备；已拥有不重复扣',()=>{
 const store=memory(),w=wallet(59),applied:string[]=[];let stars=8;const wr=new Wardrobe(store,w,()=>stars,(k,id)=>applied.push(`${k}:${id}`));
 expect(wr.redeem('trail','heart')).toBe('locked');expect(w.balance).toBe(59);
 stars=9;expect(wr.redeem('trail','heart')).toBe('short');expect(w.balance).toBe(59);
 w.earnBonus(1);expect(wr.redeem('trail','heart')).toBe('ok');expect(w.balance).toBe(0);expect(store.m.get(WARDROBE_KEYS.trails)).toEqual(['heart']);
 expect(applied).toEqual(['trail:heart']);expect(wr.selectedTrail()).toBe('heart');expect(wr.redeem('trail','heart')).toBe('owned');expect(wr.redeem('trail','nope')).toBe('unknown');
 // Paddle and trail mix freely.
 w.earnBonus(30);stars=6;expect(wr.redeem('paddle','neon')).toBe('ok');expect(wr.selectedTrail()).toBe('heart');expect(wr.selectedPaddle()).toBe('neon');
 expect(wr.equip('trail','none')).toBe(true);expect(wr.selectedPaddle()).toBe('neon');expect(wr.equip('paddle','gold')).toBe(false);
});
it('旧数据迁移：碎片余额、永久皮肤、试用、2.7流星开关、2.9冰晶挡板都保留；星星从不被扣',()=>{
 const store=memory(),now=Date.now();
 store.write(WARDROBE_KEYS.trails,['rainbow']);store.write(WARDROBE_KEYS.trail,'on');store.write(WARDROBE_KEYS.paddles,['crystal']);store.write(WARDROBE_KEYS.paddle,'crystal');
 store.write(WARDROBE_KEYS.trials,{'paddle:gold':now+3600000,heart:now+3600000});
 const shards={v:{balance:47,threeStars:[1,2],videoDay:'2000-01-01',videos:8,dailyDay:'2000-01-01'} as unknown,read(){return this.v;},write(x:unknown){this.v=x;}};
 const w=new ShardWallet(shards);expect(w.balance).toBe(47);expect(w.earnThreeStars(1)).toBe(0);expect(w.videosLeft('2000-01-01')).toBe(0);expect(w.videosLeft('2000-01-02')).toBe(5);
 const wr=new Wardrobe(store,w,()=>0);
 expect(wr.ownedTrails().sort()).toEqual(['comet','rainbow']);expect(wr.ownedPaddles()).toEqual(['flame']);expect(wr.selectedPaddle()).toBe('flame');
 expect(wr.unlockedPaddles(now).sort()).toEqual(['flame','gold']);expect(wr.unlockedTrails(now).sort()).toEqual(['comet','heart','rainbow']);
 expect(wr.collected).toBe(3);expect(w.balance).toBe(47);
 // Trials still expire on time and take the skin off.
 store.write(WARDROBE_KEYS.paddle,'gold');expect(wr.selectedPaddle(now)).toBe('gold');expect(wr.expire({trail:'none',paddle:'gold'},now+7200000)).toEqual(['paddle']);expect(wr.selectedPaddle(now+7200000)).toBe('default');
});
it('试用：每天全部皮肤合计1次，已拥有的不能试用，第二天恢复',()=>{
 const store=memory(),wr=new Wardrobe(store,wallet(0),()=>18),day=new Date(2026,10,30,12).getTime();
 expect(wr.startTrial('trail','heart',day)).toBe(true);expect(wr.trialHours('trail','heart',day)).toBe(2);expect(wr.trialsLeft('2026-11-30')).toBe(0);
 expect(wr.startTrial('paddle','gold',day)).toBe(false);expect(wr.trialsLeft('2026-12-01')).toBe(1);
 store.write(WARDROBE_KEYS.trails,['comet']);expect(wr.startTrial('trail','comet',day+86400000)).toBe(false);
});
it('广告幂等：同一视频重复关闭回调只发一次；播放中再次点击被忽略；提前关闭/加载失败不发奖励也不扣',async()=>{
 const gate=new RewardGate();let grants=0;
 // Concurrent: the second run while the first is in flight is refused.
 let finish!:(r:'rewarded')=>void;const first=gate.run(()=>new Promise(r=>{finish=r;}),()=>grants++);
 expect(await gate.run(()=>Promise.resolve('rewarded'),()=>grants++)).toBe('busy');finish('rewarded');expect(await first).toBe('rewarded');expect(grants).toBe(1);
 expect(await gate.run(()=>Promise.resolve('closed'),()=>grants++)).toBe('closed');expect(await gate.run(()=>Promise.reject(new Error('x')),()=>grants++)).toBe('unavailable');expect(grants).toBe(1);
 expect(gate.claim(99)).toBe(true);expect(gate.claim(99)).toBe(false);
 // The platform firing onClose twice (and an error afterwards) resolves the video only once.
 let close!:(r?:{isEnded?:boolean})=>void,error!:()=>void;
 const ad={load:()=>Promise.resolve(),show:()=>Promise.resolve(),onClose:(fn:(r?:{isEnded?:boolean})=>void)=>{close=fn;},onError:(fn:()=>void)=>{error=fn;}} as unknown as RewardedVideoAd;
 const ads=new WechatAds({createRewardedVideoAd:()=>ad} as never,{rewarded:'adunit-x',interstitial:'',banner:''});
 const resolved=vi.fn();const shown=ads.showRewarded().then(resolved);close({isEnded:true});close({isEnded:true});error();await shown;
 expect(resolved).toHaveBeenCalledTimes(1);expect(resolved).toHaveBeenCalledWith('rewarded');
});
it('微信：视频奖励只在看完后发放，连点两次只播一次、只发一次；未配置广告位时不出现广告入口但碎片照常可赚',async()=>{
 const f=wxFixture();let close:((r?:{isEnded?:boolean})=>void)|undefined;const shows=vi.fn();
 f.wx.createRewardedVideoAd=()=>({load:()=>Promise.resolve(),show:()=>{shows();setTimeout(()=>{close?.({isEnded:true});close?.({isEnded:true});},5);return Promise.resolve();},onClose:fn=>{close=fn;},onError:()=>{}} as RewardedVideoAd);
 const app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false,ads:{rewarded:'adunit-r',interstitial:'',banner:''}});
 const tap=(id:string)=>(app as unknown as {onCollection(id:string):void}).onCollection(id);
 try{app.frame(16);(app as unknown as {skins():void}).skins();tap('video');tap('video');await vi.waitFor(()=>expect((app as unknown as {busy:boolean}).busy).toBe(false));
  expect(shows).toHaveBeenCalledTimes(1);expect(app.shards.balance).toBe(5);expect(app.panel.collection!.view.videosLeft).toBe(4);
  expect(app.analytics.counts).toMatchObject({shop_open:1,ad_click:1,ad_complete:1,reward_grant:1});
 }finally{app.dispose();}
 const plain=wxFixture(),noAds=new MiniGameApp(plain.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});
 try{noAds.frame(16);(noAds as unknown as {skins():void}).skins();expect(noAds.panel.collection!.view.ads).toBe(false);plain.texts.length=0;noAds.frame(32);
  expect(plain.texts.some(t=>t.includes('看视频'))).toBe(false);expect(plain.texts).toContain('三星通关 · 无尽阶段 · 每日首局 都能得碎片');}finally{noAds.dispose();}
});
it('匿名统计：只上报白名单字段，经 wx.reportEvent 发送；没有该接口时静默跳过',()=>{
 const sent:[string,Record<string,string|number>][]=[],a=new Analytics({reportEvent:(e,d)=>sent.push([e,d])});
 a.track('redeem_success',{skin:'trail:heart',rarity:'epic',price:60,nickname:'张三',openid:'o123'} as never);
 expect(sent).toEqual([['redeem_success',{skin:'trail:heart',rarity:'epic',price:60}]]);expect(ANALYTICS_EVENTS).toContain('skin_preview');
 const quiet=new Analytics({});expect(()=>quiet.track('shop_open')).not.toThrow();expect(quiet.counts.shop_open).toBe(1);
});
it('微信收藏馆：浏览、预览、兑换、装备全流程记录匿名事件；兑换后立即装备',()=>{
 const f=wxFixture();f.storage.set('qiulegeqiu:wechat-stars:v1',JSON.stringify({stars:[3,3,3,0,0,0,0,0,0,0,0,0]}));
 const app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false}),tap=(id:string)=>(app as unknown as {onCollection(id:string):void}).onCollection(id);
 try{app.frame(16);// 9 stars: the 2.15 rule already granted the comet for free at first launch (kept as owned).
  expect(f.storage.get('qiulegeqiu:wechat-trails:v1')).toEqual(['comet']);app.shards.earnBonus(60);(app as unknown as {skins():void}).skins();tap('tab:trail');tap('card:trail:heart');tap('detail:redeem');
  expect(app.shards.balance).toBe(0);expect((app as unknown as {renderer:{trail:string}}).renderer.trail).toBe('heart');
  expect(app.analytics.counts).toMatchObject({shop_open:1,skin_preview:1,redeem_success:1});
  tap('detail:back');tap('close');expect(app.panel.collection).toBeUndefined();
 }finally{app.dispose();}
});
for(const [w,h] of [[320,568],[375,812],[414,896],[768,1024]] as const)
it(`布局（${w}×${h}）：详情页所有按钮在屏幕内；卡片网格不压住底部钱包栏；关闭键不碰胶囊`,()=>{
 const top=90,bottom=h-34,L=collectionLayout(w,top,bottom,4);
 expect(L.grid.y+L.grid.height).toBeLessThanOrEqual(L.wallet.y);expect(L.close.y).toBeGreaterThanOrEqual(top);
 for(const c of L.cards){expect(c.x).toBeGreaterThanOrEqual(0);expect(c.x+c.width).toBeLessThanOrEqual(w);}
 const ctx=new Proxy({measureText:(s:string)=>({width:[...s].length*8})},{get:(t,k)=>k in t?t[k as keyof typeof t]:()=>{}}) as unknown as CanvasRenderingContext2D;
 const status={skin:findSkin('trail','heart')!,owned:false,equipped:false,trialHours:0,starsNeeded:0,stageNeeded:0,bestStage:0,price:60,missing:18,canRedeem:false};
 const view:CollectionView={tab:'trail',cards:[status],shards:42,stars:12,collected:1,total:6,ads:true,videoReward:5,videosLeft:5,trialsLeft:1,equippedTrail:'none',equippedPaddle:'default'};
 const hits=drawSkinDetail(ctx,w,h,top,bottom,status,view,0);
 expect(hits.map(x=>x.id)).toEqual(['detail:video','detail:trial','detail:back']);
 for(const x of hits){expect(x.rect.y).toBeGreaterThanOrEqual(top);expect(x.rect.y+x.rect.height).toBeLessThanOrEqual(bottom);}
});
