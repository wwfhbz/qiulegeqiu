import {VIEW} from '../src/Viewport';
import {it,expect,vi,afterEach} from 'vitest';
import {Game} from '../src/Game';
import {C} from '../src/GameConfig';
import {createWebHost} from '../src/platform/WebPlatform';
import {WechatPlatform} from '../wechat-game/src/WechatPlatform';
import {MiniGameApp} from '../wechat-game/src/App';
import {MiniGameApp as CompatibilityApp} from '../minigame/src/App';
import {wxFixture} from './helpers/WxFixture';
import type {FrameRuntime} from '../src/platform/Contracts';
import {breakAll} from './helpers/BreakAll';
afterEach(()=>vi.unstubAllGlobals());
function browserHost(){
 const frames=new Map<number,FrameRequestCallback>(),listeners=new Map<string,(e:any)=>void>(),visibility=new Map<string,()=>void>();let sequence=0,disconnected=false;
 const ctx=new Proxy({measureText:(text:string)=>({width:text.length*16})},{get:(target,key)=>Reflect.get(target,key)??(()=>{}),set:()=>true}) as CanvasRenderingContext2D;
 const canvas={width:0,height:0,getContext:()=>ctx,getBoundingClientRect:()=>({left:10,width:400,height:560}),addEventListener:(name:string,fn:(e:any)=>void)=>listeners.set(name,fn),removeEventListener:(name:string)=>listeners.delete(name),setPointerCapture:()=>{},hasPointerCapture:()=>true} as unknown as HTMLCanvasElement;
 const document={hidden:false,createElement:()=>({width:0,height:0,getContext:()=>ctx}),addEventListener:(name:string,fn:()=>void)=>visibility.set(name,fn),removeEventListener:(name:string)=>visibility.delete(name)};
 vi.stubGlobal('document',document);vi.stubGlobal('window',{devicePixelRatio:3,requestAnimationFrame:(fn:FrameRequestCallback)=>{frames.set(++sequence,fn);return sequence;},cancelAnimationFrame:(id:number)=>frames.delete(id)});vi.stubGlobal('ResizeObserver',class{observe(){}disconnect(){disconnected=true;}});
 return {host:createWebHost(canvas),frames,listeners,document,visibility,tick:(time:number)=>{const [id,fn]=frames.entries().next().value!;frames.delete(id);fn(time);},get disconnected(){return disconnected;}};
}
it('微信新旧目录导出同一个客户端，不产生第二套实现',()=>{expect(CompatibilityApp).toBe(MiniGameApp);});
it('微信帧循环后台停止，缺cancel能力时旧回调也不会产生双循环',()=>{
 const f=wxFixture(),pending=new Map<number,(t:number)=>void>();let id=0,drawn=0;
 const runtime:FrameRuntime={requestAnimationFrame:callback=>{pending.set(++id,callback);return id;}};
 const platform=new WechatPlatform(f.wx,runtime);platform.start(()=>drawn++);const old=pending.get(1)!;platform.suspend();platform.resume();old(100);expect(drawn).toBe(0);expect(pending.size).toBe(2);const current=pending.get(2)!;pending.delete(2);current(110);expect(drawn).toBe(1);platform.dispose();pending.get(3)!(120);expect(drawn).toBe(1);
});
it('Web适配器保留指针/可见性，dispose取消RAF并释放监听器',()=>{
 const b=browserHost(),game=new Game(b.host);expect(game.renderer?.draw).toBeTypeOf('function');game.start();b.tick(100);b.listeners.get('pointermove')!({pointerType:'mouse',clientX:200});expect(game.physics.targetX).toBe(400);b.listeners.get('pointermove')!({pointerType:'mouse',clientX:210});expect(game.physics.targetX).toBeGreaterThan(400);b.document.hidden=true;b.visibility.get('visibilitychange')!();expect(game.state).toBe('paused');game.dispose();expect(b.frames.size).toBe(0);expect(b.listeners.size).toBe(0);expect(b.visibility.size).toBe(0);expect(b.disconnected).toBe(true);expect(game.renderer).toBeUndefined();
});
it('Web帧更新回调中销毁也不会残留下一帧',()=>{const b=browserHost();let dispose=false;const g=new Game(b.host,game=>{if(dispose)game.dispose();});dispose=true;b.tick(100);expect(b.frames.size).toBe(0);});
it('真实两套宿主的24关、触屏/鼠标输入、物理/五道具/积分日志一致',()=>{
 const b=browserHost(),web=new Game(b.host),f=wxFixture(),app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false}),wx=app.game;(app as unknown as {chooseMode(m:string):void}).chooseMode('campaign');
 // Full twelve-level run (the engine still supports it; the menu now continues from the saved level instead).
 wx.reset();
 for(const g of [web,wx]){g.journal.seed=12345;g.physics.setSeed(12345);}let now=1000;
 const advance=()=>{now+=1000*C.step;b.tick(now);app.frame(now);};b.tick(now);app.frame(now);
 for(let level=1;level<=24;level++){
  expect(web.levels.current.number).toBe(level);expect(wx.levels.current).toEqual(web.levels.current);expect(wx.physics.blocks.alive).toEqual(web.physics.blocks.alive);
  for(const g of [web,wx])g.start();app.frame(now);
  const view=(app as unknown as {view:{arena:{x:number;y:number;width:number;height:number}}}).view;
  const touch=(x:number)=>f.touch(8,view.arena.x+x/C.width*view.arena.width,view.arena.y+view.arena.height-20);f.events.down(touch(400));
  for(let tick=0;tick<180;tick++){
   const target=400+Math.sin(tick*.04)*120;b.listeners.get('pointermove')!({pointerType:'mouse',clientX:10+target/C.width*400});f.events.move(touch(target));
   if(tick===40)for(const g of [web,wx])g.physics.collect('triple');if(tick===60)for(const g of [web,wx])g.physics.collect('wide');
   if(level>=4&&tick===80)for(const g of [web,wx]){g.physics.collect('halve');g.physics.collect('life');g.physics.collect('bomb');}
   advance();
  }
  f.events.up(touch(400));b.listeners.get('pointerleave')!({pointerType:'mouse'});
  expect(wx.lives).toBe(web.lives);expect(wx.score.total).toBe(web.score.total);expect(wx.physics.blocks.alive).toEqual(web.physics.blocks.alive);expect(wx.physics.balls.length).toBe(web.physics.balls.length);expect(wx.physics.wideRemaining).toBeCloseTo(web.physics.wideRemaining,9);
  for(let i=0;i<web.physics.balls.length;i++){expect(wx.physics.balls[i].x).toBeCloseTo(web.physics.balls[i].x,6);expect(wx.physics.balls[i].y).toBeCloseTo(web.physics.balls[i].y,6);}
  for(const g of [web,wx]){g.start();breakAll(g);g.update(0);if(level>=3&&level<24)g.nextLevel();}
 }
 expect(wx.state).toBe('victory');expect(web.state).toBe('victory');expect(wx.journal.events).toEqual(web.journal.events);expect(wx.score.total).toBe(web.score.total);web.dispose();app.dispose();
});
it('微信音效偏好使用微信存储，存储异常仍可单机启动',()=>{const f=wxFixture(),p=new WechatPlatform(f.wx);p.write('mute',true);expect(p.read('mute')).toBe(true);f.wx.getStorageSync=()=>{throw Error('unavailable');};f.wx.setStorageSync=()=>{throw Error('unavailable');};expect(p.read('mute')).toBeUndefined();expect(()=>p.write('mute',false)).not.toThrow();expect(()=>new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false}).frame(100)).not.toThrow();});
import {layout} from '../wechat-game/src/Layout';
it.each([[320,568],[390,844],[430,932],[768,1024]])('竖屏%s×%s：工具按钮与胶囊同排且在其左侧，不盖HUD；球场在HUD下方，底部滑动区完整', (width,height)=>{
 const menu={top:48,bottom:80,left:width-95},view=layout(width,height,44,height-34,menu.bottom,menu.top,menu.left);
 expect(view.top).toBeGreaterThanOrEqual(menu.top);expect(view.top+view.barHeight).toBeLessThanOrEqual(menu.bottom+1);expect(view.barRight).toBeLessThanOrEqual(menu.left-8);
 expect(view.hudY).toBeGreaterThanOrEqual(menu.bottom);expect(view.arena.y).toBeGreaterThanOrEqual(view.hudY+view.hudHeight);
 expect(view.pad.y+Math.min(view.pad.height,46)).toBeLessThanOrEqual(view.bottom+1);expect(view.arena.width/view.arena.height).toBeCloseTo(VIEW.width/VIEW.height,12);
});
it('微信触摸开始即解锁原生音效，后台暂停音频，不等待异步登录',()=>{
 const f=wxFixture();let state='suspended';const resume=vi.fn(()=>{state='running';return Promise.resolve();}),suspend=vi.fn(()=>{state='suspended';return Promise.resolve();}),close=vi.fn(()=>Promise.resolve());
 f.wx.createWebAudioContext=()=>({get state(){return state;},destination:{},createGain:()=>({gain:{value:0},connect:()=>{}}),resume,suspend,close}) as unknown as AudioContext;
 const app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});app.frame(100);f.events.down(f.touch(1,195,300));expect(resume).toHaveBeenCalledOnce();expect(f.requests).toHaveLength(0);f.events.hide();expect(suspend).toHaveBeenCalledOnce();app.dispose();expect(close).toHaveBeenCalledOnce();
});

