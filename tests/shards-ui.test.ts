import {expect,it} from 'vitest';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';
import {rankingFlowGeometry} from '../src/online/ranking/ReferenceLayout';

const overlaps=(a:{x:number;y:number;width:number;height:number},b:{x:number;y:number;width:number;height:number})=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
for(const [w,h] of [[375,812],[320,568],[430,932]] as const)
it(`好友榜/全球榜从胶囊下方开始，关闭键不与微信胶囊重叠（${w}×${h}）`,()=>{
 const f=wxFixture(w,h,3),capsule={x:w-95,y:48,width:88,height:32};
 f.wx.getMenuButtonBoundingClientRect=()=>({top:48,bottom:80,left:w-95,right:w-7,width:88,height:32});
 const app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});
 try{app.frame(16);(app as unknown as {friends():void}).friends();app.frame(32);
  const hits=(app.panel.friend as unknown as {hits:{rect:{x:number;y:number;width:number;height:number}}[]}).hits;
  expect(hits.length).toBeGreaterThan(0);for(const hit of hits)expect(overlaps(hit.rect,capsule)).toBe(false);
 }finally{app.dispose();}
});
it('全球榜：全球榜/好友榜切换按钮单独占一行，标题图整体下移，不再被遮挡',()=>{
 const plain=rankingFlowGeometry(375,90,780,[{rank:1}]),tabs=rankingFlowGeometry(375,90,780,[{rank:1}],56);
 expect(tabs.reference.header.y-plain.reference.header.y).toBeCloseTo(56/tabs.scale,6);
 expect(tabs.reference.header.y*tabs.scale).toBeGreaterThanOrEqual(56+tabs.headerPixels-.001);
});
it('碎片：获得时弹出宝石横幅（不再是系统提示），收藏馆底部显示碎片钱包，主界面收藏馆键带数量角标',()=>{
 const f=wxFixture();const toasts:string[]=[];f.wx.showToast=o=>{toasts.push(o.title);};
 const app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});
 try{app.frame(16);(app as unknown as {chooseMode(m:string):void}).chooseMode('endless');app.frame(32);app.game.start();f.texts.length=0;app.frame(48);
  expect(toasts.some(t=>t.includes('碎片'))).toBe(false);expect(f.texts).toContain('+2 碎片');expect(f.texts).toContain('今日第一局');
  (app as unknown as {skins():void}).skins();expect(app.panel.collection!.view).toMatchObject({shards:app.shards.balance,stars:app.progress.total});
  f.texts.length=0;app.frame(64);expect(f.texts).toContain('皮肤收藏馆');expect(f.texts).toContain(String(app.shards.balance));expect(f.texts.some(t=>t.startsWith('碎片 · ★'))).toBe(true);
  app.panel.close();(app as unknown as {modePicker():void}).modePicker();f.texts.length=0;app.frame(80);expect(app.panel.shards).toBe(app.shards.balance);expect(f.texts).toContain(String(app.shards.balance));
 }finally{app.dispose();}
});
