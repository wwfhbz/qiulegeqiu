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
 let total=0;for(const f of files){const size=statSync('public/skin-art/'+f).size;expect(size).toBeLessThan(40000);total+=size;}expect(total).toBeLessThan(120000);
 // Loader: one image per sprite, from the given base path; onload registers it.
 const made:{src:string;width:number;height:number;onload?:(()=>void)|null}[]=[];loadSkinArt('assets/skins/',()=>{const im={src:'',width:256,height:100,onload:null as (()=>void)|null};made.push(im);return im;});
 expect(made.map(m=>m.src)).toEqual(SKIN_ART_IDS.map(id=>'assets/skins/'+id+'.png'));expect(hasSkinArt('dragon')).toBe(false);
 for(const m of made)m.onload?.();for(const id of SKIN_ART_IDS)expect(hasSkinArt(id)).toBe(true);
 const draws:unknown[][]=[];const {ctx}=fakeCtx();(ctx as unknown as {drawImage:(...a:unknown[])=>void}).drawImage=(...a)=>{draws.push(a);};
 paintPaddleSkin(ctx,'dragon',400,1018,129,12,0);expect(draws).toHaveLength(1);expect(draws[0][0]).toBe(made[SKIN_ART_IDS.indexOf('dragon')]);
 const ball={x:200,y:300,vx:-200,vy:-300,radius:4.5,alive:true};paintSkinTrail(ctx,'phoenix',[ball],18,0);expect(draws).toHaveLength(2);
 // Old skins are still painted by hand.
 paintPaddleSkin(ctx,'gold',400,1018,129,12,0);paintSkinTrail(ctx,'comet',[ball],18,0);expect(draws).toHaveLength(2);
 setSkinArt('frost',{} as CanvasImageSource,0,0);// zero-size images are ignored (stay on the loaded art)
});
