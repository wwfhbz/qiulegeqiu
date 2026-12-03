import {it,expect,vi,afterEach} from 'vitest';
import {WechatApi} from '../wechat-game/src/Api';
import {explicitPrivacyDenial,redactNetworkMessage} from '../wechat-game/src/TransportDiagnostics';
import {wxFixture} from './helpers/WxFixture';
import {storageKey} from '../wechat-game/src/Platform';
import {RULES_VERSION,ENDLESS_RULES_VERSION,CHALLENGE_FEATURES,CHALLENGE_PROTOCOL_VERSION} from '../shared/Challenge';
import {MiniGameApp} from '../wechat-game/src/App';
const config={apiBase:'https://ball.gmgnclaw.com/api',development:false};
const session=(letter='a',ttl=30*86400000)=>({token:letter.repeat(43),csrfToken:'fixture-csrf',expiresAt:Date.now()+ttl});
const me={csrfToken:'fixture-csrf',player:null,best:null,board:'global',rankingScope:'all-campaign-versions',rankingRulesVersion:RULES_VERSION};
afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();});
it.each([
 ['DOMAIN','request:fail url not in domain list'],['DNS','request:fail ERR_NAME_NOT_RESOLVED'],
 ['TLS','request:fail SSL certificate verify failed'],['TIMEOUT','request:fail timeout'],
 ['OFFLINE','request:fail ERR_INTERNET_DISCONNECTED'],['TRANSPORT','request:fail unspecified native error']
])('保留真实失败%s，不能全部叫断网；不输出原始请求、Token、登录码',async(kind,errMsg)=>{
 const f=wxFixture(),warn=vi.spyOn(console,'warn').mockImplementation(()=>{});f.wx.request=o=>o.fail({errCode:7,errMsg:errMsg+' token=PRIVATE js_code=PRIVATE',headers:{authorization:'PRIVATE'}});
 const api=new WechatApi(f.wx,config);await expect(api.request('/leaderboard')).rejects.toMatchObject({kind,errCode:7});
 const logged=JSON.stringify(warn.mock.calls);expect(logged).toContain(kind);expect(logged).toContain('errMsg');expect(logged).not.toContain('PRIVATE');
});
it('HTTP503、401与反作弊422保留原状态/原因，不能误归类为设备断网',async()=>{
 const f=wxFixture();f.storage.set(storageKey,session());const api=new WechatApi(f.wx,config);
 for(const [status,message] of [[503,'微信登录配置不正确'],[422,'成绩与挑战记录不一致'],[401,'会话已过期']] as const){
  f.wx.request=o=>o.success({statusCode:status,data:{message,code:'SERVER_CODE'}});
  await expect(api.request('/players',{nickname:'本地测试'})).rejects.toMatchObject({status,code:'SERVER_CODE',message});
 }
});
it('普通请求15秒、验证60秒；wx.request不回调也会释放并abort，迟到回调不改变结果',async()=>{
 const f=wxFixture(),calls:Parameters<typeof f.wx.request>[0][]=[];f.storage.set(storageKey,session());
 f.wx.request=o=>{calls.push(o);o.success({statusCode:200,data:{ok:true}});};const api=new WechatApi(f.wx,config);
 await api.request('/leaderboard');await api.request('/challenges/fixture-id/submit',{idempotencyKey:'fixture'});expect(calls.map(c=>c.timeout)).toEqual([15000,60000]);expect(api.requestTimeoutMs('/challenges/id/submit')).toBeGreaterThan(60000);
 vi.useFakeTimers();const abort=vi.fn();let reply:Parameters<typeof f.wx.request>[0]|undefined;
 f.wx.request=o=>{reply=o;return {abort};};const pending=expect(api.request('/leaderboard')).rejects.toMatchObject({kind:'TIMEOUT'});
 await vi.advanceTimersByTimeAsync(16001);await pending;expect(abort).toHaveBeenCalledTimes(1);reply!.success({statusCode:200,data:{ok:true}});
});
it('wx.login没有回调也会超时；成功并发登录去重，仅交换code，身份落盘但不打日志',async()=>{
 const f=wxFixture();f.wx.login=()=>{};vi.useFakeTimers();const api=new WechatApi(f.wx,config),failed=expect(api.login()).rejects.toMatchObject({kind:'TIMEOUT'});
 await vi.advanceTimersByTimeAsync(16001);await failed;vi.useRealTimers();
 const login=vi.fn((o:Parameters<typeof f.wx.login>[0])=>o.success({code:'private-login-code'}));f.wx.login=login;
 f.wx.request=o=>{f.requests.push(o);o.success({statusCode:200,data:session()});};
 await Promise.all([api.login(),api.login()]);expect(login).toHaveBeenCalledTimes(1);expect(f.requests[0].data).toEqual({code:'private-login-code'});expect(f.storage.get(storageKey)).toMatchObject({token:'a'.repeat(43)});
});
it('近过期凭据在新挑战之前续登，随后身份读取和新挑战使用新会话；不改已有挑战',async()=>{
 const f=wxFixture();f.storage.set(storageKey,session('a',3600000));f.wx.login=o=>o.success({code:'fresh-code'});
 f.wx.request=o=>{f.requests.push(o);o.success({statusCode:200,data:o.url.endsWith('/wechat/login')?session('b'):o.url.includes('/me?')?me:{id:'new',rulesVersion:RULES_VERSION}});};
 const api=new WechatApi(f.wx,config);await api.request('/challenges',{rulesVersion:RULES_VERSION});
 expect(f.requests.map(r=>r.url.split('/api')[1])).toEqual(['/wechat/login','/me?board=global','/challenges']);
 expect(f.requests[2].header.authorization).toBe('Bearer '+'b'.repeat(43));
});
it('401只续登身份GET一次；写入不在新身份下自动重放；过期并发响应不会擦掉新token',async()=>{
 const f=wxFixture();f.storage.set(storageKey,session('a'));let delayed:Parameters<typeof f.wx.request>[0]|undefined;f.wx.login=o=>o.success({code:'new-code'});
 f.wx.request=o=>{f.requests.push(o);if(o.url.endsWith('/players')){delayed=o;return;}if(o.url.endsWith('/wechat/login'))return o.success({statusCode:200,data:session('b')});
  o.success({statusCode:o.header.authorization==='Bearer '+'a'.repeat(43)?401:200,data:o.header.authorization==='Bearer '+'a'.repeat(43)?{message:'expired'}:me});};
 const api=new WechatApi(f.wx,config),writing=expect(api.request('/players',{nickname:'本地测试'})).rejects.toMatchObject({status:401});
 await api.me();expect(api.authenticated).toBe(true);delayed!.success({statusCode:401,data:{message:'old request expired'}});await writing;
 expect(api.authenticated).toBe(true);expect((f.storage.get(storageKey) as {token:string}).token).toBe('b'.repeat(43));expect(f.requests.filter(r=>r.url.endsWith('/players'))).toHaveLength(1);
});
it('隐私网络/平台失败不能永久记为单机；只有明确的用户拒绝可记住',async()=>{
 expect(explicitPrivacyDenial({errMsg:'privacy service network fail'})).toBe(false);expect(explicitPrivacyDenial({errMsg:'requirePrivacyAuthorize:fail user deny'})).toBe(true);
 const f=wxFixture();f.wx.requirePrivacyAuthorize=o=>o.fail({errCode:9,errMsg:'privacy service network fail'});f.wx.showModal=o=>o.success?.({confirm:false});
 const app=new MiniGameApp(f.wx,config);
 try{await (app as unknown as {activate():Promise<void>}).activate();expect(f.storage.get('qiulegeqiu:wechat-online:v2')).toBeUndefined();expect(app.api.authenticated).toBe(false);expect(app.game.state).toBe('running');}
 finally{app.dispose();}
});
it('敏感消息脱敏；生产API拒绝账号密码、非法地址和复制来的中文句号',()=>{
 expect(redactNetworkMessage('code=PRIVATE token=PRIVATE Bearer PRIVATE')).not.toContain('PRIVATE');
 const f=wxFixture();expect(()=>new WechatApi(f.wx,{...config,apiBase:'https://user:PRIVATE@ball.gmgnclaw.com/api'})).toThrow();
 expect(()=>new WechatApi(f.wx,{...config,apiBase:'https://ball.gmgnclaw.com/api。'})).toThrow();
});

