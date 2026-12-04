import {it,expect} from 'vitest';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';

type Resolve=(r:{event:string;buttonId?:string})=>void;
function setup(){const f=wxFixture(390,844),events:string[]=[];let need:((resolve:Resolve)=>void)|undefined;let opened=0;const w=f.wx as unknown as Record<string,unknown>;
 w.onNeedPrivacyAuthorization=(fn:typeof need)=>{need=fn;};w.openPrivacyContract=()=>{opened++;};w.getPrivacySetting=(o:{success:(r:{needAuthorization:boolean;privacyContractName:string})=>void})=>o.success({needAuthorization:true,privacyContractName:'《球球出击小游戏隐私保护指引》'});
 const app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});
 const ask=()=>need!(r=>events.push(r.event+(r.buttonId?':'+r.buttonId:'')));
 const p=app as unknown as {privacyHits:{rect:{x:number;y:number;width:number;height:number}}[];privacy:{visible:boolean};game:{state:string;start():void}};
 const tap=(i:number)=>{const r=p.privacyHits[i].rect,x=r.x+r.width/2,y=r.y+r.height/2;const ev=(f.events as unknown as {down:(e:unknown)=>void;up:(e:unknown)=>void});ev.down(f.touch(1,x,y));ev.up(f.touch(1,x,y));};
 return {f,app,events,ask,tap,p,opened:()=>opened};}

it('2.47 自定义隐私弹窗：微信要求授权时弹出，画出来才上报曝光（只报一次），可打开隐私指引，点同意上报 agree',()=>{
 const t=setup();try{expect(t.events).toEqual([]);t.ask();expect(t.p.privacy.visible).toBe(true);t.app.frame(16);
  expect(t.events).toEqual(['exposureAuthorization']);expect(t.f.texts).toContain('用户隐私保护提示');expect(t.f.texts).toContain('《球球出击小游戏隐私保护指引》');
  t.app.frame(32);expect(t.events).toEqual(['exposureAuthorization']);
  t.tap(0);expect(t.opened()).toBe(1);expect(t.p.privacy.visible).toBe(true);
  t.tap(2);expect(t.events).toEqual(['exposureAuthorization','agree:agree-btn']);expect(t.p.privacy.visible).toBe(false);
 }finally{t.app.dispose();}
});
it('2.47 点拒绝上报 disagree，弹窗关闭，游戏照常；弹窗期间暂停，回答后继续',()=>{
 const t=setup();try{t.app.frame(16);const q=t.app as unknown as {picking:boolean};q.picking=false;t.app.panel.close();t.p.game.start();expect(t.p.game.state).toBe('running');t.ask();t.app.frame(32);expect(t.p.game.state).toBe('paused');
  t.tap(1);expect(t.events).toEqual(['exposureAuthorization','disagree']);expect(t.p.privacy.visible).toBe(false);expect(t.p.game.state).toBe('running');
 }finally{t.app.dispose();}
});
it('2.47 弹窗显示时同时来的第二个请求一起得到回答',()=>{
 const t=setup();try{t.ask();t.app.frame(16);t.ask();expect(t.events).toEqual(['exposureAuthorization','exposureAuthorization']);t.tap(2);expect(t.events.filter(e=>e.startsWith('agree'))).toHaveLength(2);}finally{t.app.dispose();}
});
