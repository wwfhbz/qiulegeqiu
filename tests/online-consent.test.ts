import {dayKey} from '../src/campaign/Shards';
import {it,expect,vi} from 'vitest';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';
import {RULES_VERSION,ENDLESS_RULES_VERSION,CHALLENGE_FEATURES,CHALLENGE_PROTOCOL_VERSION} from '../shared/Challenge';
import type {Wx} from '../wechat-game/src/Platform';

type Private={chooseMode(m:'campaign'|'endless'):void;activate():Promise<void>;online:boolean;offlinePreference:boolean;settings():void;submitState:string;sync:{submit():Promise<{verificationStatus:string}>}};
const NET='qiulegeqiu:wechat-online:v2';
type Privacy=(o:{success:()=>void;fail:(error?:unknown)=>void})=>void;
/** A phone whose WeChat login and server work. `privacy` is WeChat's own privacy popup (agree / refuse / never answers). */
function phone(privacy:'agree'|'refuse'|'hang'|'none'='agree',f=wxFixture()){const modals:string[]=[],toasts:string[]=[],asks={n:0},players:{nickname:string;regionCode:string}[]=[];let registered=false;
 if(privacy!=='none')(f.wx as {requirePrivacyAuthorize?:Privacy}).requirePrivacyAuthorize=o=>{asks.n++;if(privacy==='agree')o.success();else if(privacy==='refuse')o.fail({errMsg:'requirePrivacyAuthorize:fail user deny'});};
 f.wx.login=o=>o.success({code:'code-1'});f.wx.showModal=(o:Parameters<Wx['showModal']>[0])=>{modals.push(o.title);o.success?.({confirm:true});};f.wx.showToast=(o:{title:string})=>{toasts.push(o.title);};
 f.wx.request=o=>{f.requests.push(o);const ok=(data:unknown)=>o.success({statusCode:200,data});
  if(o.url.endsWith('/health'))return ok({ok:true,rulesVersion:RULES_VERSION,supportedRulesVersions:[RULES_VERSION,ENDLESS_RULES_VERSION],challengeProtocolVersion:CHALLENGE_PROTOCOL_VERSION,challengeFeatures:CHALLENGE_FEATURES});
  if(o.url.endsWith('/challenges'))return ok({id:'fixture-run',rulesVersion:(o.data as {rulesVersion:string}).rulesVersion,challengeProtocolVersion:CHALLENGE_PROTOCOL_VERSION,challengeFeatures:CHALLENGE_FEATURES});
  if(o.url.endsWith('/wechat/login'))return ok({token:'a'.repeat(43),csrfToken:'csrf',expiresAt:Date.now()+30*86400000});
  if(o.url.includes('/me?'))return ok({csrfToken:'csrf',player:registered?{id:'p1',nickname:'玩家1234'}:null,best:registered?{score:10,rank:7}:null,board:'global',rankingRulesVersion:RULES_VERSION,rankingScope:'all-campaign-versions'});
  if(o.url.includes('/players/availability'))return ok({available:true,message:'可用'});
  if(o.url.endsWith('/players')){players.push(o.data as {nickname:string;regionCode:string});registered=true;return ok({id:'p1'});}
  if(o.url.includes('/cloud-save'))return ok({save:null});return ok({ok:true});};
 return {f,modals,toasts,asks,players,register:()=>{registered=true;}};}
const app=(f:ReturnType<typeof wxFixture>)=>{const a=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});a.frame(16);return a;};
const logins=(f:ReturnType<typeof wxFixture>)=>f.requests.filter(r=>r.url.endsWith('/wechat/login')).length;

