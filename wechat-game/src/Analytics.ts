import type {Wx} from './Platform';
/**
 * Anonymous operation events for the skin collection (2.22), reported through WeChat's own We分析
 * (`wx.reportEvent`). Never sent to our server; no openid, nickname, device id or free text — only the event,
 * a skin id / rarity / source and small counts. If the base library lacks reportEvent, nothing is sent.
 * Every event id below must be declared (same name) under 小程序后台 → 统计 → 自定义分析 → 事件.
 */
export const ANALYTICS_EVENTS=['shop_open','skin_preview','redeem_success','ad_click','ad_complete','reward_grant','signin_claim','task_claim','item_use','item_video','run_end','level_fail','first_run','item_buy'] as const;
export type AnalyticsEvent=typeof ANALYTICS_EVENTS[number];
/** Only these keys may be attached; anything else is dropped before it leaves the device. */
const ALLOWED=new Set(['skin','kind','rarity','source','reward','amount','price','tab','item','task','day','times','mode','reached','seconds','revives','score','level']);
export class Analytics {
 /** Local tallies (in memory) for tests and debugging; never persisted or uploaded. */
 readonly counts:Partial<Record<AnalyticsEvent,number>>={};
 constructor(private wx:Pick<Wx,'reportEvent'>){}
 track(event:AnalyticsEvent,data:Record<string,string|number>={}){
  this.counts[event]=(this.counts[event]??0)+1;
  const clean:Record<string,string|number>={};for(const [key,value] of Object.entries(data))if(ALLOWED.has(key)&&(typeof value==='number'||(typeof value==='string'&&value.length<=32)))clean[key]=value;
  try{this.wx.reportEvent?.(event,clean);}catch{/* Stats are optional; the game never depends on them. */}
 }
}
