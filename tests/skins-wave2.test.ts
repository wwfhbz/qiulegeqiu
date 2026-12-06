import {it,expect} from 'vitest';
import {SKIN_CATALOG,findSkin,skinPrice} from '../src/campaign/SkinCatalog';
import {ShardWallet} from '../src/campaign/Shards';
import {Wardrobe} from '../wechat-game/src/Wardrobe';
import {paintPaddleSkin,paintSkinTrail,paintSkinBalls,setSkinArt,hasSkinArt,loadSkinArt,SKIN_ART_IDS} from '../src/SkinPaint';
import {readdirSync,statSync} from 'node:fs';
import {TRAIL_SKINS,PADDLE_SKINS,isTrailSkin,isPaddleSkin,migratePaddle} from '../shared/Skins';

const memory=()=>{const m=new Map<string,unknown>();return {read:(k:string)=>m.get(k),write:(k:string,v:unknown)=>{m.set(k,JSON.parse(JSON.stringify(v)));}};};
const NEW=[['trail','prism',20,30],['paddle','frost',22,30],['trail','phoenix',24,60],['paddle','thunder',26,60],['trail','galaxy',28,100],['paddle','dragon',30,100]] as const;

/** A canvas context that accepts every call, so painting can be exercised without a browser. */
function fakeCtx(){const calls={n:0};const grad={addColorStop:()=>{}};
 return {calls,ctx:new Proxy({} as Record<string,unknown>,{get:(t,k)=>{if(k in t)return t[k as string];if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>grad;return ()=>{calls.n++;};},set:(t,k,v)=>{t[k as string]=v;return true;}}) as unknown as CanvasRenderingContext2D};}

it('第二批 6 款：每种稀有度各一款挡板和拖尾，星星资格 20–30，价格按稀有度',()=>{
 for(const [kind,id,stars,price] of NEW){const s=findSkin(kind,id)!;expect(s).toBeTruthy();expect(s.stars).toBe(stars);expect(skinPrice(s)).toBe(price);}
 expect(SKIN_CATALOG).toHaveLength(12);expect(new Set(SKIN_CATALOG.map(s=>s.kind+s.id)).size).toBe(12);
 // Web and WeChat share the same id lists; the 2.9 'crystal' migration still maps to flame, never to the new ice paddle.
 for(const [kind,id] of NEW)expect(kind==='trail'?isTrailSkin(id):isPaddleSkin(id)).toBe(true);
 expect(TRAIL_SKINS.map(s=>s.id)).toEqual(['comet','heart','rainbow','prism','phoenix','galaxy']);expect(PADDLE_SKINS.map(s=>s.id)).toEqual(['neon','flame','gold','frost','thunder','dragon']);
 expect(migratePaddle('crystal')).toBe('flame');expect(migratePaddle('frost')).toBe('frost');
});
it('新皮肤可兑换并装备；星星不够时不能兑换',()=>{
 const w=new ShardWallet();w.earnBonus(400);let stars=25;const applied:string[]=[];const wr=new Wardrobe(memory(),w,()=>stars,(k,id)=>applied.push(`${k}:${id}`));
 expect(wr.redeem('trail','phoenix')).toBe('ok');expect(wr.owns('trail','phoenix')).toBe(true);expect(applied).toContain('trail:phoenix');expect(w.balance).toBe(340);
 expect(wr.redeem('paddle','dragon')).not.toBe('ok');expect(wr.owns('paddle','dragon')).toBe(false);
 stars=30;expect(wr.redeem('paddle','dragon')).toBe('ok');expect(applied).toContain('paddle:dragon');expect(w.balance).toBe(240);
});
it('每款新皮肤的绘制（挡板、拖尾、球头）都能在任意时间点画出，不抛错',()=>{
 const {ctx,calls}=fakeCtx();const balls=[{x:200,y:300,vx:120,vy:-300,radius:4.5,alive:true},{x:10,y:10,vx:0,vy:0,radius:4.5,alive:true}];
 for(const now of [0,1234,98765]){for(const id of ['frost','thunder','dragon'] as const)paintPaddleSkin(ctx,id,400,1018,129,12,now);
  for(const id of ['prism','phoenix','galaxy'] as const){paintSkinTrail(ctx,id,balls,18,now);paintSkinBalls(ctx,id,balls,true,now);}}
 expect(calls.n).toBeGreaterThan(500);
});
it('你提供的原图作为皮肤贴图：6 张透明 PNG 都在，加载后挡板和拖尾改用原图绘制（未加载时用手绘版兜底）',()=>{
 const files=readdirSync('public/skin-art').filter(f=>f.endsWith('.png')).sort();expect(files).toEqual([...SKIN_ART_IDS].map(id=>id+'.png').sort());
 // 2.52: 神龙之刃 is a 9-frame animated sheet of the player's reference GIF, so it gets its own budget.
 let total=0;for(const f of files){const size=statSync('public/skin-art/'+f).size;expect(size).toBeLessThan(f==='dragon.png'?140000:40000);total+=size;}expect(total).toBeLessThan(200000);
 // Loader: one image per sprite, from the given base path; onload registers it.
 const made:{src:string;width:number;height:number;onload?:(()=>void)|null}[]=[];loadSkinArt('assets/skins/',()=>{const im={src:'',width:256,height:100,onload:null as (()=>void)|null};made.push(im);return im;});
 expect(made.map(m=>m.src)).toEqual(SKIN_ART_IDS.map(id=>'assets/skins/'+id+'.png'));expect(hasSkinArt('frost')).toBe(false);
 for(const m of made)m.onload?.();for(const id of SKIN_ART_IDS)expect(hasSkinArt(id)).toBe(true);
 const draws:unknown[][]=[];const {ctx}=fakeCtx();(ctx as unknown as {drawImage:(...a:unknown[])=>void}).drawImage=(...a)=>{draws.push(a);};
 paintPaddleSkin(ctx,'frost',400,1018,129,12,0);expect(draws).toHaveLength(1);expect(draws[0][0]).toBe(made[SKIN_ART_IDS.indexOf('frost')]);
 // 2.52: 神龙之刃 plays its sheet frame by frame (9 frames, 110 ms each) from the source rect of the current frame.
 paintPaddleSkin(ctx,'dragon',400,1018,129,12,0);paintPaddleSkin(ctx,'dragon',400,1018,129,12,110*4+5);expect(draws).toHaveLength(3);
 expect(draws[1][0]).toBe(made[SKIN_ART_IDS.indexOf('dragon')]);expect(draws[1]).toHaveLength(9);expect(draws[1][2]).toBe(0);expect(draws[2][2]).toBe(4*100/9);draws.length=1;
 // 加宽 power (×1.8 / ×2): the dragon keeps its natural height; only two body bands stretch, and the medallion stays on the paddle centre.
 const at=(w:number)=>{draws.length=0;paintPaddleSkin(ctx,'dragon',400,1018,w,12,0);return draws.slice() as number[][];};
 const normal=at(112),cap=at(132),wide=at(224),huge=at(292);expect(normal).toHaveLength(1);expect(cap).toHaveLength(1);expect(normal[0][8]).toBeLessThan(cap[0][8]);expect(wide).toHaveLength(5);expect(huge).toHaveLength(5);
 for(const d of [...wide,...huge])expect(d[8]).toBeCloseTo(cap[0][8],5);
 const mid=(ds:number[][])=>ds[2][5]+ds[2][7]/2;// centre slice midpoint ~ x
 expect(Math.abs(mid(wide)-400)).toBeLessThan(12);expect(Math.abs(mid(huge)-mid(wide))).toBeLessThan(.01);
 const span=(ds:number[][])=>ds[4][5]+ds[4][7]-ds[0][5];expect(span(wide)).toBeCloseTo(224*1.35,0);expect(span(huge)).toBeCloseTo(292*1.35,0);
 draws.length=1;
 const ball={x:200,y:300,vx:-200,vy:-300,radius:4.5,alive:true};paintSkinTrail(ctx,'phoenix',[ball],18,0);const art=draws.length;expect(art).toBeGreaterThanOrEqual(2);expect(draws.slice(1).every(d=>d[0]===made[SKIN_ART_IDS.indexOf('phoenix')])).toBe(true);
 // Old skins are still painted by hand.
 paintPaddleSkin(ctx,'gold',400,1018,129,12,0);paintSkinTrail(ctx,'comet',[ball],18,0);expect(draws).toHaveLength(art);
 setSkinArt('frost',{} as CanvasImageSource,0,0);// zero-size images are ignored (stay on the loaded art)
});

