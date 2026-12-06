import {it,expect,vi} from 'vitest';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';

type Club={type:string;icon:string;style:{left:number;top:number;width:number;height:number}};
function setup(scene?:number,before?:(w:Record<string,unknown>)=>void){const f=wxFixture(390,844),made:Club[]=[],destroyed:Club[]=[];let timeline:(()=>{title:string;imageUrl?:string;query?:string})|undefined;const menus:string[][]=[];
 const w=f.wx as unknown as Record<string,unknown>;
 w.createGameClubButton=(o:Club)=>{made.push(o);return {destroy:()=>destroyed.push(o)};};
 w.onShareTimeline=(fn:typeof timeline)=>{timeline=fn;};
 w.showShareMenu=(o:{menus:string[]})=>{menus.push(o.menus);};
 if(scene)w.getLaunchOptionsSync=()=>({scene,query:{}});before?.(w);
 const app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});
 return {f,app,made,destroyed,menus,timeline:()=>timeline,p:app as unknown as {panel:{title:string;close():void};openBoard():void;friends():void;settings?():void}};}

it('2.46 转发菜单同时打开「转发给朋友」和「分享到朋友圈」，朋友圈卡片有标题、图片和 query',()=>{
 const t=setup();try{expect(t.menus[0]).toEqual(['shareAppMessage','shareTimeline']);const d=t.timeline()!();expect(d.title).toContain('球球出击');expect(typeof d.query).toBe('string');}finally{t.app.dispose();}
});
it('2.46 主界面左上角放官方游戏圈按钮（image 类型、官方图标），离开主界面或切后台就移除',()=>{
 const t=setup();try{t.app.frame(16);expect(t.p.panel.title).toBe('选择游戏模式');expect(t.made).toHaveLength(1);
  const b=t.made[0];expect(b.type).toBe('image');expect(['green','white','dark','light']).toContain(b.icon);expect(b.style.left).toBeLessThan(80);expect(b.style.width).toBe(40);
  expect(t.f.texts).toContain('游戏圈');
  t.app.frame(32);expect(t.made).toHaveLength(1);// not recreated every frame
  t.p.openBoard();t.app.frame(48);expect(t.destroyed).toHaveLength(1);
  t.p.panel.close();t.app.frame(64);expect(t.made).toHaveLength(2);
  t.app.hide();expect(t.destroyed).toHaveLength(2);
 }finally{t.app.dispose();}
});
it('2.50 朋友圈单页模式（场景值 1154）：不自动登录、不放游戏圈，排行榜给出提示，游戏照常能玩',()=>{
 const login=vi.fn(),t=setup(1154,w=>{w.login=login;(w.setStorageSync as (k:string,v:unknown)=>void)('qiulegeqiu:wechat-online:v2','on');});
 try{t.app.frame(16);expect(t.made).toHaveLength(0);expect(login).not.toHaveBeenCalled();t.p.openBoard();expect(t.p.panel.title).toBe('选择游戏模式');
  expect(t.f.texts.some(x=>x.includes('朋友圈预览'))).toBe(true);}finally{t.app.dispose();}
});
it('2.46 对照：正常启动（非朋友圈）且已联网时会自动登录',()=>{
 const login=vi.fn(),t=setup(undefined,w=>{w.login=login;(w.setStorageSync as (k:string,v:unknown)=>void)('qiulegeqiu:wechat-online:v2','on');});
 try{expect(login).toHaveBeenCalled();}finally{t.app.dispose();}
});
it('2.50 从单页模式点「前往小游戏」进入（场景值 1155）是完整游戏：自动登录、能开排行榜，不再显示朋友圈预览',()=>{
 const login=vi.fn(),t=setup(1155,w=>{w.login=login;(w.setStorageSync as (k:string,v:unknown)=>void)('qiulegeqiu:wechat-online:v2','on');});
 try{expect(login).toHaveBeenCalled();t.app.frame(16);expect(t.f.texts.some(x=>x.includes('朋友圈预览'))).toBe(false);t.p.openBoard();expect(t.p.panel.title).not.toBe('选择游戏模式');}finally{t.app.dispose();}
});
it('2.50 先在单页模式（1154），回到前台时场景变了就立即解除预览限制，不用删掉小游戏重进',()=>{
 const login=vi.fn(),t=setup(1154,w=>{w.login=login;(w.setStorageSync as (k:string,v:unknown)=>void)('qiulegeqiu:wechat-online:v2','on');});
 try{expect(login).not.toHaveBeenCalled();t.f.events.show?.({scene:1001});expect(login).toHaveBeenCalled();t.app.frame(16);expect(t.f.texts.some(x=>x.includes('朋友圈预览'))).toBe(false);t.p.openBoard();expect(t.p.panel.title).not.toBe('选择游戏模式');}finally{t.app.dispose();}
});
