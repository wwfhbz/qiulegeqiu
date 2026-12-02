import {it,expect,vi} from 'vitest';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';
import {RULES_VERSION} from '../shared/Challenge';
import type {Wx} from '../wechat-game/src/Platform';

type Private={chooseMode(m:'campaign'|'endless'):void;activate():Promise<void>;online:boolean;offlinePreference:boolean;settings():void;submitState:string;sync:{submit():Promise<{verificationStatus:string}>}};
const NET='qiulegeqiu:wechat-online:v2';
type Privacy=(o:{success:()=>void;fail:()=>void})=>void;
/** A phone whose WeChat login and server work. `privacy` is WeChat's own privacy popup (agree / refuse / never answers). */
function phone(privacy:'agree'|'refuse'|'hang'|'none'='agree',f=wxFixture()){const modals:string[]=[],toasts:string[]=[],asks={n:0},players:{nickname:string;regionCode:string}[]=[];let registered=false;
 if(privacy!=='none')(f.wx as {requirePrivacyAuthorize?:Privacy}).requirePrivacyAuthorize=o=>{asks.n++;if(privacy==='agree')o.success();else if(privacy==='refuse')o.fail();};
 f.wx.login=o=>o.success({code:'code-1'});f.wx.showModal=(o:Parameters<Wx['showModal']>[0])=>{modals.push(o.title);o.success?.({confirm:true});};f.wx.showToast=(o:{title:string})=>{toasts.push(o.title);};
 f.wx.request=o=>{f.requests.push(o);const ok=(data:unknown)=>o.success({statusCode:200,data});
  if(o.url.endsWith('/wechat/login'))return ok({token:'a'.repeat(43),csrfToken:'csrf',expiresAt:Date.now()+3600000});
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
  // Turning the switch on asks WeChat again; this time the player agrees.
  (f.wx as {requirePrivacyAuthorize?:Privacy}).requirePrivacyAuthorize=o=>o.success();
  p.settings();const sw=a.panel.actions.find(x=>x.label==='联网与云存档')!;expect(sw.toggle).toBe(false);sw.run();
  await vi.waitFor(()=>expect(logins(f)).toBe(1));expect(f.storage.get(NET)).toBe('on');expect(a.panel.title).toBe('设置');
 }finally{a.dispose();}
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
  expect(modals).toEqual([]);expect(toasts.some(t=>t.startsWith('成绩已上榜'))).toBe(true);expect(a.panel.resultView?.submitLabel).toBe('已上榜 · 点此改昵称');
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
  p.settings();expect(a.panel.actions.find(x=>x.label==='联网与云存档')!.toggle).toBe(true);expect(a.panel.lines[0]).toBe('联网：已开启（开局时自动登录）');expect(a.panel.actions.some(x=>x.label==='立即登录')).toBe(true);
  // Turning it off is remembered.
  a.panel.actions.find(x=>x.label==='联网与云存档')!.run();expect(f.storage.get(NET)).toBe('off');expect(a.panel.actions.find(x=>x.label==='联网与云存档')!.toggle).toBe(false);
 }finally{a.dispose();}
});
it('2.30.1 旧版本误记的单机（v1 的 off）作废，恢复默认联网；v1 的 on 保留',()=>{
 const one=phone('agree');one.f.storage.set('qiulegeqiu:wechat-online:v1','off');const a=app(one.f),p=a as unknown as Private;
 try{expect((a as unknown as {offlinePreference:boolean}).offlinePreference).toBe(false);p.settings();expect(a.panel.actions.find(x=>x.label==='联网与云存档')!.toggle).toBe(true);}finally{a.dispose();}
 const two=phone('agree');two.f.storage.set('qiulegeqiu:wechat-online:v1','on');const b=app(two.f);
 try{expect(two.f.storage.get(NET)).toBe('on');}finally{b.dispose();}
});
