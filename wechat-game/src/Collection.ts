import {OCEAN} from '../../shared/VisualTheme';
import {drawGem} from '../../shared/CanvasUI';
import {drawIcon} from '../../shared/Icons';
import {paintPaddleSkin,paintSkinTrail,paintSkinBalls,type SkinBall} from '../../src/SkinPaint';
import {RARITY,skinKey,type SkinKind} from '../../src/campaign/SkinCatalog';
import type {SkinStatus} from './Wardrobe';
import type {TrailSkin,PaddleSkin} from '../../src/Renderer';
import type {Rect} from './Layout';

/**
 * WeChat 皮肤收藏馆 (2.22): a full-screen page with paddle / trail tabs, cards with free animated previews, and a
 * detail sheet to redeem, equip, watch a voluntary video for shards or start the daily trial. Pure drawing: every
 * tap is reported as an id, and the App decides what happens.
 */
export interface CollectionView {
 tab:SkinKind;cards:SkinStatus[];shards:number;stars:number;collected:number;total:number;
 /** Rewarded video for shards: offered only when an ad unit is configured; reward and views left today. */
 ads:boolean;videoReward:number;videosLeft:number;trialsLeft:number;
 /** 2.41 试用卡 in the bag, by skin kind. */
 trialCards?:{paddle:number;trail:number};
 /** The default look of each kind is always available and free. */
 equippedTrail:TrailSkin;equippedPaddle:PaddleSkin;
 /** Open detail sheet (a skin key), if any. */
 detail?:string;
}
export type CollectionHit={rect:Rect;id:string};
export function collectionLayout(width:number,top:number,bottom:number,cards:number){
 const side=width<=360?10:14,x=side,w=width-side*2,headerH=52,tabsH=40,walletH=66,gap=10;
 const tabs={x,y:top+headerH,width:w,height:tabsH};
 const gridTop=tabs.y+tabsH+12,wallet={x,y:bottom-walletH-6,width:w,height:walletH};
 const cols=2,cardW=(w-gap)/cols,cardH=Math.min(184,Math.max(150,cardW*1.05)),rows=Math.ceil(cards/cols);
 const grid={x,y:gridTop,width:w,height:Math.max(60,wallet.y-10-gridTop)};
 const cardsAt=Array.from({length:cards},(_,i)=>({x:x+(i%cols)*(cardW+gap),y:gridTop+Math.floor(i/cols)*(cardH+gap),width:cardW,height:cardH}));
 return {close:{x:width-side-44,y:top+4,width:44,height:44},tabs,tab:[{x,y:tabs.y,width:w/2-4,height:tabsH},{x:x+w/2+4,y:tabs.y,width:w/2-4,height:tabsH}],grid,cards:cardsAt,content:rows*(cardH+gap)-gap,wallet};
}
function rounded(c:CanvasRenderingContext2D,r:Rect,radius:number){c.beginPath();c.roundRect(r.x,r.y,r.width,r.height,radius);}
function text(c:CanvasRenderingContext2D,value:string,x:number,y:number,max:number,size:number,color:string,weight=800,align:CanvasTextAlign='left',font:string=OCEAN.fonts.body){c.font=`${weight} ${size}px ${font}`;c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(value,x,y,Math.max(1,max));}
/** A golden call-to-action with a film icon (voluntary rewarded video). */
function filmButton(c:CanvasRenderingContext2D,r:Rect,label:string){
 c.fillStyle='#C9770A';c.beginPath();c.roundRect(r.x,r.y+3,r.width,r.height,r.height/2);c.fill();
 const g=c.createLinearGradient(0,r.y,0,r.y+r.height);g?.addColorStop(0,'#FFE27A');g?.addColorStop(1,'#FFB31F');c.fillStyle=g||'#FFD24D';rounded(c,r,r.height/2);c.fill();
 c.font=`900 14px ${OCEAN.fonts.body}`;const tw=Math.min(c.measureText(label).width,r.width-48),left=r.x+r.width/2-(tw+24)/2;drawIcon(c,'film',left+9,r.y+r.height/2,17,'#5A2C00');text(c,label,left+24,r.y+r.height/2,r.width-48,14,'#5A2C00',900);
}
function plainButton(c:CanvasRenderingContext2D,r:Rect,label:string,tone:'gold'|'ghost'|'mint'|'locked'){
 if(tone==='gold'){c.fillStyle='#C9770A';c.beginPath();c.roundRect(r.x,r.y+3,r.width,r.height,14);c.fill();const g=c.createLinearGradient(0,r.y,0,r.y+r.height);g?.addColorStop(0,'#FFE27A');g?.addColorStop(1,'#FFB31F');c.fillStyle=g||'#FFD24D';}
 else c.fillStyle=tone==='mint'?'rgba(127,245,214,.16)':tone==='locked'?'rgba(255,255,255,.05)':'rgba(255,255,255,.08)';
 rounded(c,r,14);c.fill();if(tone!=='gold'){c.lineWidth=1;c.strokeStyle=tone==='mint'?'rgba(127,245,214,.7)':'rgba(255,255,255,.18)';c.stroke();}
 text(c,label,r.x+r.width/2,r.y+r.height/2,r.width-16,14,tone==='gold'?'#5A2C00':tone==='mint'?'#7FF5D6':tone==='locked'?'#8FA6C8':'#EAF6FF',tone==='gold'?900:700,'center');
}
/**
 * Free animated preview of a look inside r: the paddle skin under a bouncing ball, or a ball looping with its trail.
 * Drawn in a fixed 240×130 virtual stage so it matches the in-game proportions at any card size.
 */