it('新玩家：打开游戏不弹窗不联网；第一次开局由微信官方隐私弹窗确认，同意后自动登录，之后不再问',async()=>{
 const {f,modals,asks}=phone('agree');const a=app(f),p=a as unknown as Private;
 try{expect(modals).toEqual([]);expect(f.requests).toHaveLength(0);expect(asks.n).toBe(0);
  p.chooseMode('endless');a.frame(32);await p.activate();
  expect(asks.n).toBeGreaterThan(0);expect(modals).toEqual([]);expect(a.panel.title).not.toBe('联网与隐私');expect(f.storage.get(NET)).toBe('on');expect(logins(f)).toBe(1);expect(p.online).toBe(true);
  const before=asks.n;a.game.reset();await p.activate();expect(asks.n).toBe(before);expect(p.online).toBe(true);
  f.texts.length=0;(a as unknown as {modePicker():void}).modePicker();a.frame(48);expect(f.texts.some(t=>t.startsWith('已联网 · 进度云端备份'))).toBe(true);
 }finally{a.dispose();}
});
it('再次打开游戏：已同意的玩家在后台自动登录，不弹任何窗',async()=>{
 const {f,modals}=phone('agree');f.storage.set(NET,'on');const a=app(f);
 try{await vi.waitFor(()=>expect(logins(f)).toBe(1));expect(modals).toEqual([]);}finally{a.dispose();}
});
it('在微信隐私弹窗里拒绝：本局及以后单机，不再追问；设置开关可随时重新开启',async()=>{
 const ph=phone('refuse');const {f,toasts,asks}=ph;const a=app(f),p=a as unknown as Private;
 try{p.chooseMode('endless');a.frame(32);await p.activate();
  expect(f.storage.get(NET)).toBe('off');expect(p.online).toBe(false);expect(logins(f)).toBe(0);expect(toasts.some(t=>t.includes('单机模式'))).toBe(true);
  const n=asks.n;a.game.reset();await p.activate();expect(asks.n).toBe(n);expect(logins(f)).toBe(0);
  f.texts.length=0;(a as unknown as {modePicker():void}).modePicker();a.frame(48);expect(f.texts.some(t=>t.startsWith('单机模式 · 进度只存本机'))).toBe(true);
  // 2.42: there is no switch any more. The refusal only lasts this session: the next launch asks WeChat again.
  p.settings();expect(a.panel.actions.some(x=>x.label==='联网与云存档')).toBe(false);
 }finally{a.dispose();}
 (f.wx as {requirePrivacyAuthorize?:Privacy}).requirePrivacyAuthorize=o=>o.success();const b=app(f),q=b as unknown as Private;
 try{expect((b as unknown as {offlinePreference:boolean}).offlinePreference).toBe(false);q.chooseMode('endless');b.frame(32);await q.activate();
  await vi.waitFor(()=>expect(logins(f)).toBe(1));expect(f.storage.get(NET)).toBe('on');expect(q.online).toBe(true);
 }finally{b.dispose();}
});
it('老玩家（以前登录过）视为已同意；网络失败时本局单机并说明原因，设置里可重新登录',async()=>{
 const {f,modals}=phone('agree');f.storage.set('qiulegeqiu:wechat-session:v1',{token:'b'.repeat(43),csrfToken:'csrf',expiresAt:Date.now()+3600000});
 const a=app(f),p=a as unknown as Private;
 try{expect(f.storage.get(NET)).toBe('on');p.chooseMode('endless');a.frame(32);await p.activate();expect(modals).toEqual([]);expect(p.online).toBe(true);
  f.wx.request=o=>{f.requests.push(o);o.fail();};a.game.reset();await p.activate();expect(p.online).toBe(false);expect(modals).toContain('本局按单机进行');expect(f.storage.get(NET)).toBe('on');
  (a as unknown as {api:{credential?:unknown}}).api.credential=undefined;p.settings();expect(a.panel.lines[0]).toContain('联网：未登录（');expect(a.panel.actions.some(x=>x.label==='重新登录')).toBe(true);
 }finally{a.dispose();}
});
it('隐私弹窗一直没有回应（开发者工具里出现过）：30 秒后本局单机、不记住选择，游戏不会卡住',async()=>{
 vi.useFakeTimers();
 try{const {f}=phone('hang');const a=app(f),p=a as unknown as Private;
  try{p.chooseMode('endless');a.frame(32);const run=p.activate();await vi.advanceTimersByTimeAsync(31000);await run;
   expect(p.online).toBe(false);expect(f.storage.get(NET)).toBeUndefined();expect((a as unknown as {busy:boolean}).busy).toBe(false);
  }finally{a.dispose();}
 }finally{vi.useRealTimers();}
});
it('联网局结束自动提交：没有榜单名字的玩家自动登记为「玩家+4位数字」（地区中国），不弹任何昵称表单',async()=>{
 const {f,modals,players,toasts}=phone('agree');const a=app(f),p=a as unknown as Private;const submit=vi.fn(async()=>({verificationStatus:'verified'}));p.sync.submit=submit;
 try{p.chooseMode('endless');a.frame(32);await p.activate();expect(p.online).toBe(true);
  const g=a.game;for(let k=0;k<6000&&g.state!=='gameOver';k++){if(g.state==='ready')g.start();for(const b of g.physics.balls)Object.assign(b,{x:400,y:1080,vx:0,vy:760,outsideArena:true});g.update(1/120);}
  if(g.awaitingRevive)g.endRun();a.frame(100);a.frame(116);
  await vi.waitFor(()=>expect(p.submitState).toBe('done'));
  expect(players).toHaveLength(1);expect(players[0].nickname).toMatch(/^玩家\d{4}$/);expect(players[0].regionCode).toBe('ISO:CN');expect(submit).toHaveBeenCalledTimes(1);
  expect(modals).toEqual([]);expect(toasts.some(t=>t.startsWith('成绩已上榜'))).toBe(true);expect(a.panel.resultView?.submitLabel).toBe('已上榜 · 查看排行榜');
 }finally{a.dispose();}
});
it('已有榜单名字的老玩家：自动提交时不会改名或重复登记',async()=>{
 const ph=phone('agree');ph.register();const {f,players}=ph;const a=app(f),p=a as unknown as Private;const submit=vi.fn(async()=>({verificationStatus:'verified'}));p.sync.submit=submit;
 try{p.chooseMode('endless');a.frame(32);await p.activate();const g=a.game;
  for(let k=0;k<6000&&g.state!=='gameOver';k++){if(g.state==='ready')g.start();for(const b of g.physics.balls)Object.assign(b,{x:400,y:1080,vx:0,vy:760,outsideArena:true});g.update(1/120);}
  if(g.awaitingRevive)g.endRun();a.frame(100);a.frame(116);await vi.waitFor(()=>expect(p.submitState).toBe('done'));expect(players).toHaveLength(0);expect(submit).toHaveBeenCalledTimes(1);
 }finally{a.dispose();}
});
it('2.30.1 联网默认打开：新玩家设置里开关是开的、主页显示「联网已开启」，启动时不联网不弹窗',()=>{
 const {f,modals,asks}=phone('agree');const a=app(f),p=a as unknown as Private;
 try{expect(f.requests).toHaveLength(0);expect(asks.n).toBe(0);expect(modals).toEqual([]);
  f.texts.length=0;a.frame(32);expect(f.texts.some(t=>t.startsWith('联网已开启 · 开局时自动登录'))).toBe(true);
  p.settings();expect(a.panel.lines[0]).toBe('联网：已开启（开局时自动登录）');expect(a.panel.actions.some(x=>x.label==='立即登录')).toBe(true);
  // 2.42: no network switch, no history or web-account binding in settings.
  for(const gone of ['联网与云存档','个人历史记录','绑定网页账号'])expect(a.panel.actions.some(x=>x.label===gone)).toBe(false);
 }finally{a.dispose();}
});
it('2.42 设置里关过联网（v2 的 off）的老玩家：开关已移除，恢复默认联网，不会被永久困在单机',()=>{
 const one=phone('agree');one.f.storage.set(NET,'off');const a=app(one.f);
 try{expect((a as unknown as {offlinePreference:boolean}).offlinePreference).toBe(false);expect(one.f.storage.get(NET)).toBe('');}finally{a.dispose();}
});
it('2.30.1 旧版本误记的单机（v1 的 off）作废，恢复默认联网；v1 的 on 保留',()=>{
 const one=phone('agree');one.f.storage.set('qiulegeqiu:wechat-online:v1','off');const a=app(one.f),p=a as unknown as Private;
 try{expect((a as unknown as {offlinePreference:boolean}).offlinePreference).toBe(false);p.settings();expect(a.panel.lines[0]).toContain('联网：已开启');}finally{a.dispose();}
 const two=phone('agree');two.f.storage.set('qiulegeqiu:wechat-online:v1','on');const b=app(two.f);
 try{expect(two.f.storage.get(NET)).toBe('on');}finally{b.dispose();}
});
const finishRun=(a:MiniGameApp)=>{const g=a.game;for(let k=0;k<6000&&g.state!=='gameOver';k++){if(g.state==='ready')g.start();for(const b of g.physics.balls)Object.assign(b,{x:400,y:1080,vx:0,vy:760,outsideArena:true});g.update(1/120);}if(g.awaitingRevive)g.endRun();a.frame(100);a.frame(116);};
type Players={nickname:string;regionCode:string;avatarUrl?:string}[];
it('2.31 已授权过微信资料：自动用微信昵称（去掉表情符号）和微信头像登记全球榜',async()=>{
 const {f,players}=phone('agree');f.storage.set('qiulegeqiu:local-profile:v1',{nickname:'球球玩家',avatar:'',wechat:{nickname:'小🐳明✨',avatar:'https://thirdwx.qlogo.cn/mmopen/abc/132'}});
 const a=app(f),p=a as unknown as Private;p.sync.submit=vi.fn(async()=>({verificationStatus:'verified'}));
 try{p.chooseMode('endless');a.frame(32);await p.activate();finishRun(a);await vi.waitFor(()=>expect(p.submitState).toBe('done'));
  expect((players as Players)[0]).toEqual({nickname:'小明',regionCode:'ISO:CN',avatarUrl:'https://thirdwx.qlogo.cn/mmopen/abc/132'});
 }finally{a.dispose();}
});
it('2.38 游戏结束后不弹昵称/资料面板：未授权直接用默认名字上榜；结算页「已上榜 · 查看排行榜」打开排行榜，改昵称在「我的资料」',async()=>{
 const {f,players}=phone('agree');let made=0;(f.wx as unknown as {createUserInfoButton:unknown}).createUserInfoButton=()=>{made++;return {onTap:()=>{},destroy:()=>{}};};
 f.storage.set('qiulegeqiu:wechat-board-ask:v1',dayKey());
 const a=app(f),p=a as unknown as Private&{myProfile():void;board():Promise<void>};p.sync.submit=vi.fn(async()=>({verificationStatus:'verified'}));
 try{p.chooseMode('endless');a.frame(32);await p.activate();finishRun(a);await vi.waitFor(()=>expect(p.submitState).toBe('done'));
  expect(made).toBe(0);expect(a.panel.resultView).toBeDefined();expect((players as Players)[0].nickname).toMatch(/^玩家\d{4}$/);
  const labels=a.panel.actions.map(x=>x.label);expect(labels).toContain('回到主界面');expect(labels).toContain('分享给好友');expect(labels).not.toContain('查看全球排行榜');expect(labels).not.toContain('分享成绩');
  expect(a.panel.resultView?.submitLabel).toBe('已上榜 · 查看排行榜');const board=vi.spyOn(p,'board').mockResolvedValue();a.panel.actions.find(x=>x.label==='提交本次成绩')!.run();expect(board).toHaveBeenCalled();
  p.myProfile();expect(a.panel.title).toBe('我的资料');expect(a.panel.actions.map(x=>x.label)).toEqual(['修改榜单昵称','返回']);
  p.myProfile();a.panel.close();p.chooseMode('endless');a.frame(32);await p.activate();finishRun(a);await vi.waitFor(()=>expect(a.panel.resultView).toBeDefined());
  a.panel.actions.find(x=>x.label==='回到主界面')!.run();a.frame(64);expect(a.panel.title).toBe('选择游戏模式');
 }finally{a.dispose();}
});
it('2.31 头像缓存：只加载 https 图片，同一地址只下载一次，加载完成后版本号变化（排行榜据此重画）',async()=>{
 const {AvatarCache}=await import('../wechat-game/src/social/AvatarCache');const made:{src:string;onload?:(()=>void)|null}[]=[];
 const cache=new AvatarCache(()=>{const im={src:'',onload:null as (()=>void)|null,onerror:null};made.push(im);return im;});
 expect(cache.get('http://x/a.png')).toBeUndefined();expect(cache.get(null)).toBeUndefined();expect(made).toHaveLength(0);
 expect(cache.get('https://thirdwx.qlogo.cn/a')).toBeUndefined();cache.get('https://thirdwx.qlogo.cn/a');expect(made).toHaveLength(1);
 const v=cache.version;made[0].onload!();expect(cache.version).toBe(v+1);expect(cache.get('https://thirdwx.qlogo.cn/a')).toBe(made[0]);
});
it('2.39 策略二：开局时没连上网，这局成绩存在本机；结算页显示「已保存 · 联网后自动上榜」；联网后自动补传并上榜',async()=>{
 const ph=phone('agree'),{f,toasts}=ph;let net=false;const base=f.wx.request,paths:string[]=[];
 f.wx.login=o=>{if(net)o.success({code:'code-2'});else o.fail?.({errMsg:'login:fail 网络暂不可用'});};
 f.wx.request=o=>{if(!net){o.fail?.({errMsg:'request:fail 网络暂不可用'});return;}const path=o.url.replace(/^.*\/api/,'');paths.push(path);
  if(path==='/offline-challenges')return o.success({statusCode:201,data:{id:'off-1'}});if(/\/challenges\/off-1\/events$/.test(path))return o.success({statusCode:200,data:{nextSequence:1}});
  if(/\/challenges\/off-1\/submit$/.test(path))return o.success({statusCode:200,data:{verificationStatus:'verified'}});return base(o);};
 f.storage.set(NET,'on');const a=app(f),p=a as unknown as Private&{flushOffline(manual?:boolean):Promise<void>;queuedRun:boolean};
 try{p.chooseMode('endless');a.frame(32);await p.activate();expect(p.online).toBe(false);
  const g=a.game,ph2=g.physics,field=ph2.endless!;if(g.state==='ready')g.start();for(let t=1;t<=600;t++){ph2.onStep?.(1/120);field.tick();if(t%6===0){const alive=Array.from(field.alive.keys()).filter(i=>field.alive[i]);if(alive.length)field.hit(alive[0]);}}
  finishRun(a);expect(g.score.total).toBeGreaterThan(0);expect(p.queuedRun).toBe(true);expect(a.panel.resultView?.submitLabel).toBe('已保存 · 联网后自动上榜');
  expect((f.storage.get('qiulegeqiu:offline-runs:v1') as unknown[]).length).toBe(1);
  net=true;await p.flushOffline(true);
  expect(paths).toContain('/offline-challenges');expect(paths.some(x=>x.endsWith('/submit'))).toBe(true);expect(toasts.some(t=>t.startsWith('离线成绩已补传 1 局'))).toBe(true);
  expect(f.storage.get('qiulegeqiu:offline-runs:v1')).toEqual([]);expect(a.panel.resultView?.submitLabel).toBe('已上榜 · 查看排行榜');
 }finally{a.dispose();}
});
it('2.39 玩家主动关闭联网（单机模式）时，不在本机保存待补传成绩，也不在后台联网',async()=>{
 const {f}=phone('agree');const a=app(f),p=a as unknown as Private&{queuedRun:boolean};(a as unknown as {setNetConsent(v:string):void}).setNetConsent('off');
 try{p.chooseMode('endless');a.frame(32);await p.activate();finishRun(a);expect(p.queuedRun).toBe(false);expect(f.storage.get('qiulegeqiu:offline-runs:v1')).toBeUndefined();expect(f.requests).toHaveLength(0);}finally{a.dispose();}
});
it('2.39.2 已授权微信头像昵称：登录后自动把微信头像同步到全球榜（之前没同步上的也补上）；默认名字换成微信昵称，自己改过的昵称不覆盖',async()=>{
 const wechat={nickname:'阿球',avatar:'https://thirdwx.qlogo.cn/mmopen/abc/132'};
 const one=phone('agree');one.register();one.f.storage.set(NET,'on');one.f.storage.set('qiulegeqiu:local-profile:v1',{nickname:'阿球',avatar:'',wechat});
 const a=app(one.f);
 try{await vi.waitFor(()=>expect(one.f.requests.some(r=>r.url.endsWith('/players/avatar'))).toBe(true));
  expect(one.f.requests.find(r=>r.url.endsWith('/players/avatar'))!.data).toEqual({avatarUrl:wechat.avatar});
  await vi.waitFor(()=>expect(one.f.requests.some(r=>r.url.endsWith('/players/nickname'))).toBe(true));
  expect(one.f.requests.find(r=>r.url.endsWith('/players/nickname'))!.data).toEqual({nickname:'阿球'});
  const nameCalls=()=>one.f.requests.filter(r=>r.url.endsWith('/players/nickname')).length,before=nameCalls();
  await (a as unknown as {ensureBoardProfile():Promise<void>}).ensureBoardProfile();expect(nameCalls()).toBe(before);// tried once per WeChat nickname
 }finally{a.dispose();}
 // A nickname the player chose stays; only the avatar follows WeChat.
 const two=phone('agree');two.register();two.f.storage.set(NET,'on');two.f.storage.set('qiulegeqiu:local-profile:v1',{nickname:'阿球',avatar:'',wechat});
 const meReply=two.f.wx.request;two.f.wx.request=o=>{if(o.url.includes('/me?')){two.f.requests.push(o);return o.success({statusCode:200,data:{csrfToken:'csrf',player:{id:'p1',nickname:'我的名字',avatar_url:null},best:null,board:'global',rankingRulesVersion:RULES_VERSION,rankingScope:'all-campaign-versions'}});}return meReply(o);};
 const b=app(two.f);
 try{await vi.waitFor(()=>expect(two.f.requests.some(r=>r.url.endsWith('/players/avatar'))).toBe(true));await new Promise(r=>setTimeout(r,20));
  expect(two.f.requests.some(r=>r.url.endsWith('/players/nickname'))).toBe(false);
 }finally{b.dispose();}
});
it('2.53 联网局提交时服务器一时拒绝（登记名字被限流 429）：结算页说明原因，留在结算页 15 秒后自动重试并上榜，不用手点',async()=>{
 const ph=phone('agree'),{f}=ph;const base=f.wx.request,paths:string[]=[];let limited=true;
 f.wx.request=o=>{const path=o.url.replace(/^.*\/api/,'');paths.push(path);
  if(path==='/players'&&limited)return o.success({statusCode:429,data:{message:'操作过于频繁，请稍后重试'}});
  if(path==='/offline-challenges')return o.success({statusCode:201,data:{id:'off-1'}});if(/\/challenges\/off-1\/events$/.test(path))return o.success({statusCode:200,data:{nextSequence:1}});
  if(/\/challenges\/off-1\/submit$/.test(path))return o.success({statusCode:200,data:{verificationStatus:'verified'}});return base(o);};
 f.storage.set(NET,'on');const a=app(f),p=a as unknown as Private&{queuedRun:boolean;submitError:string};
 try{p.chooseMode('endless');a.frame(32);await p.activate();expect(p.online).toBe(true);
  const g=a.game,ph2=g.physics,field=ph2.endless!;if(g.state==='ready')g.start();for(let t=1;t<=600;t++){ph2.onStep?.(1/120);field.tick();if(t%6===0){const alive=Array.from(field.alive.keys()).filter(i=>field.alive[i]);if(alive.length)field.hit(alive[0]);}}
  vi.useFakeTimers();finishRun(a);
  await vi.waitFor(()=>expect(p.submitState).toBe('failed'));expect(p.queuedRun).toBe(true);
  expect(a.panel.resultView?.submitLabel).toBe('已保存 · 联网后自动上榜');expect(a.panel.resultView?.note).toContain('原因：操作过于频繁');
  expect(paths).not.toContain('/offline-challenges');
  limited=false;await vi.advanceTimersByTimeAsync(15000);
  await vi.waitFor(()=>expect(a.panel.resultView?.submitLabel).toBe('已上榜 · 查看排行榜'));expect(paths).toContain('/offline-challenges');expect(f.storage.get('qiulegeqiu:offline-runs:v1')).toEqual([]);
 }finally{vi.useRealTimers();a.dispose();}
});
it('2.53.1 开局时微信隐私授权没完成：这局存在本机，结算页写明原因，截图就能看出卡在哪一步',async()=>{
 vi.useFakeTimers();
 try{const {f}=phone('hang');const a=app(f),p=a as unknown as Private&{queuedRun:boolean};
  try{p.chooseMode('endless');a.frame(32);const run=p.activate();await vi.advanceTimersByTimeAsync(31000);await run;expect(p.online).toBe(false);
   const g=a.game,ph2=g.physics,field=ph2.endless!;if(g.state==='ready')g.start();for(let t=1;t<=600;t++){ph2.onStep?.(1/120);field.tick();if(t%6===0){const alive=Array.from(field.alive.keys()).filter(i=>field.alive[i]);if(alive.length)field.hit(alive[0]);}}
   finishRun(a);expect(p.queuedRun).toBe(true);expect(a.panel.resultView?.submitLabel).toBe('已保存 · 联网后自动上榜');expect(a.panel.resultView?.note).toContain('原因：开局时没有完成微信隐私授权');
  }finally{a.dispose();}
 }finally{vi.useRealTimers();}
});
it('2.53.2 结算页手动点「已保存 · 联网后自动上榜」补传失败：用弹窗完整写出原因（toast 只有两行会截断）',async()=>{
 const ph=phone('agree'),{f,modals}=ph;let net=false;const base=f.wx.request;
 f.wx.login=o=>{if(net)o.success({code:'code-2'});else o.fail?.({errMsg:'login:fail 网络暂不可用'});};
 f.wx.request=o=>{if(!net){o.fail?.({errMsg:'request:fail 网络暂不可用'});return;}const path=o.url.replace(/^.*\/api/,'');
  if(path==='/offline-challenges')return o.success({statusCode:503,data:{message:'服务暂不可用，单机游戏不受影响'}});return base(o);};
 const shown:string[]=[];const modal=f.wx.showModal;f.wx.showModal=(o:Parameters<Wx['showModal']>[0])=>{shown.push(o.title+'|'+o.content);modal(o);};
 f.storage.set(NET,'on');const a=app(f),p=a as unknown as Private&{queuedRun:boolean};
 try{p.chooseMode('endless');a.frame(32);await p.activate();expect(p.online).toBe(false);
  const g=a.game,ph2=g.physics,field=ph2.endless!;if(g.state==='ready')g.start();for(let t=1;t<=600;t++){ph2.onStep?.(1/120);field.tick();if(t%6===0){const alive=Array.from(field.alive.keys()).filter(i=>field.alive[i]);if(alive.length)field.hit(alive[0]);}}
  finishRun(a);expect(p.queuedRun).toBe(true);net=true;shown.length=0;
  a.panel.actions.find(x=>x.label==='提交本次成绩')!.run();
  await vi.waitFor(()=>expect(shown.some(m=>m.startsWith('这局成绩暂时没传上|原因：服务暂不可用'))).toBe(true));void modals;
 }finally{a.dispose();}
});
it('2.53.4 手机上清理名字的代码报错（部分机型 Unicode 处理异常）：照样用默认名字登记并上榜，不再卡在「已保存」',async()=>{
 const {f,players}=phone('agree');f.storage.set('qiulegeqiu:local-profile:v1',{nickname:'球球玩家',avatar:'',wechat:{nickname:'小明',avatar:'https://thirdwx.qlogo.cn/x/132'}});
 const a=app(f),p=a as unknown as Private&{boardNameUnsafe(raw?:string):string|undefined};p.boardNameUnsafe=()=>{throw new RangeError('device regexp failure');};
 const submit=vi.fn(async()=>({verificationStatus:'verified'}));p.sync.submit=submit;
 try{p.chooseMode('endless');a.frame(32);await p.activate();expect(p.online).toBe(true);finishRun(a);
  await vi.waitFor(()=>expect(p.submitState).toBe('done'));expect(players).toHaveLength(1);expect(players[0].nickname).toBe('小明');expect(submit).toHaveBeenCalledTimes(1);
 }finally{a.dispose();}
});
