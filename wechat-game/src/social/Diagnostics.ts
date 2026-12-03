import type {Wx} from '../Platform';
export interface WxFailure {errCode?:number|string;errno?:number|string;errMsg?:string}
export type FailureKind='permission'|'privacy'|'undeclared'|'network'|'unsupported'|'timeout'|'unknown';
export function diagnostic(error:unknown){
 const e=error as WxFailure|undefined;
 const raw=typeof e?.errMsg==='string'?e.errMsg:error instanceof Error?error.message:'微信接口未提供errMsg';
 const errMsg=raw.replace(/(openid|unionid|session_key|access_token|token|cookie|authorization|appsecret)\s*[:=]\s*[^\s,;]+/gi,'$1=[已隐藏]').replace(/https?:\/\/\S+/g,'[链接已隐藏]').slice(0,240);
 // WeChat's privacy-era APIs report the code in `errno` (e.g. 112, 104); older ones in `errCode`.
 const code=e?.errCode??e?.errno,errCode=typeof code==='number'||typeof code==='string'?code:'未提供';
 const kind:FailureKind=String(errCode)==='112'||/not declared in the privacy agreement/i.test(raw)?'undeclared':String(errCode)==='104'||/privacy permission is not authorized/i.test(raw)?'privacy':/privacy|隐私/i.test(raw)?'privacy':/auth.?deny|auth.?denied|permission.?denied|未授权|拒绝授权/i.test(raw)?'permission':/not.?support|not a function|unsupported/i.test(raw)?'unsupported':/timeout|超时/i.test(raw)?'timeout':/network|offline|网络|request:fail|connect|socket/i.test(raw)?'network':'unknown';
 return {kind,errCode,errMsg};
}
export function socialLog(api:string,error:unknown,mode?:string){
 const detail=diagnostic(error);
 // Never log the API response, friend records, account IDs, credentials or KV values.
 console.warn('[好友榜]',{api,...detail,...(mode?{mode}:{})});return detail;
}
export function socialErrorText(api:string,error:unknown){
 const d=diagnostic(error),reason=d.kind==='undeclared'?'好友榜暂未开放：小游戏《用户隐私保护指引》还没声明「微信朋友关系」，需在微信公众平台补充后生效':d.kind==='permission'?'朋友信息未授权：可点右上角「···」→「设置」开启后点「刷新」':d.kind==='privacy'?'还没同意本游戏的隐私保护指引，点「刷新」会再次弹出':d.kind==='network'?'网络请求失败，请稍后刷新':d.kind==='timeout'?'接口响应超时，请刷新重试':d.kind==='unsupported'?'当前微信环境不支持，请更新微信并用真机检查':'微信接口失败，请点「刷新」重试';
 // 2.42: an unrecognised failure shows WeChat's own message (already stripped of ids and links) so a screenshot says why.
 const detail=d.kind==='unknown'&&d.errMsg&&d.errMsg!=='微信接口未提供errMsg'?'，'+d.errMsg.replace(/^[A-Za-z]+:fail\s*/,'').slice(0,60):'';
 return reason+'（'+api+'，错误码：'+d.errCode+detail+'）';
}
/** Callback form: open-data read APIs do not support native Promisify. Handles throws/no callbacks as well. */
export function socialCall<T>(api:string,invoke:(success:(value:T)=>void,fail:(error?:unknown)=>void)=>void,success:(value:T)=>void,fail:(error:unknown)=>void,mode?:string,timeout=15000){
 let settled=false;const timer=setTimeout(()=>finish(false,{errCode:'CLIENT_TIMEOUT',errMsg:api+':fail timeout'}),timeout);
 function finish(ok:boolean,value:unknown){if(settled)return;settled=true;clearTimeout(timer);if(ok)success(value as T);else{socialLog(api,value,mode);fail(value);}}
 try{invoke(v=>finish(true,v),e=>finish(false,e));}catch(e){finish(false,e);}
}
export function socialPromise<T>(api:string,invoke:(success:(value:T)=>void,fail:(error?:unknown)=>void)=>void,timeout=15000){return new Promise<T>((resolve,reject)=>socialCall(api,invoke,resolve,reject,undefined,timeout));}
export function socialEnvironment(wx:Wx){try{const platform=wx.getDeviceInfo?.().platform;
 console.info('[好友榜环境]',{platform:platform||'unknown',sdk:wx.getAppBaseInfo?.().SDKVersion||'unknown',note:platform==='devtools'?'模拟器结果不能代替真机好友关系链验收':'需使用真实AppID验证朋友权限与云存储'});}catch{/* Diagnostics must never prevent playing. */}}
