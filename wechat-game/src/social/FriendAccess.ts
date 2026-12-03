import type {Wx,AuthResult} from '../Platform';
import {socialPromise,socialErrorText} from './Diagnostics';
export const FRIEND_SCOPE='scope.WxFriendInteraction' as const;
const unsupported=(api:string)=>({errCode:'UNSUPPORTED_API',errMsg:api+':fail not supported'});
export function friendPermission(wx:Wx){return socialPromise<AuthResult>('getSetting',(success,fail)=>wx.getSetting?wx.getSetting({success,fail}):fail(unsupported('getSetting'))).then(r=>r.authSetting?.[FRIEND_SCOPE]);}
/** Called from explicit friend-board actions. Reading state never prompts; denials never auto-open settings. */
export class FriendAccess {
 message='正在检查朋友信息权限…';private pending?:Promise<boolean>;
 constructor(private wx:Wx){}
 ensure(request=true){if(this.pending)return this.pending;this.pending=this.check(request).finally(()=>{this.pending=undefined;});return this.pending;}
 private async privacy(){if(this.wx.requirePrivacyAuthorize)await socialPromise<void>('requirePrivacyAuthorize',(success,fail)=>this.wx.requirePrivacyAuthorize!({success,fail}),120000);}
 private async check(request:boolean){
 let step='读取授权状态';
 try{this.message='正在检查朋友信息权限…';const state=await friendPermission(this.wx);
  if(state===false){this.message='朋友信息未授权：可点右上角「···」→「设置」开启后回来点「刷新」；全球榜和游戏不受影响';return false;}
  if(state!==true&&!request){this.message='点击刷新可申请朋友信息授权';return false;}
  step='隐私同意';await this.privacy();
  step='朋友信息授权';if(state!==true)await socialPromise<void>('authorize',(success,fail)=>this.wx.authorize?this.wx.authorize({scope:FRIEND_SCOPE,success,fail}):fail(unsupported('authorize')),120000);
  this.message='';return true;
 }catch(e){this.message=socialErrorText(step,e);return false;}
 }
 /** Must enter this method directly in the settings button's tap handler, before any await. */
 async settings(){try{
  const r=await socialPromise<AuthResult>('openSetting',(success,fail)=>this.wx.openSetting?this.wx.openSetting({success,fail}):fail(unsupported('openSetting')),120000);
  const state=r.authSetting?.[FRIEND_SCOPE]??await friendPermission(this.wx);
  if(state!==true){this.message='仍未开启朋友信息权限：可点右上角「···」→「设置」开启后点「刷新」';return false;}
  await this.privacy();this.message='';return true;
 }catch(e){this.message=socialErrorText('openSetting',e);return false;}}
}
