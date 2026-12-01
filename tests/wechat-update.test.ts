import {it,expect,vi} from 'vitest';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';

type Modal={title:string;content:string;showCancel?:boolean;confirmText?:string;success?:(r:{confirm:boolean})=>void};
function withUpdates(f:ReturnType<typeof wxFixture>){let ready:(()=>void)|undefined;const applyUpdate=vi.fn(),modals:Modal[]=[];
 f.wx.getUpdateManager=()=>({onUpdateReady:cb=>{ready=cb;},onUpdateFailed:()=>{},applyUpdate});
 f.wx.showModal=(o:Modal)=>{modals.push(o);};
 return {fire:()=>ready?.(),applyUpdate,modals};}
const mk=(f:ReturnType<typeof wxFixture>)=>{const a=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});a.frame(16);return a;};

it('新版本下载好后弹出强制重启（无取消按钮），确认后立即更新',()=>{
 const f=wxFixture();const u=withUpdates(f);const a=mk(f);
 try{u.fire();expect(u.modals).toHaveLength(1);const m=u.modals[0];expect(m.title).toBe('发现新版本');expect(m.showCancel).toBe(false);expect(m.confirmText).toBe('立即重启');
  expect(u.applyUpdate).not.toHaveBeenCalled();m.success?.({confirm:true});expect(u.applyUpdate).toHaveBeenCalledTimes(1);
  a.frame(32);a.frame(48);expect(u.modals).toHaveLength(1);// asked once
 }finally{a.dispose();}
});
it('正在打一局时不打断，等这局结束（不在进行中）再弹',()=>{
 const f=wxFixture();const u=withUpdates(f);const a=mk(f);
 try{(a as unknown as {chooseMode(m:string):void}).chooseMode('campaign');a.frame(32);a.game.start();expect(a.game.state).toBe('running');
  u.fire();a.frame(48);a.frame(64);expect(u.modals).toHaveLength(0);
  a.game.pause();a.frame(80);expect(u.modals).toHaveLength(1);
 }finally{a.dispose();}
});
it('老基础库没有更新管理器时照常运行',()=>{
 const f=wxFixture();delete (f.wx as {getUpdateManager?:unknown}).getUpdateManager;const a=mk(f);try{a.frame(32);expect(a.game.state).toBe('ready');}finally{a.dispose();}
});