it('2.41/2.43 新上架的 3 款拖尾用原图时也是动态的：七彩流光只留光带、火凤凰是一群振翅的小凤凰、银河摆动伸缩，并有粒子流出',()=>{
 for(const id of ['prism','phoenix','galaxy'] as const)setSkinArt(id,{} as CanvasImageSource,200,160);
 const ball={x:200,y:300,vx:-200,vy:-300,radius:4.5,alive:true};
 const frame=(id:'prism'|'phoenix'|'galaxy',now:number)=>{const log:string[]=[];const ctx=new Proxy({},{get:(_t,k)=>{if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}});return (...a:unknown[])=>{log.push(`${String(k)}(${a.map(v=>typeof v==='number'?v.toFixed(3):'o').join(',')})`);};},set:()=>true}) as unknown as CanvasRenderingContext2D;paintSkinTrail(ctx,id,[ball],18,now);return log;};
 for(const id of ['prism','phoenix','galaxy'] as const){const a=frame(id,0),b=frame(id,260);
  expect(a.filter(x=>x.startsWith('drawImage')).length).toBeGreaterThanOrEqual(1);
  expect(a.filter(x=>x.startsWith('fill(')).length).toBeGreaterThanOrEqual(4);// particles, not only the sprite
  expect(a.filter(x=>/^(rotate|scale)/.test(x))).not.toEqual(b.filter(x=>/^(rotate|scale)/.test(x)));// the sprite itself moves
  expect(a).not.toEqual(b);}
 // 2.43 火凤凰 is a flock: five small phoenixes cut from the art (its head bird), each flapping; no solid streak sprite.
 const birds=frame('phoenix',0).filter(x=>x.startsWith('drawImage'));expect(birds).toHaveLength(5);for(const b of birds)expect(b).toMatch(/^drawImage\(o,128\.000,0\.000,112\.000,58\.000,/);
 const flaps=[0,85*Math.PI/2].map(t=>frame('phoenix',t).filter(x=>x.startsWith('scale')).join());expect(flaps[0]).not.toBe(flaps[1]);
 // 2.43 七彩流光: only the beam is drawn (the column of colour dots on the left of the art is cut away).
 expect(frame('prism',0).find(x=>x.startsWith('drawImage'))).toMatch(/^drawImage\(o,54\.000,0\.000,58\.000,209\.000,/);
});
