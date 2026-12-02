import {it,expect,vi} from 'vitest';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';
import {RULES_VERSION} from '../shared/Challenge';
import type {Wx} from '../wechat-game/src/Platform';

type Private={chooseMode(m:'campaign'|'endless'):void;activate():Promise<void>;online:boolean;offlinePreference:boolean;settings():void};
const NET='qiulegeqiu:wechat-online:v1';
/** A phone whose WeChat login and server both work; answers every modal with `agree`. */
function phone(agree:boolean,f=wxFixture()){const modals:string[]=[];const toasts:string[]=[];
 f.wx.login=o=>o.success({code:'code-1'});f.wx.showModal=(o:Parameters<Wx['showModal']>[0])=>{modals.push(o.title);o.success?.({confirm:agree});};f.wx.showToast=(o:{title:string})=>{toasts.push(o.title);};
 f.wx.request=o=>{f.requests.push(o);if(o.url.endsWith('/wechat/login'))return o.success({statusCode:200,data:{token:'a'.repeat(43),csrfToken:'csrf',expiresAt:Date.now()+3600000}});
  if(o.url.includes('/me?'))return o.success({statusCode:200,data:{csrfToken:'csrf',player:null,best:null,board:'global',rankingRulesVersion:RULES_VERSION,rankingScope:'all-campaign-versions'}});
  if(o.url.includes('/cloud-save'))return o.success({statusCode:200,data:{save:null}});return o.success({statusCode:200,data:{ok:true}});};
 return {f,modals,toasts};}
const app=(f:ReturnType<typeof wxFixture>)=>{const a=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});a.frame(16);return a;};
const logins=(f:ReturnType<typeof wxFixture>)=>f.requests.filter(r=>r.url.endsWith('/wechat/login')).length;
/** Start a run and answer the in-game consent panel (2.29.6) if it appears. */
async function start(a:MiniGameApp,agree:boolean){const p=a as unknown as Private;const run=p.activate();await Promise.resolve();await Promise.resolve();
 const pick=a.panel.actions.find(x=>x.label===(agree?'同意并联网':'先单机玩'));const asked=a.panel.title==='联网与隐私';pick?.run();await run;return asked;}

