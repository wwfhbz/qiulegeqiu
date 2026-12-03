import {dayKey} from './Shards';
/**
 * WeChat 福利中心 (2.23): item bag, 7-day sign-in and daily tasks. All numbers live here.
 * Items reuse the verified rewarded effects (start supply, line rescue, revive) with their per-run caps
 * unchanged, so a stocked item never makes a run stronger than a watched video would.
 */
export type ItemKind='supply'|'rescue'|'revive'|'paddleTrial'|'trailTrial';
/** 2.41: 试用卡 — one card = a 2-hour trial of any paddle / trail the player does not own yet. */
export type TrialCard='paddleTrial'|'trailTrial';
export const TRIAL_CARDS:readonly TrialCard[]=['paddleTrial','trailTrial'];
export const ITEM_KINDS:readonly ItemKind[]=['supply','rescue','revive','paddleTrial','trailTrial'];
export const ITEMS:Readonly<Record<ItemKind,{name:string;desc:string}>>={
 supply:{name:'开局补给',desc:'无尽开局 +3 球 · 30 秒护盾'},
 rescue:{name:'压线救援',desc:'无尽压线时清掉底部 5 行'},
 revive:{name:'复活卡',desc:'生命耗尽后继续本局'},
 paddleTrial:{name:'挡板试用卡',desc:'任选一款未拥有的挡板，免费用 2 小时'},
 trailTrial:{name:'拖尾试用卡',desc:'任选一款未拥有的拖尾，免费用 2 小时'},
};
export interface Reward {shards?:number;supply?:number;rescue?:number;revive?:number;paddleTrial?:number;trailTrial?:number}
export const WELFARE={
 /** Most of one item a player can hold. */
 itemCap:9,
 /** 2.28 shard sink: shards for one item in the bag (no daily limit beyond the cap); an ad is still the cheaper way. 0 = not for shards (trial cards). */
 shardPrice:{supply:10,rescue:10,revive:20,paddleTrial:0,trailTrial:0} as Readonly<Record<ItemKind,number>>,
 /** Rewarded videos per item per local day in the bag (+1 each). */
 itemVideosPerDay:2,
 /** 7-day sign-in by cumulative days (day 1 also gives a 拖尾试用卡, 2.41) (a missed day never resets it); after day 7 it starts over. */
 signIn:[{supply:1,trailTrial:1},{shards:3},{rescue:1},{shards:5},{revive:1},{shards:8},{supply:2,rescue:2,revive:1,shards:10}] as readonly Reward[],
 /** Daily tasks (reset at local midnight). */
 tasks:[
  {id:'endless3',text:'玩 3 局无尽模式',key:'endless',goal:3,reward:{shards:3}},
  {id:'stars3',text:'闯关获得 1 次三星',key:'stars3',goal:1,reward:{supply:1}},
  {id:'bricks',text:'累计消除 1500 块砖',key:'bricks',goal:1500,reward:{shards:3}},
  {id:'stage10',text:'无尽到达第 10 阶段',key:'stage',goal:10,reward:{rescue:1}},
 ] as const,
 /** Chest for finishing every task of the day. */
 chest:{shards:5,revive:1} as Reward,
} as const;
export type TaskKey=typeof WELFARE.tasks[number]['key'];
export type TaskId=typeof WELFARE.tasks[number]['id'];
export function scaleReward(r:Reward,times:number):Reward{const out:Reward={};for(const [k,v] of Object.entries(r))out[k as keyof Reward]=(v as number)*times;return out;}
export function rewardText(r:Reward){const parts:string[]=[];if(r.supply)parts.push(`补给×${r.supply}`);if(r.rescue)parts.push(`救援×${r.rescue}`);if(r.revive)parts.push(`复活卡×${r.revive}`);if(r.paddleTrial)parts.push(`挡板试用卡×${r.paddleTrial}`);if(r.trailTrial)parts.push(`拖尾试用卡×${r.trailTrial}`);if(r.shards)parts.push(`碎片 ${r.shards}`);return parts.join(' · ');}
export interface WelfareStore {read(key:string):unknown;write(key:string,value:unknown):void}
export const WELFARE_KEYS={items:'qiulegeqiu:wechat-items:v1',signIn:'qiulegeqiu:wechat-signin:v1',daily:'qiulegeqiu:wechat-daily:v1',popup:'qiulegeqiu:wechat-signin-popup:v1'} as const;
const int=(v:unknown,min=0)=>Number.isInteger(v)&&(v as number)>=min?v as number:min;

