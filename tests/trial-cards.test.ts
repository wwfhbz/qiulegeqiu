import {it,expect,vi} from 'vitest';
import {DailyBonus,Inventory,WELFARE,ITEM_KINDS,rewardText} from '../src/campaign/Welfare';
import {SKIN_TRIAL_MS} from '../src/campaign/Progress';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';
import type {RewardedVideoAd} from '../wechat-game/src/Platform';

const ADS={rewarded:'adunit-rewarded-test',interstitial:'adunit-inter-test',banner:'adunit-banner-test'};
type Private={busy:boolean;onWelfare(id:string):void;welfareCenter(tab?:string):void;onCollection(id:string):void;collection():void;collectionTab:string};
function withAds(f:ReturnType<typeof wxFixture>){let close:((r?:{isEnded?:boolean})=>void)|undefined;
 f.wx.createRewardedVideoAd=()=>({load:()=>Promise.resolve(),show:()=>{queueMicrotask(()=>close?.({isEnded:true}));return Promise.resolve();},onClose:fn=>{close=fn;},onError:()=>{}} as RewardedVideoAd);
 f.wx.createInterstitialAd=()=>({show:()=>Promise.resolve(),onError:()=>{}});
 f.wx.createBannerAd=()=>({show:()=>Promise.resolve(),hide:()=>{},destroy:()=>{},style:{left:0,top:0,width:300},onResize:()=>{},onError:()=>{}});}
const memStore=()=>{const m=new Map<string,unknown>();return {m,read:(k:string)=>m.get(k),write:(k:string,v:unknown)=>{m.set(k,JSON.parse(JSON.stringify(v)));}};};

it('2.41 试用卡：签到第 1 天送拖尾试用卡 1 张；看一次视频 +1 张（每种每天 2 次）；不能用碎片买',()=>{
 expect(WELFARE.signIn[0]).toEqual({supply:1,trailTrial:1});expect(rewardText(WELFARE.signIn[0])).toBe('补给×1 · 拖尾试用卡×1');
 const s=memStore(),inv=new Inventory(s),d=new DailyBonus(s,r=>{for(const k of ITEM_KINDS)if(r[k])inv.add(k,r[k]!);});
 d.claimSign(1,'d1');expect(inv.count('trailTrial')).toBe(1);expect(inv.count('paddleTrial')).toBe(0);
 expect(inv.earnVideo('paddleTrial','d1')).toBe(1);expect(inv.earnVideo('paddleTrial','d1')).toBe(1);expect(inv.earnVideo('paddleTrial','d1')).toBe(0);expect(inv.count('paddleTrial')).toBe(2);
 expect(WELFARE.shardPrice.paddleTrial).toBe(0);expect(WELFARE.shardPrice.trailTrial).toBe(0);
 expect(new Inventory(s).count('trailTrial')).toBe(1);// persisted
});
it('2.41 微信：背包看视频领挡板试用卡；收藏馆里对未拥有（含星星未开放）的皮肤使用，免费 2 小时，到期自动卸下',async()=>{
 const f=wxFixture();withAds(f);const a=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false,ads:ADS}),p=a as unknown as Private;
 try{a.frame(16);p.welfareCenter('bag');a.frame(32);const view=a.panel.welfare!.view;expect(view.items.map(i=>i.kind)).toEqual(['supply','rescue','revive','paddleTrial','trailTrial']);
  p.onWelfare('item:paddleTrial');await vi.waitFor(()=>expect(p.busy).toBe(false));expect(a.inventory.count('paddleTrial')).toBe(1);p.onWelfare('close');
  // 神龙之刃 needs 30 stars: the card still lets the player try it.
  p.collectionTab='paddle';p.collection();p.onCollection('card:paddle:dragon');a.frame(48);
  f.texts.length=0;a.frame(64);expect(f.texts.some(t=>t.startsWith('使用挡板试用卡 · 免费 2 小时（剩 1 张）'))).toBe(true);
  const before=Date.now();p.onCollection('detail:card');
  expect(a.inventory.count('paddleTrial')).toBe(0);expect(a.wardrobe.selectedPaddle()).toBe('dragon');expect(a.wardrobe.trialHours('paddle','dragon')).toBe(2);
  const until=(a.wardrobe.trials() as Record<string,number>)['paddle:dragon'];expect(until-before).toBeGreaterThanOrEqual(SKIN_TRIAL_MS-50);expect(until-before).toBeLessThanOrEqual(SKIN_TRIAL_MS+1000);
  // No card left and the skin is on trial: the button is gone; using again does nothing.
  f.texts.length=0;a.frame(80);expect(f.texts.some(t=>t.startsWith('使用挡板试用卡'))).toBe(false);expect(f.texts).toContain('试用中 · 剩 2 小时 · 点击卸下');expect(f.texts.some(t=>t.startsWith('再拿 '))).toBe(true);// the rest of the sheet is unchangedp.onCollection('detail:card');expect(a.inventory.count('paddleTrial')).toBe(0);
  expect(a.wardrobe.expire({trail:'none',paddle:'dragon'},until+1)).toEqual(['paddle']);expect(a.wardrobe.selectedPaddle()).toBe('default');
 }finally{a.dispose();}
});
it('2.41 背包 5 种道具在 320×568 小屏上全部显示，按钮不出界；试用卡没有碎片兑换按钮',()=>{
 for(const [w,h,dpr] of [[320,568,2],[390,844,3]] as const){const f=wxFixture(w,h,dpr);withAds(f);const a=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false,ads:ADS}),p=a as unknown as Private;
  try{a.frame(16);p.welfareCenter('bag');f.texts.length=0;a.frame(32);
   const hits=(a.panel as unknown as {hits:{rect:{x:number;y:number;width:number;height:number}}[]}).hits;
   for(const name of ['挡板试用卡','拖尾试用卡','开局补给','复活卡'])expect(f.texts).toContain(name);
   expect(f.texts.filter(t=>t.endsWith('碎片换 1 个'))).toHaveLength(3);
   for(const {rect:r} of hits){expect(r.y).toBeGreaterThanOrEqual(0);expect(r.y+r.height).toBeLessThanOrEqual(h);}
  }finally{a.dispose();}}
});