it('新玩家：打开游戏不弹窗、不联网；第一次开局只问一次，同意后自动登录，之后不再问',async()=>{
 const {f,modals}=phone(true);const a=app(f),p=a as unknown as Private;
 try{expect(modals).toEqual([]);expect(f.requests).toHaveLength(0);
  p.chooseMode('endless');a.frame(32);expect(await start(a,true)).toBe(true);
  expect(modals).toEqual([]);expect(f.storage.get(NET)).toBe('on');expect(logins(f)).toBe(1);expect(p.online).toBe(true);
  a.game.reset();expect(await start(a,true)).toBe(false);expect(p.online).toBe(true);
  f.texts.length=0;(a as unknown as {modePicker():void}).modePicker();a.frame(48);expect(f.texts.some(t=>t.startsWith('已联网 · 进度云端备份'))).toBe(true);
 }finally{a.dispose();}
});
it('再次打开游戏：已同意的玩家在后台自动登录，不弹任何窗',async()=>{
 const {f,modals}=phone(true);f.storage.set(NET,'on');const a=app(f);
 try{await vi.waitFor(()=>expect(logins(f)).toBe(1));expect(modals).toEqual([]);}finally{a.dispose();}
});
it('拒绝：本局及以后按单机进行，不再追问；主页显示单机模式；设置里可随时开启',async()=>{
 const {f,modals,toasts}=phone(false);const a=app(f),p=a as unknown as Private;
 try{p.chooseMode('endless');a.frame(32);expect(await start(a,false)).toBe(true);
  expect(f.storage.get(NET)).toBe('off');expect(p.online).toBe(false);expect(logins(f)).toBe(0);expect(toasts.some(t=>t.includes('单机模式'))).toBe(true);
  a.game.reset();expect(await start(a,false)).toBe(false);expect(logins(f)).toBe(0);
  f.texts.length=0;(a as unknown as {modePicker():void}).modePicker();a.frame(48);expect(f.texts.some(t=>t.startsWith('单机模式 · 进度只存本机'))).toBe(true);
  // Settings switch: turning it on asks once more, then logs in.
  p.settings();const sw=a.panel.actions.find(x=>x.label==='联网与云存档')!;expect(sw.toggle).toBe(false);
  sw.run();await Promise.resolve();expect(a.panel.title).toBe('开启联网');a.panel.actions.find(x=>x.label==='同意并联网')!.run();
  await vi.waitFor(()=>expect(logins(f)).toBe(1));expect(f.storage.get(NET)).toBe('on');expect(a.panel.title).toBe('设置');void modals;
 }finally{a.dispose();}
});
it('老玩家（以前登录过）视为已同意，不弹窗；网络失败时本局单机、下一局自动重试',async()=>{
 const {f,modals,toasts}=phone(true);f.storage.set('qiulegeqiu:wechat-session:v1',{token:'b'.repeat(43),csrfToken:'csrf',expiresAt:Date.now()+3600000});
 const a=app(f),p=a as unknown as Private;
 try{expect(f.storage.get(NET)).toBe('on');p.chooseMode('endless');a.frame(32);await p.activate();expect(modals).toEqual([]);expect(p.online).toBe(true);
  f.wx.request=o=>{f.requests.push(o);o.fail();};a.game.reset();await p.activate();expect(p.online).toBe(false);expect(modals).toContain('本局按单机进行');expect(f.storage.get(NET)).toBe('on');void toasts;
  // Settings shows why and offers a retry.
  (a as unknown as {api:{credential?:unknown}}).api.credential=undefined;p.settings();expect(a.panel.lines[0]).toContain('联网：未登录（');expect(a.panel.actions.some(x=>x.label==='重新登录')).toBe(true);
 }finally{a.dispose();}
});
it('隐私授权回调一直不返回时：开关照样能点、能切换；开局不会被卡住（15 秒后放弃登录、按单机进行）',async()=>{
 vi.useFakeTimers();
 try{const {f,modals,toasts}=phone(true);f.storage.set(NET,'off');(f.wx as {requirePrivacyAuthorize?:unknown}).requirePrivacyAuthorize=()=>{/* never answers */};
  const a=app(f),p=a as unknown as Private;
  try{p.settings();a.panel.actions.find(x=>x.label==='联网与云存档')!.run();await vi.advanceTimersByTimeAsync(1);a.panel.actions.find(x=>x.label==='同意并联网')!.run();await vi.advanceTimersByTimeAsync(10);
   void modals;expect(f.storage.get(NET)).toBe('on');expect(a.panel.actions.find(x=>x.label==='联网与云存档')!.toggle).toBe(true);
   a.panel.actions.find(x=>x.label==='联网与云存档')!.run();expect(f.storage.get(NET)).toBe('off');// second tap still works at once
   a.panel.actions.find(x=>x.label==='联网与云存档')!.run();await vi.advanceTimersByTimeAsync(1);a.panel.actions.find(x=>x.label==='同意并联网')!.run();await vi.advanceTimersByTimeAsync(16000);expect(toasts).toContain('已开启联网，网络连接后会自动登录');
   // A game start while login hangs: gives up after 15 s and plays offline instead of freezing.
   a.panel.close();p.chooseMode('endless');a.frame(32);const run=p.activate();await vi.advanceTimersByTimeAsync(16000);await run;
   expect(p.online).toBe(false);expect((a as unknown as {busy:boolean}).busy).toBe(false);
  }finally{a.dispose();}
 }finally{vi.useRealTimers();}
});
it('微信原生弹窗失败（开发者工具里出现过）：联网确认改在游戏内面板，不会被误记成单机',async()=>{
 const f=wxFixture();f.wx.showModal=(o:Parameters<Wx['showModal']>[0])=>{o.fail?.();};const a=app(f),p=a as unknown as Private;
 try{p.chooseMode('endless');a.frame(32);const run=p.activate();await Promise.resolve();await Promise.resolve();
  expect(a.panel.title).toBe('联网与隐私');expect(a.panel.actions.map(x=>x.label)).toEqual(['同意并联网','先单机玩']);expect(f.storage.get(NET)).toBeUndefined();
  a.panel.actions[0].run();await run;expect(f.storage.get(NET)).toBe('on');
 }finally{a.dispose();}
});
