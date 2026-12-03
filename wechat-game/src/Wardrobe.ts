import type {TrailSkin,PaddleSkin} from '../../src/Renderer';
import {isTrailSkin,isPaddleSkin,migratePaddle} from '../../shared/Skins';
import {SKIN_CATALOG,findSkin,skinPrice,skinsOf,type SkinEntry,type SkinKind} from '../../src/campaign/SkinCatalog';
import {SKIN_TRIAL_MS,SKIN_TRIALS_PER_DAY,trialHoursLeft} from '../../src/campaign/Progress';
import {dayKey,type ShardWallet} from '../../src/campaign/Shards';

/** Storage keys: the same strings every version since 2.7 has used, so nothing a player owns is ever lost. */
export const WARDROBE_KEYS={
 trail:'qiulegeqiu:wechat-trail:v1',trails:'qiulegeqiu:wechat-trails:v1',
 paddle:'qiulegeqiu:wechat-paddle:v1',paddles:'qiulegeqiu:wechat-paddles:v1',
 trials:'qiulegeqiu:wechat-trail-trials:v1',trialDay:'qiulegeqiu:wechat-trial-day:v1',
} as const;
export interface WardrobeStore {read(key:string):unknown;write(key:string,value:unknown):void}
export type TrailId=Exclude<TrailSkin,'none'>;export type PaddleId=Exclude<PaddleSkin,'default'>;
/** Everything the collection hall shows about one skin. */
export interface SkinStatus {
 skin:SkinEntry;owned:boolean;equipped:boolean;
 /** Hours left on a video trial (0 when none). */
 trialHours:number;
 /** Stars still needed before it can be redeemed (0 once open by stars or by the endless stage). */
 starsNeeded:number;
 /** Endless stages still needed for the same gate (0 once open), and the endless best so far. */
 stageNeeded:number;bestStage:number;price:number;
 /** Shards still missing (0 when the balance covers the price). */
 missing:number;
 canRedeem:boolean;
}
export type RedeemResult='ok'|'owned'|'locked'|'short'|'unknown';
/**
 * WeChat skins owned, worn and on trial. Paddle and trail are chosen independently (free mix and match).
 * Cosmetic only: nothing here touches physics, hit boxes, scoring or difficulty.
 */
