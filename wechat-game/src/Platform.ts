export interface Touch {identifier:number;clientX?:number;clientY?:number;x?:number;y?:number;pageX?:number;pageY?:number}
export interface TouchEvent {touches:Touch[];changedTouches:Touch[]}
export interface Canvas {
 width:number;height:number;getContext(kind:'2d'):CanvasRenderingContext2D;
 toTempFilePath?(options:{success:(r:{tempFilePath:string})=>void;fail?:()=>void}):void;
}
export interface AuthResult {authSetting?:{'scope.WxFriendInteraction'?:boolean}}
export interface Wx {
 authorize?(options:{scope:'scope.WxFriendInteraction';success:()=>void;fail:(error?:unknown)=>void}):void;
 getSetting?(options:{success:(result:AuthResult)=>void;fail:(error?:unknown)=>void}):void;
 getAppBaseInfo?():{SDKVersion?:string};
 getAccountInfoSync?():{miniProgram:{appId:string;envVersion?:string}};
 openSetting?(options:{success:(result:AuthResult)=>void;fail:(error?:unknown)=>void}):void;
 getOpenDataContext?():OpenContext;
 canIUse?(name:string):boolean;
 createUserInfoButton?(options:{type:'text';text:string;withCredentials:false;style:{left:number;top:number;width:number;height:number;lineHeight:number;backgroundColor:string;color:string;textAlign:'center';fontSize:number;borderRadius:number}}):NativeUserButton;
 createCanvas():Canvas;
 createImage?():{src:string;width?:number;height?:number;onload?:(()=>void)|null;onerror?:(()=>void)|null};
 getDeviceInfo?():{benchmarkLevel?:number;platform?:string};
 getWindowInfo():{windowWidth:number;windowHeight:number;pixelRatio:number;safeArea?:{top:number;bottom:number;left:number;right:number}};
 getMenuButtonBoundingClientRect?():{bottom:number;left:number;top?:number};
 onTouchStart(fn:(e:TouchEvent)=>void):void;onTouchMove(fn:(e:TouchEvent)=>void):void;onTouchEnd(fn:(e:TouchEvent)=>void):void;onTouchCancel(fn:(e:TouchEvent)=>void):void;
 onHide(fn:()=>void):void;onShow(fn:()=>void):void;onWindowResize?(fn:()=>void):void;
 login(options:{timeout?:number;success:(r:{code:string})=>void;fail:(error?:unknown)=>void}):void;
 request(options:{url:string;method:'GET'|'POST';header:Record<string,string>;data?:unknown;timeout:number;success:(r:{statusCode:number;data:unknown})=>void;fail:(error?:unknown)=>void}):{abort?():void}|void;
 getStorageSync(key:string):unknown;setStorageSync(key:string,value:unknown):void;removeStorageSync(key:string):void;
 /** Base library 1.9.90+: WeChat downloads a new version in the background on a cold start. */
 getUpdateManager?():{onCheckForUpdate?(cb:(r:{hasUpdate:boolean})=>void):void;onUpdateReady(cb:()=>void):void;onUpdateFailed?(cb:()=>void):void;applyUpdate():void};
 restartMiniProgram?(options?:{path?:string}):void;exitMiniProgram?(options?:{}):void;
 showModal(options:{title:string;content:string;showCancel?:boolean;confirmText?:string;cancelText?:string;editable?:boolean;placeholderText?:string;success?:(r:{confirm:boolean;content?:string})=>void;fail?:()=>void}):void;
 showActionSheet(options:{itemList:string[];success:(r:{tapIndex:number})=>void;fail?:()=>void}):void;
 showToast(options:{title:string;icon:'none'}):void;
 showShareMenu(options:{menus:string[]}):void;
 onShareAppMessage(fn:()=>{title:string;imageUrl?:string;query?:string}):void;
 shareAppMessage(options:{title:string;imageUrl?:string;query?:string}):void;
 createWebAudioContext?():AudioContext;
 vibrateShort?(options:{type?:'heavy'|'medium'|'light';fail?:()=>void}):void;
 requirePrivacyAuthorize?(options:{success:()=>void;fail:(error?:unknown)=>void}):void;
 /** 2.47 custom privacy popup. */
 onNeedPrivacyAuthorization?(fn:(resolve:(r:{event:'exposureAuthorization'|'agree'|'disagree';buttonId?:string})=>void,info?:{referrer?:string})=>void):void;
 openPrivacyContract?(options:{success?:()=>void;fail?:(error?:unknown)=>void}):void;
 getPrivacySetting?(options:{success:(r:{needAuthorization:boolean;privacyContractName?:string})=>void;fail?:(error?:unknown)=>void}):void;
 /** We分析 custom events (anonymous operation stats; each event id must be declared in the mini-game admin). */
 reportEvent?(eventId:string,data:Record<string,string|number>):void;
 createRewardedVideoAd?(options:{adUnitId:string}):RewardedVideoAd;
 createInterstitialAd?(options:{adUnitId:string}):InterstitialAd;
 createBannerAd?(options:{adUnitId:string;adIntervals?:number;style:{left:number;top:number;width:number}}):BannerAd;
 getLaunchOptionsSync?():{query?:Record<string,string>;scene?:number};
 /** 2.46: 分享到朋友圈 card (title / imageUrl / query string). */
 onShareTimeline?(fn:()=>{title:string;imageUrl?:string;query?:string}):void;
 /** 2.46: 游戏圈 entry (native button over the canvas). */
 createGameClubButton?(options:{type:'image';icon:'green'|'white'|'dark'|'light';style:{left:number;top:number;width:number;height:number}}):{show?():void;hide?():void;destroy():void};
}
export interface RewardedVideoAd {load():Promise<unknown>;show():Promise<unknown>;onClose(fn:(r?:{isEnded?:boolean})=>void):void;onError(fn:(e:{errCode?:number;errMsg?:string})=>void):void;onLoad?(fn:()=>void):void}
export interface InterstitialAd {load?():Promise<unknown>;show():Promise<unknown>;onClose?(fn:()=>void):void;onError?(fn:(e:{errCode?:number})=>void):void}
export interface BannerAd {show():Promise<unknown>;hide():void;destroy():void;style:{left:number;top:number;width:number;realWidth?:number;realHeight?:number};onResize(fn:(r:{width:number;height:number})=>void):void;onError(fn:(e:{errCode?:number})=>void):void}
export interface AdUnits {rewarded:string;interstitial:string;banner:string}
export interface Config {apiBase:string;development:boolean;ads?:AdUnits}
export const storageKey='qiulegeqiu:wechat-session:v1';

export interface OpenContext {canvas:Canvas;postMessage(message:Record<string,unknown>):void}
export interface NativeUserButton {onTap(fn:(r:{userInfo?:{nickName?:string;avatarUrl?:string};errMsg?:string})=>void):void;destroy():void;hide?():void}