/** Stocked items, capped at WELFARE.itemCap each, with their daily rewarded-video allowance. */
export class Inventory {
 private state:{supply:number;rescue:number;revive:number;paddleTrial:number;trailTrial:number;videoDay:string;videos:Record<string,number>};
 constructor(private store:WelfareStore){const v=store.read(WELFARE_KEYS.items) as Partial<Inventory['state']>|undefined;
  this.state={supply:int(v?.supply),rescue:int(v?.rescue),revive:int(v?.revive),paddleTrial:int(v?.paddleTrial),trailTrial:int(v?.trailTrial),videoDay:typeof v?.videoDay==='string'?v.videoDay:'',videos:v?.videos&&typeof v.videos==='object'?{...v.videos}:{}};}
 private save(){this.store.write(WELFARE_KEYS.items,this.state);}
 count(kind:ItemKind){return Math.min(WELFARE.itemCap,this.state[kind]);}
 /** Add up to the cap; returns how many were actually added. */
 add(kind:ItemKind,n:number){const before=this.count(kind),after=Math.min(WELFARE.itemCap,before+Math.max(0,Math.floor(n)));this.state[kind]=after;this.save();return after-before;}
 /** Spend one; false (and nothing changes) when none is left. */
 use(kind:ItemKind){if(this.count(kind)<=0)return false;this.state[kind]=this.count(kind)-1;this.save();return true;}
 videosLeft(kind:ItemKind,day=dayKey()){return Math.max(0,WELFARE.itemVideosPerDay-(this.state.videoDay===day?this.state.videos[kind]??0:0));}
 /** One watched bag video: +1 item, counted against today's allowance. 0 when out of videos or the bag is full. */
 earnVideo(kind:ItemKind,day=dayKey()){if(this.videosLeft(kind,day)<=0||this.count(kind)>=WELFARE.itemCap)return 0;
  if(this.state.videoDay!==day){this.state.videoDay=day;this.state.videos={};}this.state.videos[kind]=(this.state.videos[kind]??0)+1;return this.add(kind,1);}
 get total(){return ITEM_KINDS.reduce((n,k)=>n+this.count(k),0);}
}

interface DailyState {day:string;progress:Record<string,number>;claimed:string[];chest:boolean}
/** 7-day sign-in and daily tasks. Claims are idempotent: each reward is paid once per day whatever the path. */
export class DailyBonus {
 private sign:{count:number;last:string};private daily:DailyState;
 constructor(private store:WelfareStore,private pay:(r:Reward)=>void){
  const s=store.read(WELFARE_KEYS.signIn) as {count?:unknown;last?:unknown}|undefined;this.sign={count:int(s?.count),last:typeof s?.last==='string'?s.last:''};
  const d=store.read(WELFARE_KEYS.daily) as Partial<DailyState>|undefined;
  this.daily={day:typeof d?.day==='string'?d.day:'',progress:d?.progress&&typeof d.progress==='object'?{...d.progress}:{},claimed:Array.isArray(d?.claimed)?d.claimed.filter((x):x is string=>typeof x==='string'):[],chest:d?.chest===true};
 }
 private roll(day:string){if(this.daily.day!==day)this.daily={day,progress:{},claimed:[],chest:false};}
 private saveDaily(){this.store.write(WELFARE_KEYS.daily,this.daily);}
 // ---- sign-in
 signState(day=dayKey()){const signed=this.sign.last===day;return {signed,index:(signed?this.sign.count-1:this.sign.count)%WELFARE.signIn.length,count:this.sign.count};}
 /** Claim today's sign-in (times = 2 after a watched video); null when already claimed today. */
 claimSign(times=1,day=dayKey()){const st=this.signState(day);if(st.signed)return null;const r=scaleReward(WELFARE.signIn[st.index],times);
  this.sign={count:this.sign.count+1,last:day};this.store.write(WELFARE_KEYS.signIn,this.sign);this.pay(r);return r;}
 // ---- tasks
 /** Add progress (counts) or raise a best value (stage). */
 record(key:TaskKey,value:number,day=dayKey()){this.roll(day);const p=this.daily.progress;if(key==='stage')p[key]=Math.max(p[key]??0,value);else p[key]=(p[key]??0)+Math.max(0,value);this.saveDaily();}
 progress(key:TaskKey,day=dayKey()){this.roll(day);return this.daily.progress[key]??0;}
 tasks(day=dayKey()){this.roll(day);return WELFARE.tasks.map(t=>{const value=Math.min(t.goal,this.daily.progress[t.key]??0);return {...t,value,done:value>=t.goal,claimed:this.daily.claimed.includes(t.id)};});}
 claimTask(id:TaskId,times=1,day=dayKey()){const t=this.tasks(day).find(x=>x.id===id);if(!t||!t.done||t.claimed)return null;
  this.daily.claimed.push(id);this.saveDaily();const r=scaleReward(t.reward,times);this.pay(r);return r;}
 chestState(day=dayKey()){const all=this.tasks(day).every(t=>t.claimed);return {ready:all&&!this.daily.chest,claimed:this.daily.chest};}
 claimChest(times=1,day=dayKey()){if(!this.chestState(day).ready)return null;this.daily.chest=true;this.saveDaily();const r=scaleReward(WELFARE.chest,times);this.pay(r);return r;}
 /** Something is waiting to be claimed (the red dot). */
 pending(day=dayKey()){return !this.signState(day).signed||this.tasks(day).some(t=>t.done&&!t.claimed)||this.chestState(day).ready;}
}