export class Wardrobe {
 /** bestStage (2.26): a skin opens with ★N campaign stars OR an endless best of stage N, whichever comes first. */
 constructor(private store:WardrobeStore,private wallet:ShardWallet,private stars:()=>number,private apply:(kind:SkinKind,id:string)=>void=()=>{},private bestStage:()=>number=()=>0){}
 ownedTrails():TrailId[]{const list=this.store.read(WARDROBE_KEYS.trails),legacy=this.store.read(WARDROBE_KEYS.trail);
  const ids=Array.isArray(list)?[...new Set(list)].filter((v):v is TrailId=>isTrailSkin(v)&&v!=='none'):[];
  // 2.7 stored the comet as an on/off switch: either value means the comet was unlocked.
  if((legacy==='on'||legacy==='off')&&!ids.includes('comet'))ids.push('comet');return ids;}
 ownedPaddles():PaddleId[]{const list=this.store.read(WARDROBE_KEYS.paddles);return Array.isArray(list)?[...new Set(list.map(migratePaddle))].filter((v):v is PaddleId=>isPaddleSkin(v)&&v!=='default'):[];}
 owns(kind:SkinKind,id:string){return kind==='trail'?this.ownedTrails().includes(id as TrailId):this.ownedPaddles().includes(id as PaddleId);}
 trials():Record<string,number>{const v=this.store.read(WARDROBE_KEYS.trials);return v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,number>:{};}
 /** Trial expiry; 2.15 stored bare trail ids. */
 trialAt(kind:SkinKind,id:string){const t=this.trials();return t[`${kind}:${id}`]??(kind==='trail'?t[id]:undefined);}
 trialHours(kind:SkinKind,id:string,now=Date.now()){return this.owns(kind,id)?0:trialHoursLeft(this.trialAt(kind,id),now);}
 /** Owned for good or on an active trial. */
 wearable(kind:SkinKind,id:string,now=Date.now()){return this.owns(kind,id)||this.trialHours(kind,id,now)>0;}
 unlockedTrails(now=Date.now()):TrailId[]{return skinsOf('trail').map(s=>s.id as TrailId).filter(id=>this.wearable('trail',id,now));}
 unlockedPaddles(now=Date.now()):PaddleId[]{return skinsOf('paddle').map(s=>s.id as PaddleId).filter(id=>this.wearable('paddle',id,now));}
 selectedTrail(now=Date.now()):TrailSkin{const v=this.store.read(WARDROBE_KEYS.trail);if(v==='on')return 'comet';return isTrailSkin(v)&&(v==='none'||this.wearable('trail',v,now))?v:'none';}
 selectedPaddle(now=Date.now()):PaddleSkin{const v=migratePaddle(this.store.read(WARDROBE_KEYS.paddle));return isPaddleSkin(v)&&(v==='default'||this.wearable('paddle',v,now))?v:'default';}
 /** Wear a skin (or take it off with 'none' / 'default'). Only owned or trial skins can be worn. */
 equip(kind:SkinKind,id:string,now=Date.now()){
  const off=kind==='trail'?id==='none':id==='default';if(!off&&!this.wearable(kind,id,now))return false;
  this.store.write(kind==='trail'?WARDROBE_KEYS.trail:WARDROBE_KEYS.paddle,id);this.apply(kind,id);return true;
 }
 equipped(kind:SkinKind,now=Date.now()):string{return kind==='trail'?this.selectedTrail(now):this.selectedPaddle(now);}
 status(skin:SkinEntry,now=Date.now()):SkinStatus{
  const owned=this.owns(skin.kind,skin.id),price=skinPrice(skin),stars=this.stars(),stage=this.bestStage(),open=stars>=skin.stars||stage>=skin.stars;
  const starsNeeded=open?0:skin.stars-stars,stageNeeded=open?0:skin.stars-stage,missing=Math.max(0,price-this.wallet.balance);
  return {skin,owned,equipped:this.equipped(skin.kind,now)===skin.id,trialHours:this.trialHours(skin.kind,skin.id,now),starsNeeded,stageNeeded,bestStage:stage,price,missing,canRedeem:!owned&&starsNeeded===0&&missing===0};
 }
 /** Spend the skin's price, keep it for good and wear it at once. Never spends unless every check passes. */
 redeem(kind:SkinKind,id:string):RedeemResult{
  const skin=findSkin(kind,id);if(!skin)return 'unknown';
  const s=this.status(skin);if(s.owned)return 'owned';if(s.starsNeeded>0)return 'locked';
  if(!this.wallet.spend(s.price))return 'short';
  const key=kind==='trail'?WARDROBE_KEYS.trails:WARDROBE_KEYS.paddles,list=kind==='trail'?this.ownedTrails():this.ownedPaddles();
  this.store.write(key,[...new Set([...list,id])]);this.equip(kind,id);return 'ok';
 }
 /** One video trial per local day across all skins. */
 trialsLeft(day=dayKey()){return this.store.read(WARDROBE_KEYS.trialDay)===day?0:SKIN_TRIALS_PER_DAY;}
 startTrial(kind:SkinKind,id:string,now=Date.now()){
  if(!findSkin(kind,id)||this.owns(kind,id)||this.trialsLeft(dayKey(now))<=0)return false;
  this.store.write(WARDROBE_KEYS.trialDay,dayKey(now));this.store.write(WARDROBE_KEYS.trials,{...this.trials(),[`${kind}:${id}`]:now+SKIN_TRIAL_MS});this.equip(kind,id,now);return true;
 }
 /** 2.41 试用卡: a 2-hour trial of any skin not owned (star-locked ones too), outside the daily video trial. */
 startCardTrial(kind:SkinKind,id:string,now=Date.now()){
  if(!findSkin(kind,id)||this.owns(kind,id)||this.trialHours(kind,id,now)>0)return false;
  this.store.write(WARDROBE_KEYS.trials,{...this.trials(),[`${kind}:${id}`]:now+SKIN_TRIAL_MS});this.equip(kind,id,now);return true;
 }
 /** Take off a worn skin whose trial ran out; returns the kinds that changed. */
 expire(worn:{trail:string;paddle:string},now=Date.now()){const changed:SkinKind[]=[];
  if(worn.trail!=='none'&&!this.wearable('trail',worn.trail,now)){this.equip('trail','none',now);changed.push('trail');}
  if(worn.paddle!=='default'&&!this.wearable('paddle',worn.paddle,now)){this.equip('paddle','default',now);changed.push('paddle');}
  return changed;}
 /** Count for the collection badge: skins owned out of the whole catalog. */
 get collected(){return SKIN_CATALOG.filter(s=>this.owns(s.kind,s.id)).length;}
}