export function drawPreview(c:CanvasRenderingContext2D,r:Rect,kind:SkinKind,id:string,now:number){
 c.save();rounded(c,r,14);c.clip();const bg=c.createLinearGradient(0,r.y,0,r.y+r.height);bg?.addColorStop(0,'#0B1240');bg?.addColorStop(1,'#060A24');c.fillStyle=bg||'#0B1240';c.fillRect(r.x,r.y,r.width,r.height);
 for(let i=0;i<14;i++){const sx=r.x+((i*53)%97)/97*r.width,sy=r.y+((i*31)%89)/89*r.height;c.globalAlpha=.25+.25*Math.sin(now/600+i);c.fillStyle='#FFFFFF';c.fillRect(sx,sy,1.2,1.2);}c.globalAlpha=1;
 const k=Math.min(r.width/240,r.height/130);c.translate(r.x+(r.width-240*k)/2,r.y+(r.height-130*k)/2);c.scale(k,k);
 if(kind==='paddle'){
  const t=now/1000,px=120+Math.sin(t*1.1)*46,bx=px+Math.sin(t*2.2)*30,by=96-Math.abs(Math.sin(t*2.6))*70;
  c.fillStyle='rgba(127,216,255,.25)';c.beginPath();c.arc(bx,by,11,0,Math.PI*2);c.fill();c.fillStyle='#FFFFFF';c.beginPath();c.arc(bx,by,6.5,0,Math.PI*2);c.fill();
  if(id==='default'){const g=c.createLinearGradient(0,104,0,118);g?.addColorStop(0,'#8EF0FF');g?.addColorStop(1,'#2FA8D8');c.fillStyle=g||'#4FE3FF';c.beginPath();c.roundRect(px-55,104,110,14,7);c.fill();}
  else paintPaddleSkin(c,id as Exclude<PaddleSkin,'default'>,px,104,110,14,now);
 }else{
  // A ball looping a figure-eight, so the trail curls behind it.
  const t=now/1000,x=120+Math.sin(t*1.6)*78,y=64+Math.sin(t*3.2)*30,vx=Math.cos(t*1.6)*1.6*78,vy=Math.cos(t*3.2)*3.2*30;
  const ball:SkinBall={x,y,vx,vy,radius:7,alive:true};
  if(id==='none'){c.fillStyle='#FFFFFF';c.beginPath();c.arc(x,y,7,0,Math.PI*2);c.fill();}
  else{paintSkinTrail(c,id as Exclude<TrailSkin,'none'>,[ball],40,now);paintSkinBalls(c,id as Exclude<TrailSkin,'none'>,[ball],true,now);}
 }
 c.restore();
}
function lookName(kind:SkinKind){return kind==='paddle'?'默认挡板':'无拖尾';}
export function drawCollection(c:CanvasRenderingContext2D,width:number,height:number,top:number,bottom:number,v:CollectionView,now:number,scrollY=0):{hits:CollectionHit[];maxScroll:number}{
 const hits:CollectionHit[]=[];const all=v.cards.length+1,L=collectionLayout(width,top,bottom,all);
 c.save();const bg=c.createLinearGradient(0,0,0,height);bg?.addColorStop(0,'#1A1050');bg?.addColorStop(1,'#060A24');c.fillStyle=bg||'#0B1240';c.fillRect(0,0,width,height);
 // Header: title, collected count, close.
 text(c,'球球幻装',L.tabs.x+2,top+22,width*.5,22,'#FFE27A',900);text(c,`百变幻装，闪耀全场！ · 已收集 ${v.collected}/${v.total}`,L.tabs.x+2,top+44,width*.6,11,'#A9C1DE',600);
 c.fillStyle='rgba(255,255,255,.1)';c.beginPath();c.arc(L.close.x+22,L.close.y+20,17,0,Math.PI*2);c.fill();text(c,'×',L.close.x+22,L.close.y+19,30,24,'#EAF6FF',700,'center');hits.push({rect:L.close,id:'close'});
 // Tabs.
 // 2.50: 拖尾特效 (the featured look) is the first tab.
 (['trail','paddle'] as const).forEach((kind,i)=>{const r=L.tab[i],on=v.tab===kind;c.fillStyle=on?'rgba(255,210,77,.2)':'rgba(255,255,255,.06)';rounded(c,r,12);c.fill();c.lineWidth=on?2:1;c.strokeStyle=on?'#FFD24D':'rgba(255,255,255,.16)';c.stroke();
  text(c,kind==='paddle'?'挡板皮肤':'炫彩拖尾',r.x+r.width/2,r.y+r.height/2,r.width-12,15,on?'#FFD24D':'#C9D6EE',900,'center');hits.push({rect:r,id:`tab:${kind}`});});
 // Cards (scrollable grid; the default look comes first).
 const maxScroll=Math.max(0,L.content-L.grid.height),dy=-Math.min(maxScroll,Math.max(0,scrollY));
 c.save();c.beginPath();c.rect(L.grid.x-4,L.grid.y-4,L.grid.width+8,L.grid.height+8);c.clip();
 L.cards.forEach((base,i)=>{const r={...base,y:base.y+dy};if(r.y+r.height<L.grid.y||r.y>L.grid.y+L.grid.height)return;
  const preview={x:r.x+8,y:r.y+8,width:r.width-16,height:r.height*.5};
  if(i===0){const id=v.tab==='paddle'?'default':'none',on=(v.tab==='paddle'?v.equippedPaddle:v.equippedTrail)===id;
   c.fillStyle='rgba(255,255,255,.06)';rounded(c,r,16);c.fill();c.lineWidth=on?2:1;c.strokeStyle=on?'#7FF5D6':'rgba(255,255,255,.18)';c.stroke();
   drawPreview(c,preview,v.tab,id,now);text(c,lookName(v.tab),r.x+12,preview.y+preview.height+18,r.width-24,15,'#FFFFFF',900);
   text(c,on?'✓ 使用中':'免费 · 点击使用',r.x+12,preview.y+preview.height+40,r.width-24,12,on?'#7FF5D6':'#A9C1DE',700);
   hits.push({rect:clipRect(r,L.grid),id:`card:${v.tab}:${id}`});return;}
  const s=v.cards[i-1],tier=RARITY[s.skin.rarity];
  const cg=c.createLinearGradient(0,r.y,0,r.y+r.height);cg?.addColorStop(0,tier.glow);cg?.addColorStop(1,'rgba(10,14,48,.9)');c.fillStyle=cg||tier.glow;rounded(c,r,16);c.fill();c.lineWidth=s.equipped?2.5:1.5;c.strokeStyle=s.equipped?'#7FF5D6':tier.color;c.stroke();
  drawPreview(c,preview,s.skin.kind,s.skin.id,now);
  // Rarity ribbon and equipped badge over the preview.
  c.font=`900 11px ${OCEAN.fonts.body}`;const rw=c.measureText(tier.name).width+14;c.fillStyle=tier.color;c.beginPath();c.roundRect(preview.x+6,preview.y+6,rw,18,9);c.fill();text(c,tier.name,preview.x+6+rw/2,preview.y+15,rw,11,'#14123A',900,'center');
  if(s.equipped){c.fillStyle='#2FC79A';c.beginPath();c.roundRect(preview.x+preview.width-52,preview.y+6,46,18,9);c.fill();text(c,'使用中',preview.x+preview.width-29,preview.y+15,44,11,'#FFFFFF',900,'center');}
  const ny=preview.y+preview.height+16;text(c,s.skin.name,r.x+12,ny,r.width-24,15,'#FFFFFF',900);
  const sy=ny+22,bw=r.width-24;
  if(s.owned){text(c,s.equipped?'✓ 已拥有 · 使用中':'✓ 已拥有 · 点击装备',r.x+12,sy,bw,12,'#7FF5D6',800);}
  else if(s.starsNeeded>0){drawIcon(c,'spark',r.x+19,sy,13,'#FFD24D');text(c,`★${s.skin.stars} 或无尽第 ${s.skin.stars} 阶段开放`,r.x+30,sy,bw-18,12,'#FFD98A',800);}
  else{drawGem(c,r.x+20,sy,15);text(c,s.missing?`${v.shards}/${s.price}`:`${s.price} 可兑换`,r.x+32,sy,bw-20,12,s.missing?'#EAF6FF':'#7FF5D6',800,'left',OCEAN.fonts.numbers);
   const by=sy+13;c.fillStyle='rgba(255,255,255,.12)';c.beginPath();c.roundRect(r.x+12,by,bw,6,3);c.fill();const p=Math.min(1,v.shards/s.price);if(p>0){c.fillStyle=s.missing?tier.color:'#7FF5D6';c.beginPath();c.roundRect(r.x+12,by,Math.max(6,bw*p),6,3);c.fill();}}
  if(s.trialHours>0&&!s.owned)text(c,`试用中 · 剩 ${s.trialHours} 小时`,r.x+12,r.y+r.height-12,bw,10,'#FFD98A',700);
  hits.push({rect:clipRect(r,L.grid),id:`card:${skinKey(s.skin.kind,s.skin.id)}`});
 });
 c.restore();
 // Wallet bar: shards, stars, and the voluntary shard video.
 const w=L.wallet;c.fillStyle='rgba(10,14,48,.92)';rounded(c,w,18);c.fill();c.lineWidth=1.5;c.strokeStyle='rgba(127,216,255,.6)';c.stroke();
 drawGem(c,w.x+28,w.y+w.height/2,30);text(c,String(v.shards),w.x+48,w.y+w.height/2-8,90,24,'#FFE27A',900,'left',OCEAN.fonts.numbers);text(c,`碎片 · ★${v.stars}`,w.x+48,w.y+w.height/2+14,110,11,'#A9C1DE',700);
 const btn={x:w.x+w.width*.44,y:w.y+12,width:w.width*.56-12,height:w.height-24};
 if(v.ads&&v.videosLeft>0){filmButton(c,btn,`看视频 +${v.videoReward} 碎片（剩${v.videosLeft}次）`);hits.push({rect:btn,id:'video'});}
 else text(c,v.ads?'今日视频碎片已领完，明天再来':'三星通关 · 无尽阶段 · 每日首局 都能得碎片',btn.x+btn.width,w.y+w.height/2,btn.width,11,'#A9C1DE',700,'right');
 c.restore();
 return {hits,maxScroll};
}
function clipRect(r:Rect,clip:Rect):Rect{const y=Math.max(r.y,clip.y),b=Math.min(r.y+r.height,clip.y+clip.height);return {x:r.x,y,width:r.width,height:Math.max(0,b-y)};}
/** Detail sheet over the hall: big preview, rarity, price and progress, and the actions that apply right now. */
export function drawSkinDetail(c:CanvasRenderingContext2D,width:number,height:number,top:number,bottom:number,s:SkinStatus,v:CollectionView,now:number):CollectionHit[]{
 const hits:CollectionHit[]=[],tier=RARITY[s.skin.rarity];c.save();c.fillStyle='rgba(3,5,12,.78)';c.fillRect(0,0,width,height);
 const w=Math.min(380,width-24),x=(width-w)/2,pad=16,inner=w-pad*2;
 const actions:{id:string;label:string;tone:'gold'|'ghost'|'mint'|'locked'|'film'}[]=[];
 // A running trial (video or 试用卡): say so, and let it be worn or taken off.
 if(!s.owned&&s.trialHours>0)actions.push(s.equipped?{id:'unequip',label:`试用中 · 剩 ${s.trialHours} 小时 · 点击卸下`,tone:'mint'}:{id:'equip',label:`装备（试用剩 ${s.trialHours} 小时）`,tone:'gold'});
 if(s.owned)actions.push(s.equipped?{id:'unequip',label:'使用中 · 点击卸下',tone:'mint'}:{id:'equip',label:'装备',tone:'gold'});
 else if(s.starsNeeded>0)actions.push({id:'locked',label:`再拿 ${s.starsNeeded} 星，或无尽到第 ${s.skin.stars} 阶段`,tone:'locked'});
 else if(s.missing===0)actions.push({id:'redeem',label:`兑换并装备（${s.price} 碎片）`,tone:'gold'});
 // Short of shards: the voluntary video when one is available, otherwise a plain note of what is missing.
 else actions.push(v.ads&&v.videosLeft>0?{id:'video',label:`看视频 +${v.videoReward} 碎片（还差 ${s.missing} 片）`,tone:'film'}:{id:'short',label:`还差 ${s.missing} 片碎片`,tone:'locked'});
 const cards=v.trialCards?.[s.skin.kind]??0;
 if(!s.owned&&s.trialHours===0&&cards>0)actions.push({id:'card',label:`使用${s.skin.kind==='paddle'?'挡板':'拖尾'}试用卡 · 免费 2 小时（剩 ${cards} 张）`,tone:'gold'});
 if(!s.owned&&s.starsNeeded===0&&s.trialHours===0&&v.ads&&v.trialsLeft>0)actions.push({id:'trial',label:'看视频免费试用 2 小时（今日 1 次）',tone:'film'});
 actions.push({id:'back',label:'返回球球幻装',tone:'ghost'});
 // The preview shrinks first on short screens so every button stays on screen.
 const fixed=pad+14+30+20+22+18+46+actions.length*52+pad,previewH=Math.max(64,Math.min(170,inner*.5,bottom-top-16-fixed)),h=fixed+previewH;
 const y=Math.max(top+8,top+(bottom-top-h)/2);
 c.fillStyle=tier.color;c.beginPath();c.roundRect(x,y+5,w,h,24);c.fill();const bg=c.createLinearGradient(0,y,0,y+h);bg?.addColorStop(0,'#2A2266');bg?.addColorStop(1,'#0E1236');c.fillStyle=bg||'#151A46';c.beginPath();c.roundRect(x,y,w,h,24);c.fill();
 let cy=y+pad;drawPreview(c,{x:x+pad,y:cy,width:inner,height:previewH},s.skin.kind,s.skin.id,now);cy+=previewH+14;
 c.font=`900 12px ${OCEAN.fonts.body}`;const rw=c.measureText(tier.name).width+16;c.fillStyle=tier.color;c.beginPath();c.roundRect(x+pad,cy+4,rw,22,11);c.fill();text(c,tier.name,x+pad+rw/2,cy+15,rw,12,'#14123A',900,'center');
 text(c,s.skin.name,x+pad+rw+10,cy+15,inner-rw-10,22,'#FFFFFF',900);cy+=30;
 text(c,`${s.skin.kind==='paddle'?'挡板皮肤':'炫彩拖尾'} · ${s.skin.desc}`,x+pad,cy+10,inner,12,'#C9D6EE',600);cy+=20;
 text(c,s.starsNeeded>0?`开放：★${s.skin.stars}（当前 ${v.stars}）或无尽第 ${s.skin.stars} 阶段（最佳 ${s.bestStage}）`:`★ 开放资格已达成（★${s.skin.stars} 或无尽第 ${s.skin.stars} 阶段）`,x+pad,cy+10,inner,12,s.starsNeeded>0?'#FFD98A':'#7FF5D6',700);cy+=22;
 // Price and progress.
 drawGem(c,x+pad+10,cy+10,20);text(c,s.owned?'已永久拥有':`${Math.min(v.shards,s.price)} / ${s.price} 碎片`,x+pad+26,cy+10,inner-30,14,s.owned?'#7FF5D6':'#FFE27A',900,'left',OCEAN.fonts.numbers);
 if(!s.owned){text(c,s.missing?`还差 ${s.missing} 片`:'可以兑换！',x+pad+inner,cy+10,inner*.5,12,s.missing?'#A9C1DE':'#7FF5D6',800,'right');
  c.fillStyle='rgba(255,255,255,.12)';c.beginPath();c.roundRect(x+pad,cy+24,inner,8,4);c.fill();const p=Math.min(1,v.shards/s.price);if(p>0){c.fillStyle=s.missing?tier.color:'#7FF5D6';c.beginPath();c.roundRect(x+pad,cy+24,Math.max(8,inner*p),8,4);c.fill();}}
 cy+=46;
 for(const a of actions){const r={x:x+pad,y:cy,width:inner,height:44};if(a.tone==='film')filmButton(c,r,a.label);else plainButton(c,r,a.label,a.tone);hits.push({rect:r,id:`detail:${a.id}`});cy+=52;}
 c.restore();return hits;
}