it('复核成绩明确显示待复核，不显示已上榜或误报断网，不再次发放奖励',async()=>{
 const f=wxFixture(),app=new MiniGameApp(f.wx,config),p=app as unknown as {online:boolean;autoSubmit():Promise<void>;submitState:string;sync:{submit():Promise<{verificationStatus:string}>}};
 try{p.online=true;app.game.state='gameOver';vi.spyOn(app.api,'me').mockResolvedValue({...me,player:{id:'stable',nickname:'本地测试',region_code:'ISO:CN',prefix:'中国',status:'active',display_name:'中国·本地测试'},rankingAvailable:true});
 const submit=vi.spyOn(p.sync,'submit').mockResolvedValue({verificationStatus:'quarantined'});await p.autoSubmit();expect(p.submitState).toBe('review');expect(submit).toHaveBeenCalledTimes(1);
 }finally{app.dispose();}
});

it('真实App在健康检查/挑战创建完成前不发射，避免服务端挑战时钟短于游戏时钟',async()=>{
 const f=wxFixture();f.storage.set('qiulegeqiu:wechat-online:v2','on');f.wx.login=o=>o.success({code:'fixture-code'});
 let health:Parameters<typeof f.wx.request>[0]|undefined,app:MiniGameApp;
 const metadata={ok:true,rulesVersion:RULES_VERSION,supportedRulesVersions:[RULES_VERSION,ENDLESS_RULES_VERSION],challengeProtocolVersion:CHALLENGE_PROTOCOL_VERSION,challengeFeatures:CHALLENGE_FEATURES};
 f.wx.request=o=>{if(o.url.endsWith('/health')){health=o;return;}
 if(o.url.endsWith('/challenges')){expect(app.game.state).toBe('ready');expect(app.game.journal.tick).toBe(0);o.success({statusCode:200,data:{...metadata,id:'prepared',rulesVersion:(o.data as {rulesVersion:string}).rulesVersion}});return;}
 o.success({statusCode:200,data:o.url.endsWith('/wechat/login')?session():o.url.includes('/me?')?me:{save:null}});};
 app=new MiniGameApp(f.wx,config);try{const starting=(app as unknown as {activate():Promise<void>}).activate();await vi.waitFor(()=>expect(health).toBeDefined());
 app.frame(1000);expect(app.game.state).toBe('ready');expect(app.game.journal.tick).toBe(0);health!.success({statusCode:200,data:metadata});await starting;expect(app.game.state).toBe('running');expect(app.game.journal.events.filter(e=>e.type==='launch')).toHaveLength(1);
 }finally{app.dispose();}
});
