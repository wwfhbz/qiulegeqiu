import type {Wx} from './Platform';
export type PrivacyEvent='exposureAuthorization'|'agree'|'disagree';
export type PrivacyResolve=(r:{event:PrivacyEvent;buttonId?:string})=>void;
/**
 * 2.47 custom privacy popup. When an API that needs the privacy guide is called before the player agreed, WeChat hands
 * us `resolve` through wx.onNeedPrivacyAuthorization instead of showing its own dialog. We draw the popup, report
 * 'exposureAuthorization' once it is on screen, open the guide with wx.openPrivacyContract, and report 'agree' or
 * 'disagree' from the player's tap. Refusing never blocks offline play. Without the API, WeChat's own popup is used.
 */
export class PrivacyPrompt {
 readonly enabled:boolean;visible=false;contract='《用户隐私保护指引》';
 private pending:PrivacyResolve[]=[];private exposed=false;
 constructor(private wx:Wx){this.enabled=!!wx.onNeedPrivacyAuthorization;
  if(!this.enabled)return;
  try{wx.onNeedPrivacyAuthorization!(resolve=>{this.pending.push(resolve);if(this.exposed&&this.visible)this.report([resolve],'exposureAuthorization');
   if(!this.visible){this.visible=true;this.exposed=false;this.loadName();}});}catch{/* WeChat's own popup stays */}}
 /** The popup has been drawn: tell WeChat once (exposure is counted per popup). */
 shown(){if(!this.visible||this.exposed)return;this.exposed=true;this.report(this.pending,'exposureAuthorization');}
 agree(){this.finish('agree');}
 disagree(){this.finish('disagree');}
 openContract(){try{this.wx.openPrivacyContract?.({fail:()=>{/* nothing to show */}});}catch{/* optional */}}
 private finish(event:'agree'|'disagree'){const list=this.pending;this.pending=[];this.visible=false;this.exposed=false;this.report(list,event);}
 private report(list:PrivacyResolve[],event:PrivacyEvent){for(const r of list){try{r(event==='agree'?{event,buttonId:'agree-btn'}:{event});}catch{/* a stale resolve must not break the game */}}}
 private loadName(){try{this.wx.getPrivacySetting?.({success:r=>{if(typeof r.privacyContractName==='string'&&r.privacyContractName)this.contract=r.privacyContractName;}});}catch{/* keep the default name */}}
}