import {startFromPlayfield,StartHint,START_HINT} from '../src/PlayfieldStart';
it('球场开局入口只接受待发射状态，快速重复手势只产生一个launch',()=>{
 const g=new Game();expect(startFromPlayfield(g)).toBe(true);for(let i=0;i<10;i++)expect(startFromPlayfield(g)).toBe(false);
 expect(g.journal.events.filter(e=>e.type==='launch')).toHaveLength(1);
 g.pause();expect(startFromPlayfield(g)).toBe(false);expect(g.state).toBe('paused');
 for(const state of ['gameOver','victory','levelComplete'] as const){g.state=state;expect(startFromPlayfield(g)).toBe(false);expect(g.state).toBe(state);}
 g.reset();expect(startFromPlayfield(g)).toBe(true);
});
it('引导首次可见、250毫秒自然淡出，重新等待立即恢复',()=>{
 const hint=new StartHint();expect(hint.alpha(true,100)).toBe(.7);expect(hint.alpha(false,110)).toBe(.7);expect(hint.alpha(false,235)).toBeCloseTo(.35);expect(hint.alpha(false,360)).toBe(0);expect(hint.alpha(true,400)).toBe(.7);
});
it.each(['mouse','touch'])('Web %s任意球场坐标开局，主指针过滤与功能弹窗阻挡生效',pointerType=>{
 const b=browserHost(),g=new Game(b.host);
 for(const clientX of [30,210,390]){g.reset();b.listeners.get('pointerdown')!({pointerType,button:0,isPrimary:true,pointerId:1,clientX});expect(g.state).toBe('running');b.listeners.get('pointerdown')!({pointerType,button:0,pointerId:1,clientX});expect(g.journal.events.filter(e=>e.type==='launch')).toHaveLength(1);}
 g.reset();b.listeners.get('pointerdown')!({pointerType,button:0,isPrimary:false,pointerId:2,clientX:200});expect(g.state).toBe('ready');g.dispose();
});
it('Web外部交互锁明确阻止球场开局',()=>{
 browserHost();let allowed=false;
 // Use the host permission callback with its real pointer listener.
 const ctx=new Proxy({measureText:(text:string)=>({width:text.length*16})},{get:(target,key)=>Reflect.get(target,key)??(()=>{}),set:()=>true}) as CanvasRenderingContext2D;
 const listeners=new Map<string,(e:any)=>void>();const surface={getContext:()=>ctx,getBoundingClientRect:()=>({left:0,width:400,height:560}),addEventListener:(n:string,f:(e:any)=>void)=>listeners.set(n,f),removeEventListener:()=>{},setPointerCapture:()=>{},hasPointerCapture:()=>true} as unknown as HTMLCanvasElement;
 const g=new Game(createWebHost(surface,()=>allowed));const down=()=>listeners.get('pointerdown')!({pointerType:'mouse',button:0,clientX:200,pointerId:1});down();expect(g.state).toBe('ready');allowed=true;down();expect(g.state).toBe('running');g.dispose();
});
it.each([.15,.5,.85])('微信球场横向比例%s触摸开局，提示无交互矩形，单机选择不被绕过',async ratio=>{
 const f=wxFixture(),modal=vi.fn(f.wx.showModal);f.wx.showModal=modal;const app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});(app as unknown as {chooseMode(m:string):void}).chooseMode('endless');app.frame(100);
 expect(f.texts).toContain(START_HINT);const v=(app as unknown as {view:{arena:{x:number;y:number;width:number;height:number}}}).view;
 const touch=f.touch(1,v.arena.x+v.arena.width*ratio,v.arena.y+v.arena.height*.45);
 f.events.down(touch);f.events.down(f.touch(2,200,300));f.events.up(touch);
 // 2.30: consent is WeChat's own privacy popup; a failed login (here: no WeChat login) still starts this run offline, with one notice.
 await vi.waitFor(()=>expect(app.game.state).toBe('running'));
 expect(modal).toHaveBeenCalledTimes(1);expect(modal.mock.calls[0][0].title).toBe('本局按单机进行');expect(app.game.journal.events.filter(e=>e.type==='launch')).toHaveLength(1);expect(f.requests).toHaveLength(0);
 app.frame(110);f.texts.length=0;app.frame(400);expect(f.texts).not.toContain(START_HINT);app.game.reset();app.frame(410);expect(f.texts).toContain(START_HINT);app.dispose();
});
it('微信菜单和面板不穿透，暂停或结算点击球场不创建新挑战',()=>{
 const f=wxFixture(),app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});app.frame(100);
 const tap=(x:number,y:number)=>{const e=f.touch(1,x,y);f.events.down(e);f.events.up(e);};
 const v=(app as unknown as {view:{top:number;arena:{x:number;y:number;width:number;height:number}}}).view;
 tap(20,v.top+20);expect(app.panel.open).toBe(true);expect(app.game.state).toBe('ready');tap(v.arena.x+5,v.arena.y+5);expect(app.game.state).toBe('ready');app.panel.close();
 for(const state of ['paused','gameOver','victory'] as const){app.game.state=state;app.frame(100);tap(v.arena.x+5,v.arena.y+5);expect(app.game.state).toBe(state);}
 app.dispose();
});
it('微信授权未完成时重复触摸不重复开局，重置后旧授权回调不启动新一轮',async()=>{
 const f=wxFixture();let complete:((result:{confirm:boolean})=>void)|undefined,modals=0;
 let privacy:{success:()=>void;fail:()=>void}|undefined,asks=0;(f.wx as {requirePrivacyAuthorize?:unknown}).requirePrivacyAuthorize=(o:{success:()=>void;fail:()=>void})=>{asks++;privacy=o;};f.wx.showModal=()=>{modals++;};const app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});(app as unknown as {chooseMode(m:string):void}).chooseMode('endless');app.frame(100);
 const v=(app as unknown as {view:{arena:{x:number;y:number;width:number;height:number}}}).view;
 const tap=()=>{const e=f.touch(1,v.arena.x+5,v.arena.y+20);f.events.down(e);f.events.up(e);};tap();tap();
 await Promise.resolve();expect(asks).toBe(1);expect(modals).toBe(0);expect(app.game.state).toBe('ready');expect(app.game.journal.events).toHaveLength(0);
 complete=()=>privacy!.fail();app.game.reset();complete!({confirm:false});await Promise.resolve();await Promise.resolve();expect(app.game.state).toBe('ready');expect(app.game.journal.events).toHaveLength(0);app.dispose();
});
it('微信排行榜加载中及成绩提交忙碌时，球场触摸不启动挑战',()=>{
 const f=wxFixture();f.wx.request=()=>{};const app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});app.frame(100);
 const view=(app as unknown as {view:{arena:{x:number;y:number};top:number};busy:boolean}).view;
 const tap=(x:number,y:number)=>{const e=f.touch(1,x,y);f.events.down(e);f.events.up(e);};
 tap(350,view.top+20);tap(view.arena.x+5,view.arena.y+5);expect(app.game.state).toBe('ready');expect(app.game.journal.events).toHaveLength(0);
 (app as unknown as {boardLoading:boolean;busy:boolean}).boardLoading=false;(app as unknown as {busy:boolean}).busy=true;
 tap(view.arena.x+5,view.arena.y+5);expect(app.game.state).toBe('ready');app.dispose();
});
