import {createHash,randomBytes,randomUUID} from 'node:crypto';
import type {Db} from './db.js';
import {transaction} from './db.js';
import {ApiError} from './moderation.js';
export const tokenHash=(s:string)=>createHash('sha256').update(s).digest('hex');
export interface WechatProvider {appId:string;exchange(code:string):Promise<{openid:string}>}
/** jscode2session error codes worth naming for whoever configures the server. */
const WECHAT_ERRORS:Readonly<Record<number,string>>={
 40001:'微信登录配置错误：AppSecret 不正确，请在服务器上核对或重置 WECHAT_APP_SECRET',40125:'微信登录配置错误：AppSecret 不正确，请在服务器上核对或重置 WECHAT_APP_SECRET',
 40013:'微信登录配置错误：AppID 不正确，请核对服务器上的 WECHAT_APP_ID',40029:'登录码无效：请确认开发者工具 / 小游戏使用的 AppID 与服务器 WECHAT_APP_ID 相同',
 40163:'登录码已使用，请重试',45011:'登录过于频繁，请稍后重试',40226:'该微信账号被限制登录',[-1]:'微信系统繁忙，请稍后重试',
};
/** Real official exchange only. Missing credentials disables login, never fabricates success. */
export function productionWechat():WechatProvider|undefined{
 // Tolerate the usual copy-paste noise in the env file: surrounding spaces, quotes and a Windows line ending.
 const clean=(v:string|undefined)=>(v??'').replace(/\r/g,'').trim().replace(/^(['"])(.*)\1$/,'$2').trim();
 const appId=clean(process.env.WECHAT_APP_ID),secret=clean(process.env.WECHAT_APP_SECRET);
 if(!appId||!secret)return undefined;
 return {appId,async exchange(code){
  // Say which value is wrong (never echo the secret itself).
  if(!/^wx[0-9a-f]{16}$/i.test(appId))throw new ApiError(503,`微信登录配置无效：WECHAT_APP_ID 应为 wx 加 16 位（当前长度 ${appId.length}）`);
  if(!/^[0-9a-f]{32}$/i.test(secret))throw new ApiError(503,`微信登录配置无效：WECHAT_APP_SECRET 应为 32 位字母数字（当前长度 ${secret.length}）`);
  const url=new URL('https://api.weixin.qq.com/sns/jscode2session');
  url.search=new URLSearchParams({appid:appId,secret,js_code:code,grant_type:'authorization_code'}).toString();
  let data:{errcode?:number;openid?:string};
  try{const response=await fetch(url,{signal:AbortSignal.timeout(5000),redirect:'error'});data=await response.json() as typeof data;if(!response.ok&&!data?.errcode)throw new Error('http');}
  catch{throw new ApiError(503,'服务器连接不上微信登录接口（api.weixin.qq.com），请检查服务器网络后重试；单机游戏不受影响');}
  // WeChat's own error code says what is wrong (never contains the secret); session_key is discarded and never returned.
  if(data.errcode){const hint=WECHAT_ERRORS[data.errcode]??'微信登录暂不可用，请重试';throw new ApiError(503,`${hint}（微信错误码 ${data.errcode}）`);}
  if(typeof data.openid!=='string'||!data.openid||data.openid.length>128)throw new ApiError(503,'微信登录暂不可用，请重试；单机游戏不受影响');
  return {openid:data.openid};
 }};
}
export function identityForSession(db:Db,sessionId:string){return db.prepare('SELECT i.* FROM wechat_identities i JOIN wechat_sessions w ON w.identity_id=i.id WHERE w.session_id=?').get(sessionId);}
export async function wechatLogin(db:Db,provider:WechatProvider|undefined,code:string,now:number){
 if(!provider)throw new ApiError(503,'微信登录尚未配置，可继续单机游玩');
 const digest=tokenHash(provider.appId+'\0'+code);
 transaction(db,()=>{db.prepare('DELETE FROM wechat_login_codes WHERE expires_at<?').run(now);try{db.prepare('INSERT INTO wechat_login_codes VALUES(?,?)').run(digest,now+600000);}catch{throw new ApiError(409,'登录凭证已使用，请重新登录');}});
 let openid:string;try{({openid}=await provider.exchange(code));}catch(error){if(error instanceof ApiError)throw error;throw new ApiError(503,'微信登录暂不可用，请重新获取凭证');}
 if(typeof openid!=='string'||!openid||openid.length>128)throw new ApiError(503,'微信登录结果无效');
 return transaction(db,()=>{
  const identityHash=tokenHash(provider.appId+'\0'+openid);
  db.prepare('INSERT OR IGNORE INTO wechat_identities VALUES(?,?,?,?,?)').run(randomUUID(),provider.appId,identityHash,null,now);
  const identity=db.prepare('SELECT * FROM wechat_identities WHERE app_id=? AND openid_hash=?').get(provider.appId,identityHash)!;
  const id=randomUUID(),token=randomBytes(32).toString('base64url'),csrfToken=randomBytes(24).toString('base64url'),expiresAt=now+30*86400000;
  db.prepare('INSERT INTO sessions VALUES(?,?,?,?,?,?)').run(id,identity.player_id,tokenHash(token),csrfToken,now,expiresAt);
  db.prepare('INSERT INTO wechat_sessions VALUES(?,?)').run(id,identity.id);
  return {token,csrfToken,expiresAt};
 });
}
export function attachWechatPlayer(db:Db,sessionId:string,playerId:string){
 const identity=identityForSession(db,sessionId);if(!identity)return;
 if(identity.player_id&&identity.player_id!==playerId)throw new ApiError(409,'微信身份已经绑定其他玩家，不能合并或冒领');
 db.prepare('UPDATE wechat_identities SET player_id=? WHERE id=?').run(playerId,identity.id);
 db.prepare('UPDATE sessions SET player_id=? WHERE id IN(SELECT session_id FROM wechat_sessions WHERE identity_id=?)').run(playerId,identity.id);
}
