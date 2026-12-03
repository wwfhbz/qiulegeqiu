import {it,expect,vi} from 'vitest';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';

type Tap=(r:{userInfo?:{nickName:string;avatarUrl:string}})=>void;
type Private={openBoard():void;panel:{title:string;ranking?:unknown;actions:{label:string;run():void}[]};profile:{data:{wechat?:{nickname:string}}}};
const OFFER='用微信头像昵称上榜',KEY='qiulegeqiu:wechat-board-ask:v1';
function setup(){const f=wxFixture(390,844),made:{text:string}[]=[],taps:Tap[]=[];
 (f.wx as unknown as {createUserInfoButton:unknown}).createUserInfoButton=(o:{text:string})=>{made.push(o);return {onTap:(fn:Tap)=>{taps.push(fn);},destroy:()=>{}};};
 const app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});return {f,app,p:app as unknown as Private,made,taps};}

it('2.36 第一次点排行榜先弹微信头像昵称授权；可拒绝，拒绝后照常打开排行榜，以后不再弹',async()=>{
 const {f,app,p,made,taps}=setup();
 try{app.frame(16);p.openBoard();expect(p.panel.title).toBe(OFFER);app.frame(32);await vi.waitFor(()=>expect(taps.length).toBe(1));expect(made[0].text).toBe('使用微信头像昵称');
  expect(f.storage.get(KEY)).toBe(true);
  p.panel.actions.find(a=>a.label==='暂不授权，先看排行榜')!.run();await vi.waitFor(()=>expect(p.panel.ranking).toBeDefined());
  p.openBoard();expect(p.panel.title).not.toBe(OFFER);expect(made).toHaveLength(1);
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
