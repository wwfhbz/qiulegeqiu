import {expect,it} from 'vitest';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';
import {iconSvg} from '../shared/Icons';

it('2.51 收藏馆改名「球球幻装」：首页入口、页面标题、炫彩拖尾 / 挡板皮肤、宣传语「百变幻装，闪耀全场！」',()=>{
 const f=wxFixture(390,844),app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});
 try{f.texts.length=0;app.frame(16);expect(f.texts).toContain('球球幻装');expect(f.texts).not.toContain('收藏馆');
  expect(app.panel.actions.some(a=>a.label==='球球幻装')).toBe(true);
  (app as unknown as {skins():void}).skins();expect(app.panel.title).toBe('球球幻装');f.texts.length=0;app.frame(32);
  for(const t of ['球球幻装','炫彩拖尾','挡板皮肤'])expect(f.texts).toContain(t);
  expect(f.texts.some(t=>t.startsWith('百变幻装，闪耀全场！'))).toBe(true);
  for(const old of ['皮肤收藏馆','拖尾特效'])expect(f.texts).not.toContain(old);}
 finally{app.dispose();}
});
it('2.51 新图标「魔法棒」有网页 SVG 版本',()=>{expect(iconSvg('wand')).toContain('<path');});
