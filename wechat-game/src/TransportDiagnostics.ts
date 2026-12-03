/** Keep transport/configuration errors distinct from HTTP and anti-cheat errors. Never log request/response objects. */
export type NetworkKind='DOMAIN'|'DNS'|'TLS'|'TIMEOUT'|'OFFLINE'|'LOGIN'|'PRIVACY'|'TRANSPORT';
export const WX_REQUEST_TIMEOUT_MS=15000,WX_VERIFY_TIMEOUT_MS=60000,WX_LOGIN_TIMEOUT_MS=15000,WX_LOGIN_BUDGET_MS=35000;
export function redactNetworkMessage(value:string){return value
 .replace(/Bearer\s+[^\s"',;]+/gi,'Bearer [已隐藏]')
 .replace(/["']?(openid|unionid|session_key|access_token|csrfToken|token|cookie|authorization|appsecret|js_code|code)["']?\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi,'$1=[已隐藏]')
 .replace(/https?:\/\/\S+/gi,'[请求地址已隐藏]').slice(0,300);}
export class WechatTransportError extends Error {
 readonly code:string;readonly errCode:number|string;readonly errMsg:string;readonly kind:NetworkKind;
 constructor(readonly stage:string,error:unknown,forced?:NetworkKind){
  const e=error as {errCode?:number|string;errMsg?:string}|undefined,raw=typeof e?.errMsg==='string'?e.errMsg:error instanceof Error?error.message:'微信未返回错误信息';
  const kind:NetworkKind=/not in.*domain|domain.*(?:list|config)|url.*domain|合法域名/i.test(raw)?'DOMAIN':/name_not_resolved|resolve.*host|dns|无法解析/i.test(raw)?'DNS':/ssl|tls|certificate|cert_|证书/i.test(raw)?'TLS':/timeout|timed out|超时/i.test(raw)?'TIMEOUT':/internet.disconnected|network is down|not connected|offline|无网络|断网/i.test(raw)?'OFFLINE':forced||'TRANSPORT';
  const hint:Record<NetworkKind,string>={DOMAIN:'request合法域名校验失败，请核对微信后台配置',DNS:'域名解析失败，请检查DNS或切换网络',TLS:'HTTPS证书校验失败，请核对证书链及设备时间',TIMEOUT:'请求超时，符合条件的挑战记录已保留，可重试',OFFLINE:'设备当前未连接网络，可恢复网络后重试',LOGIN:'微信登录失败，可在设置中重新登录',PRIVACY:'微信隐私授权未完成，本局可继续单机',TRANSPORT:'请求未成功，原因待确认，请查看连接诊断'};
  const errCode=typeof e?.errCode==='number'||typeof e?.errCode==='string'?e.errCode:'未提供';
  super(hint[kind]+'（'+stage+'，错误码：'+errCode+'）');this.kind=kind;this.code='WX_'+kind;this.errCode=errCode;this.errMsg=redactNetworkMessage(raw);
 }
}
export function requestTimeoutMs(path:string){return /\/challenges\/[^/?]+\/submit$/.test(path)?WX_VERIFY_TIMEOUT_MS:WX_REQUEST_TIMEOUT_MS;}
export function requestStage(path:string){return path.split('?')[0].replace(/\/challenges\/[^/]+/,'/challenges/:id').replace(/\/regions\/[^/]+/,'/regions/:code');}
export function logTransport(error:WechatTransportError,host:string){console.warn('[微信连接诊断]',{stage:error.stage,kind:error.kind,errCode:error.errCode,errMsg:error.errMsg,host});}
export function explicitPrivacyDenial(error:unknown){return /user[ _-]*(?:deny|denied|reject|cancel)|disagree|用户拒绝|用户取消/i.test((error as {errMsg?:string})?.errMsg||'');}
