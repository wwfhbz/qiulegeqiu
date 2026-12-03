import {it,expect,vi} from 'vitest';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';
import {dayKey} from '../src/campaign/Shards';

type Tap=(r:{userInfo?:{nickName:string;avatarUrl:string}})=>void;
type Private={openBoard():void;panel:{title:string;ranking?:unknown;actions:{label:string;run():void}[]};profile:{data:{wechat?:{nickname:string}}}};
const OFFER='用微信头像昵称上榜',KEY='qiulegeqiu:wechat-board-ask:v1';
function setup(){const f=wxFixture(390,844),made:{text:string}[]=[],taps:Tap[]=[];
 (f.wx as unknown as {createUserInfoButton:unknown}).createUserInfoButton=(o:{text:string})=>{made.push(o);return {onTap:(fn:Tap)=>{taps.push(fn);},destroy:()=>{}};};
 const app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});return {f,app,p:app as unknown as Private,made,taps};}

it('2.36/2.44 点排行榜先弹微信头像昵称授权；可拒绝，拒绝后照常打开排行榜，当天不再弹，第二天未授权会再问一次',async()=>{
 const {f,app,p,made,taps}=setup();
 try{app.frame(16);p.openBoard();expect(p.panel.title).toBe(OFFER);app.frame(32);await vi.waitFor(()=>expect(taps.length).toBe(1));expect(made[0].text).toBe('使用微信头像昵称');
  expect(f.storage.get(KEY)).toBe(dayKey());
  p.panel.actions.find(a=>a.label==='暂不授权，先看排行榜')!.run();await vi.waitFor(()=>expect(p.panel.ranking).toBeDefined());
  p.openBoard();expect(p.panel.title).not.toBe(OFFER);expect(made).toHaveLength(1);
  f.storage.set(KEY,true);p.openBoard();expect(p.panel.title).toBe(OFFER);
  f.storage.set(KEY,'2000-01-01');p.panel.actions.find(a=>a.label==='暂不授权，先看排行榜')!.run();p.openBoard();expect(p.panel.title).toBe(OFFER);
 }finally{app.dispose();}
});
it('2.36 授权微信头像昵称后保存资料并打开排行榜；已有微信资料的玩家不再弹',async()=>{
 const {app,p,taps}=setup();
 try{app.frame(16);p.openBoard();app.frame(32);await vi.waitFor(()=>expect(taps.length).toBe(1));
  taps[0]({userInfo:{nickName:'阿球',avatarUrl:'https://wx.qlogo.cn/mmhead/q/0'}});
  expect(p.profile.data.wechat?.nickname).toBe('阿球');await vi.waitFor(()=>expect(p.panel.ranking).toBeDefined());
 }finally{app.dispose();}
 const two=setup();two.p.profile.data.wechat={nickname:'阿球'};
 try{two.app.frame(16);two.p.openBoard();expect(two.p.panel.title).not.toBe(OFFER);expect(two.made).toHaveLength(0);}finally{two.app.dispose();}
});
it('2.38 真机修复：授权弹窗显示期间每帧刷新不销毁微信原生按钮；按钮丢失后点金色按钮会重新放上，不会卡住',async()=>{
 const f=wxFixture(390,844),taps:Tap[]=[];let alive=0;
 (f.wx as unknown as {createUserInfoButton:unknown}).createUserInfoButton=()=>{alive++;let gone=false;return {onTap:(fn:Tap)=>{taps.push(fn);},destroy:()=>{if(!gone){gone=true;alive--;}}};};
 const app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false}),p=app as unknown as Private;
 try{app.frame(16);p.openBoard();app.frame(32);await vi.waitFor(()=>expect(taps.length).toBe(1));
  for(let t=48;t<48+16*30;t+=16)app.frame(t);expect(p.panel.title).toBe(OFFER);expect(alive).toBe(1);
  app.resize();expect(alive).toBe(0);app.frame(600);
  p.panel.actions.find(a=>a.label==='使用微信头像昵称')!.run();expect(alive).toBe(1);expect(taps).toHaveLength(2);
  taps[1]({userInfo:{nickName:'阿球',avatarUrl:'https://wx.qlogo.cn/mmhead/q/0'}});expect(alive).toBe(0);
  expect(p.profile.data.wechat?.nickname).toBe('阿球');await vi.waitFor(()=>expect(p.panel.ranking).toBeDefined());
 }finally{app.dispose();}
});
