import {apiPayload,assertIdentityPayload} from '../../shared/ApiErrors';
import {RULES_VERSION,assertGlobalBoard} from '../../shared/Challenge';
import type {ApiTransport} from '../../shared/ApiTransport';
import type {Me} from '../../src/online/ApiClient';
import {storageKey,type Wx,type Config} from './Platform';
import {WechatTransportError,logTransport,requestStage,requestTimeoutMs,WX_LOGIN_TIMEOUT_MS,WX_REQUEST_TIMEOUT_MS} from './TransportDiagnostics';
interface Credential {token:string;csrfToken:string;expiresAt:number}
export class WechatApi implements ApiTransport {
 private credential?:Credential;private pending?:Promise<void>;private host:string;
 constructor(private wx:Wx,private config:Config){
  if(!/^https:\/\/[^/]+\/api\/?$/.test(config.apiBase)&&!(config.development&&/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/api\/?$/.test(config.apiBase)))throw Error('排行榜地址必须使用合法HTTPS域名');
  const host=config.apiBase.match(/^https?:\/\/([^/]+)/)![1];if(!/^[A-Za-z0-9.-]+(?::[0-9]{1,5})?$/.test(host))throw Error('排行榜地址不能包含凭据或无效域名');this.host=host;
  try{const account=wx.getAccountInfoSync?.().miniProgram;console.info('[微信连接环境]',{host,development:config.development,appId:account?.appId||'unknown',envVersion:account?.envVersion||'unknown',sdk:wx.getAppBaseInfo?.().SDKVersion||'unknown',platform:wx.getDeviceInfo?.().platform||'unknown'});}catch{/* Environment diagnostics cannot prevent playing. */}
  try{const saved=wx.getStorageSync(storageKey) as Credential;if(saved&&/^[A-Za-z0-9_-]{43}$/.test(saved.token)&&typeof saved.csrfToken==='string'&&saved.expiresAt>Date.now())this.credential=saved;}catch{/* Storage unavailable: login can still work in memory. */}
 }
 get authenticated(){return !!this.credential&&this.credential.expiresAt>Date.now();}
 /** Outer challenge guard must cover login + identity preflight as well as the native request. Web keeps its existing guard. */
 requestTimeoutMs(path:string){return requestTimeoutMs(path)+3*WX_REQUEST_TIMEOUT_MS+5000;}
 async login(minValidityMs=0){if(this.authenticated&&this.credential!.expiresAt>Date.now()+minValidityMs)return;if(this.pending){await this.pending;if(minValidityMs>0&&(!this.credential||this.credential.expiresAt<=Date.now()+minValidityMs))throw Error('登录会话有效期不足，请稍后重试');return;}
  this.pending=(async()=>{
   const code=await new Promise<string>((resolve,reject)=>{
    let settled=false;const finish=(value?:string,error?:unknown)=>{if(settled)return;settled=true;clearTimeout(timer);if(value)resolve(value);else{const e=new WechatTransportError('wx.login',error,'LOGIN');logTransport(e,this.host);reject(e);}};
    const timer=setTimeout(()=>finish(undefined,{errCode:'CLIENT_TIMEOUT',errMsg:'wx.login:fail timeout'}),WX_LOGIN_TIMEOUT_MS+1000);
    try{this.wx.login({timeout:WX_LOGIN_TIMEOUT_MS,success:r=>r.code?finish(r.code):finish(undefined,{errCode:'EMPTY_LOGIN_CODE',errMsg:'wx.login returned no code'}),fail:e=>finish(undefined,e)});}catch(e){finish(undefined,e);}
   });
   const c=await this.send<Credential>('/wechat/login',{code},false);
   if(!/^[A-Za-z0-9_-]{43}$/.test(c.token)||typeof c.csrfToken!=='string'||!c.csrfToken||!Number.isFinite(c.expiresAt)||c.expiresAt<=Date.now()+minValidityMs)throw Error('登录服务响应无效或会话有效期不足');
   this.credential=c;try{this.wx.setStorageSync(storageKey,c);}catch{/* No fake persistence claim. */}
  })().finally(()=>{this.pending=undefined;});return this.pending;
 }
 async request<T>(path:string,body?:unknown):Promise<T>{
  // A challenge lasts at most six hours: renew near-expiry credentials BEFORE creating it.
  // Do not rebind or replay an existing challenge under a newly created session.
  if(body!==undefined&&path==='/challenges'){await this.login(6*3600000+5*60000);await this.me();}
  const publicGet=body===undefined&&/^\/(health|leaderboard|regions(?:\/[^?]+)?|players\/availability)(\?|$)/.test(path);
  if(!publicGet)await this.login();
  try{return await this.send<T>(path,body,!publicGet||this.authenticated);}catch(error){
   // Safe identity reads renew once. Writes must keep the original challenge/session and idempotency key.
   if(body===undefined&&/^\/me(?:\/best)?(?:\?|$)/.test(path)&&(error as {status?:number}).status===401){await this.login();return this.send<T>(path,undefined,true);}throw error;
  }
 }
 async me(){const data=await this.request<Me>('/me?board=global');assertIdentityPayload(data);try{assertGlobalBoard(data);return {...data,rankingAvailable:true};}catch{return {...data,historicalBest:data.historicalBest??(data.rulesVersion!==RULES_VERSION?data.best:null),best:null,rankingAvailable:false};}}
 private async send<T>(path:string,body:unknown,auth:boolean):Promise<T>{
  if(!path.startsWith('/')||path.startsWith('//')||path.includes('\\'))throw Error('无效API路径');
  return new Promise<T>((resolve,reject)=>{
   const header:Record<string,string>={'content-type':'application/json','x-qlgq-profile':'1'},credential=this.credential,stage=requestStage(path),timeout=requestTimeoutMs(path);
   if(auth&&credential){header.authorization='Bearer '+credential.token;if(body!==undefined)header['x-csrf-token']=credential.csrfToken;}
   let settled=false,task:{abort?():void}|undefined;const timer=setTimeout(()=>{
    finishError({errCode:'CLIENT_TIMEOUT',errMsg:'wx.request:fail timeout (no callback)'});try{task?.abort?.();}catch{/* Late abort is harmless; retries retain their original keys. */}
   },timeout+1000);
   const finishError=(error?:unknown)=>{if(settled)return;settled=true;clearTimeout(timer);const e=new WechatTransportError(stage,error);logTransport(e,this.host);reject(e);};
   try{const requestTask:unknown=this.wx.request({url:this.config.apiBase.replace(/\/$/,'')+path,method:body===undefined?'GET':'POST',header,data:body,timeout,
    success:r=>{if(settled)return;settled=true;clearTimeout(timer);
     // A late 401 from an older parallel request must not erase freshly renewed credentials.
     if(r.statusCode===401&&this.credential===credential){this.credential=undefined;try{this.wx.removeStorageSync(storageKey);}catch{}}
     try{resolve(apiPayload<T>(r.statusCode,r.data));}catch(error){const e=error as {status?:number;code?:string};console.warn('[微信连接诊断]',{stage,host:this.host,status:e.status,code:e.code,kind:r.statusCode===401?'AUTH':r.statusCode>=500?'SERVER':r.statusCode===422?'VERIFICATION':'HTTP'});reject(error);}
    },fail:finishError});if(requestTask&&typeof requestTask==='object')task=requestTask as {abort?():void};}catch(e){finishError(e);}
  });
 }
}
