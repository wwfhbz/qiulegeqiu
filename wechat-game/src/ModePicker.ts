import {OCEAN,levelBandColors} from '../../shared/VisualTheme';
import {canvasText,shardChip,isPressed} from '../../shared/CanvasUI';
import {drawIcon,type IconName} from '../../shared/Icons';
import {GAME_NAME,MINIGAME_VERSION} from '../../shared/Brand';
import type {Rect} from './Layout';

/**
 * Full-screen title page (mirrors src/style.css .title-screen): it covers the whole game until a mode is chosen.
 * `top` is the first row below the capsule menu, `bottom` the safe bottom edge; coordinates are CSS pixels.
 */
/** 健康游戏忠告 (the standard advisory text), two lines. */
export const HEALTH_ADVICE=['抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。','适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。'] as const;
export function modePickerLayout(width:number,height:number,top:number,bottom:number){
 const side=width<=360?12:18,w=Math.min(420,width-side*2),x=(width-w)/2,room=bottom-top;
 const tight=room<560,cardH=tight?80:92,gap=tight?12:14,toolH=38,logoH=tight?46:58,tagH=tight?0:22;
 const hero=Math.max(70,Math.min(width*.5,200,room*(tight?.2:.26)));
 const mapH=44,healthH=30,content=hero+logoH+tagH+cardH*2+gap+mapH+toolH+healthH+18;
 const free=Math.max(0,room-content),step=free/7;// space-evenly over the six gaps around five blocks + footer
 let y=top+step;
 const heroRect={x:(width-hero)/2,y,width:hero,height:hero};y+=hero+step;
 const logoY=y+logoH/2;y+=logoH;const tagY=y+tagH/2;y+=tagH+step;
 // 2.50: the featured 无尽 card is taller than 闯关 (together they keep the old height).
 const bigH=Math.round(cardH*1.2),smallH=cardH*2-bigH;
 const rows=[{x,y,width:w,height:bigH},{x,y:y+bigH+gap,width:w,height:smallH}];y+=cardH*2+gap+step;
 // Level map: single-level practice and the star total.
 const map={x,y,width:w,height:mapH};y+=mapH+step;
 // Three pills like the web title screen: 设置 · 皮肤 · 排行榜.
 const toolW=Math.min(108,(w-16)/3),tools=[0,1,2].map(i=>({x:width/2-toolW*1.5-8+i*(toolW+8),y,width:toolW,height:toolH}));y+=toolH+step;
 // Health advisory (健康游戏忠告) on the screen every session opens on.
 const healthY=y;y+=healthH;
 // The version footer only shows when it fits below the advisory (small phones drop it).
 // 福利 gift key at the top right (clear of the hero, which is centred).
 const welfare={x:width-side-52,y:top+4,width:52,height:56};
 // 2.46 游戏圈 at the top left, mirroring the gift: WeChat's native icon button sits on `club`, the label is drawn below.
 const club={x:side+6,y:top+10,width:40,height:40};
 return {hero:heroRect,logoY,tagY:tagH?tagY:undefined,rows,map,tools,healthY,welfare,club,footY:y+12<=bottom?Math.min(bottom-8,y+6):undefined,tight,compact:false};
}

/**
 * Result page after a finished run (mirrors .title-screen.result on the web): a score card with a gold medal,
 * the submit button, then the two mode cards (compact) to play again, and the leaderboard / share shortcuts.
 */
export function resultLayout(width:number,height:number,top:number,bottom:number,reward=false){
 const side=width<=360?12:18,w=Math.min(420,width-side*2),x=(width-w)/2,room=bottom-top;
 const tight=room<700,small=room<640;
 const base={pad:small?24:30,mode:22,title:small?24:28,label:small?0:16,score:small?38:tight?42:48,stats:small?44:52,submit:small?42:46,note:small?0:20,bottom:14};
 const box=(p:typeof base)=>p.pad+p.mode+6+p.title+4+p.label+p.score+8+p.stats+12+p.submit+p.note+p.bottom;
 const foot=small?0:18,scalable=box(base)+(small?28:32)+(small?58:tight?64:70)*2+(small?10:12)+(small?34:38);
 // Squeeze proportionally (down to 78%) when even the compact sizes do not fit the safe area.
 const fit=Math.min(1,Math.max(.78,(room-26-foot)/scalable));
 const parts=Object.fromEntries(Object.entries(base).map(([key,value])=>[key,Math.round(value*fit)])) as typeof base;
 const cardBox=box(parts);
 const cardH=Math.round((small?58:tight?64:70)*fit),gap=Math.round((small?10:12)*fit),toolH=Math.max(30,Math.round((small?34:38)*fit)),again=Math.round((small?28:32)*fit),medal=26;
 const rewardH=reward?Math.max(36,Math.round((small?40:44)*fit)):0,rewardGap=reward?Math.round(10*fit):0;
 const content=medal+cardBox+rewardH+rewardGap+again+cardH*2+gap+10+toolH+foot;
 const free=Math.max(0,room-content),step=free/5;
 let y=top+step+medal;
 const card={x,y,width:w,height:cardBox};let cy=y+parts.pad;
 const modeY=cy+parts.mode/2;cy+=parts.mode+6;const titleY=cy+parts.title/2;cy+=parts.title+4;const labelY=parts.label?cy+parts.label/2:undefined;cy+=parts.label;
 const scoreY=cy+parts.score/2;cy+=parts.score+8;const stats=[0,1,2].map(i=>{const sw=(w-28-16)/3;return {x:x+14+i*(sw+8),y:cy,width:sw,height:parts.stats};});cy+=parts.stats+12;
 const submit={x:x+14,y:cy,width:w-28,height:parts.submit};cy+=parts.submit;const noteY=parts.note?cy+parts.note/2+2:undefined;
 y+=cardBox+step;const rewardRect=reward?{x:x+14,y:y-step+rewardGap,width:w-28,height:rewardH}:undefined;if(reward)y+=rewardH+rewardGap;const againY=y+again/2+2;y+=again;
 const rows=[0,1].map(i=>({x,y:y+i*(cardH+gap),width:w,height:cardH}));y+=cardH*2+gap+step+10;// clear the cards' 6px bottom edge
 const toolW=Math.min(130,(w-12)/2),tools=[0,1].map(i=>({x:width/2+(i?6:-6-toolW),y,width:toolW,height:toolH}));y+=toolH+step;
 return {card,medalY:card.y,modeY,titleY,labelY,scoreY,scoreSize:parts.score,stats,submit,noteY,reward:rewardRect,againY,rows,tools,footY:small?undefined:Math.min(bottom-8,y+4),tight:true,compact:true};
}
export interface ResultView {mode:'campaign'|'endless';title:string;score:number;stats:[string,string][];submitLabel:string;note:string;canSubmit:boolean;
 /** Optional rewarded-video offer under the score card (double this run's shards, or the daily shard video). */
 reward?:string;
 /** 2.27: the nearest skin goal (shards still missing, or the stars / endless stage that open it). */
 goal?:string}

// Deterministic stars (fractions of the screen), so the page never flickers between frames.
const STARS=[[.12,.18,1.5],[.78,.12,1],[.64,.34,1.5],[.28,.46,1],[.88,.52,1],[.08,.72,1.5],[.46,.84,1],[.92,.88,1],[.36,.06,1],[.56,.62,1],[.18,.94,1],[.72,.76,1.5]];
/** 2.50: 无尽模式 is the featured mode: it comes first (and larger on the home picker). */
const CARDS=[
 {title:'无尽模式',desc:'砖墙不断下沉，坚持越久分越高',chips:['1 条命','无限阶段','全球排行榜'],recommend:true,icon:'infinity' as const,from:'#FF8CC6',mid:'#C25CFF',to:'#7A4BFF',edge:'#5A2AB8',go:'#A040FF'},
 {title:'闯关模式',desc:'两章 24 关逐关突破，失败了从本关接着打',chips:['每关 3 条命','24 关','72 星'],icon:'flag' as const,from:'#4FD8FF',mid:'#3A8CFF',to:'#4B5BFF',edge:'#2443B8',go:'#2D6BFF'},];

function backdrop(c:CanvasRenderingContext2D,width:number,height:number,now:number){
 // Deep-space gradient, soft nebula glows and fixed twinkling stars.
 const sky=c.createLinearGradient(0,0,0,height);sky?.addColorStop(0,'#0B1030');sky?.addColorStop(.55,'#070A1E');sky?.addColorStop(1,'#04060F');c.fillStyle=sky||'#070A1E';c.fillRect(0,0,width,height);
 const glow=(x:number,y:number,r:number,color:string)=>{const g=c.createRadialGradient?.(x,y,0,x,y,r);if(!g)return;g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);};
 glow(width*.2,height*.1,width*.6,'rgba(255,111,177,.18)');glow(width*.9,height*.3,width*.55,'rgba(79,227,255,.14)');glow(width*.5,height*1.02,width*.8,'rgba(122,92,255,.26)');
 c.fillStyle='#FFFFFF';for(const [sx,sy,r] of STARS){c.globalAlpha=.55+.45*Math.sin(now/700+sx*20);c.beginPath();c.arc(sx*width,sy*height,r,0,Math.PI*2);c.fill();}c.globalAlpha=1;
}
const gold=(c:CanvasRenderingContext2D,y0:number,y1:number)=>{const g=c.createLinearGradient(0,y0,0,y1);g?.addColorStop(0,'#FFFFFF');g?.addColorStop(.5,'#FFE27A');g?.addColorStop(1,'#FFB31F');return g||'#FFE27A';};
function goldButton(c:CanvasRenderingContext2D,r:Rect,radius=16,dim=false){
 c.globalAlpha=dim?.55:1;c.fillStyle='#C9770A';c.beginPath();c.roundRect(r.x,r.y+5,r.width,r.height,radius);c.fill();
 const g=c.createLinearGradient(0,r.y,0,r.y+r.height);g?.addColorStop(0,'#FFE27A');g?.addColorStop(1,'#FFB31F');c.fillStyle=g||'#FFD24D';c.beginPath();c.roundRect(r.x,r.y,r.width,r.height,radius);c.fill();c.globalAlpha=1;
}
function modeChip(c:CanvasRenderingContext2D,label:string,endless:boolean,cx:number,cy:number){
 c.font=`800 12px ${OCEAN.fonts.body}`;const w=c.measureText(label).width+26,g=c.createLinearGradient(cx-w/2,0,cx+w/2,0);g?.addColorStop(0,endless?'#FF8CC6':'#4FD8FF');g?.addColorStop(1,endless?'#7A4BFF':'#4B5BFF');
 c.fillStyle=g||(endless?'#C25CFF':'#3A8CFF');c.beginPath();c.roundRect(cx-w/2,cy-11,w,22,11);c.fill();c.fillStyle='#FFFFFF';c.textAlign='center';c.textBaseline='middle';c.fillText(label,cx,cy+.5);
}
function modeCards(c:CanvasRenderingContext2D,rows:Rect[],selected:number,tight:boolean,compact:boolean,badge:string,flatBackground=false){
 rows.forEach((rect,i)=>{const card=CARDS[i],rad=compact?18:20;
  // Only the home picker opts in: result cards and shared buttons retain their existing artwork.
  if(flatBackground){c.save();c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetX=0;c.shadowOffsetY=0;}
  if(!flatBackground){c.fillStyle=card.edge;c.beginPath();c.roundRect(rect.x,rect.y+6,rect.width,rect.height,rad);c.fill();}
  const fill=c.createLinearGradient(rect.x,rect.y,rect.x+rect.width,rect.y+rect.height);fill?.addColorStop(0,card.from);fill?.addColorStop(.55,card.mid);fill?.addColorStop(1,card.to);
  c.fillStyle=fill||card.mid;c.beginPath();c.roundRect(rect.x,rect.y,rect.width,rect.height,rad);c.fill();
  if(!flatBackground){const shine=c.createLinearGradient(0,rect.y,0,rect.y+rect.height*.5);shine?.addColorStop(0,'rgba(255,255,255,.24)');shine?.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=shine||'rgba(255,255,255,.1)';c.beginPath();c.roundRect(rect.x,rect.y,rect.width,rect.height,rad);c.fill();}
  const big=!compact&&i===0&&rows[1]&&rect.height>rows[1].height;
  const icon=compact?Math.min(44,rect.height-16):big?(tight?54:62):tight?42:50,ix=rect.x+14,iy=rect.y+(rect.height-icon)/2;c.fillStyle='rgba(255,255,255,.22)';c.beginPath();c.roundRect(ix,iy,icon,icon,compact?14:16);c.fill();drawIcon(c,card.icon,ix+icon/2,iy+icon/2,icon*.56,'#FFFFFF');
  const go=compact||tight?32:38,gx=rect.x+rect.width-14-go,gy=rect.y+(rect.height-go)/2;c.fillStyle='rgba(0,0,0,.18)';c.beginPath();c.arc(gx+go/2,gy+go/2+3,go/2,0,Math.PI*2);c.fill();c.fillStyle='#FFFFFF';c.beginPath();c.arc(gx+go/2,gy+go/2,go/2,0,Math.PI*2);c.fill();drawIcon(c,'play',gx+go/2+1,gy+go/2,go*.48,card.go);
  const tx=ix+icon+12,tw=gx-tx-8,titleY=rect.y+rect.height*(compact?.36:.28);
  c.font=`900 ${compact?19:big?(tight?22:26):tight?18:20}px ${OCEAN.fonts.body}`;c.textAlign='left';c.textBaseline='middle';c.fillStyle='rgba(0,0,0,.18)';c.fillText(card.title,tx,titleY+2,tw);c.fillStyle='#FFFFFF';c.fillText(card.title,tx,titleY,tw);
  // 2.50: a gold 「推荐」 tag right after the featured mode's title.
  if('recommend' in card&&card.recommend){const tW=Math.min(c.measureText(card.title).width,tw),fs=compact?10:big?13:11;c.font=`900 ${fs}px ${OCEAN.fonts.body}`;const pw=c.measureText('推荐').width+14,ph=fs+8,px=tx+tW+8,py=titleY-ph/2;
   if(px+pw<=tx+tw){const pg=c.createLinearGradient(0,py,0,py+ph);pg?.addColorStop(0,'#FFE27A');pg?.addColorStop(1,'#FFB31F');c.fillStyle=pg||'#FFD24D';c.beginPath();c.roundRect(px,py,pw,ph,ph/2);c.fill();c.fillStyle='#5A2C00';c.textAlign='center';c.textBaseline='middle';c.fillText('推荐',px+pw/2,titleY+.5);c.textAlign='left';}}
  canvasText(c,card.desc,tx,rect.y+rect.height*(compact?.68:.53),tw,tight||compact?11:12,'rgba(255,255,255,.92)');
  if(!compact){let cx2=tx;const chipY=rect.y+rect.height*.78;c.font=`700 ${tight?10:11}px ${OCEAN.fonts.body}`;
   for(const chip of card.chips){const cw=c.measureText(chip).width+14;if(cx2+cw>tx+tw)break;c.fillStyle='rgba(0,0,0,.18)';c.beginPath();c.roundRect(cx2,chipY-9,cw,18,9);c.fill();c.fillStyle='#FFFFFF';c.textAlign='center';c.fillText(chip,cx2+cw/2,chipY,cw);cx2+=cw+5;}}
  if(i===selected){c.font=`800 11px ${OCEAN.fonts.body}`;const lw=c.measureText(badge).width+18,lx=rect.x+rect.width-14-lw,ly=rect.y-9;
   c.fillStyle='#C9770A';c.beginPath();c.roundRect(lx,ly+2,lw,20,10);c.fill();const lg=c.createLinearGradient(0,ly,0,ly+20);lg?.addColorStop(0,'#FFE27A');lg?.addColorStop(1,'#FFB31F');c.fillStyle=lg||'#FFD24D';c.beginPath();c.roundRect(lx,ly,lw,20,10);c.fill();
   c.fillStyle='#5A2C00';c.textAlign='center';c.textBaseline='middle';c.fillText(badge,lx+lw/2,ly+10);}
  if(flatBackground)c.restore();
 });
}
/**
 * 2.34 tool keys (picker 设置/收藏馆/排行榜, result 排行榜/分享): deep-violet candy pills with a 3D edge and gloss,
 * a round coloured badge holding the icon, and a bold label. They sink while pressed.
 */
function pillTools(c:CanvasRenderingContext2D,rects:Rect[],items:{label:string;icon:IconName;color:string;badge?:readonly [string,string]}[]){
 rects.forEach((rect,i)=>{const item=items[i];if(!item)return;const down=isPressed(rect),lift=down?1:4,y=rect.y+(down?3:0),h=rect.height-4,r=h/2;
  c.save();c.fillStyle='#16123F';c.beginPath();c.roundRect(rect.x,rect.y+lift,rect.width,rect.height-lift,r);c.fill();
  const g=c.createLinearGradient(0,y,0,y+h);g?.addColorStop(0,'#4A4296');g?.addColorStop(1,'#2A2468');c.fillStyle=g||'#352E7E';c.beginPath();c.roundRect(rect.x,y,rect.width,h,r);c.fill();
  c.strokeStyle='rgba(255,255,255,.18)';c.lineWidth=1;c.stroke();c.globalAlpha=.45;c.strokeStyle='#FFFFFF';c.lineWidth=1.5;c.beginPath();c.moveTo(rect.x+r,y+1.5);c.lineTo(rect.x+rect.width-r,y+1.5);c.stroke();c.globalAlpha=1;
  c.font=`800 14px ${OCEAN.fonts.body}`;const bs=Math.min(26,h-10),lw=Math.min(c.measureText(item.label).width,rect.width-bs-22),total=bs+6+lw,sx=rect.x+(rect.width-total)/2,cy=y+h/2;
  const [b0,b1]=item.badge??[item.color,item.color],bg=c.createLinearGradient(0,cy-bs/2,0,cy+bs/2);bg?.addColorStop(0,b0);bg?.addColorStop(1,b1);
  c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.arc(sx+bs/2,cy+1.5,bs/2,0,Math.PI*2);c.fill();c.fillStyle=bg||b1;c.beginPath();c.arc(sx+bs/2,cy,bs/2,0,Math.PI*2);c.fill();
  drawIcon(c,item.icon,sx+bs/2,cy,bs*.62,'#FFFFFF');
  c.fillStyle='#FFFFFF';c.textAlign='left';c.textBaseline='middle';c.fillText(item.label,sx+bs+6,cy+1,lw);c.restore();});
}
const BADGE={gold:['#FFE27A','#F29A12'],pink:['#FF9BCB','#E0458F'],sky:['#8EE6FF','#2F8CF0'],mint:['#7FF5D6','#16A57F'],slate:['#8A93C8','#4E5799']} as const;

export function drawResultPage(c:CanvasRenderingContext2D,width:number,height:number,v:ReturnType<typeof resultLayout>,view:ResultView,now=0){
 c.save();backdrop(c,width,height,now);
 const k=v.card,cx=width/2,endless=view.mode==='endless';
 // Score card: frosted panel with a warm glow at the top.
 c.fillStyle='rgba(255,255,255,.06)';c.strokeStyle='rgba(255,255,255,.12)';c.lineWidth=1;c.beginPath();c.roundRect(k.x,k.y,k.width,k.height,24);c.fill();c.stroke();
 const warm=c.createRadialGradient?.(cx,k.y,0,cx,k.y,k.width*.6);if(warm){warm.addColorStop(0,'rgba(255,190,60,.16)');warm.addColorStop(1,'rgba(255,190,60,0)');c.fillStyle=warm;c.beginPath();c.roundRect(k.x,k.y,k.width,k.height,24);c.fill();}
 // Gold medal straddling the top edge.
 const mr=27;c.fillStyle='#C9770A';c.beginPath();c.arc(cx,v.medalY+4,mr,0,Math.PI*2);c.fill();const mg=c.createLinearGradient(0,v.medalY-mr,0,v.medalY+mr);mg?.addColorStop(0,'#FFE27A');mg?.addColorStop(1,'#FFB31F');c.fillStyle=mg||'#FFD24D';c.beginPath();c.arc(cx,v.medalY,mr,0,Math.PI*2);c.fill();drawIcon(c,'trophy',cx,v.medalY,28,'#6A3A00');
 modeChip(c,endless?'无尽模式':'闯关模式',endless,cx,v.modeY);
 c.font=`900 ${v.scoreSize>40?24:21}px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='rgba(0,0,0,.25)';c.fillText(view.title,cx,v.titleY+2,k.width-40);c.fillStyle='#FFFFFF';c.fillText(view.title,cx,v.titleY,k.width-40);
 if(v.labelY!==undefined)canvasText(c,'本次总分',cx,v.labelY,k.width-40,12,'#A9C1DE','center');
 const score=view.score.toLocaleString('zh-CN');c.font=`900 ${v.scoreSize}px ${OCEAN.fonts.numbers}`;c.fillStyle='rgba(140,60,0,.7)';c.fillText(score,cx,v.scoreY+3,k.width-32);c.fillStyle=gold(c,v.scoreY-v.scoreSize/2,v.scoreY+v.scoreSize/2);c.fillText(score,cx,v.scoreY,k.width-32);
 v.stats.forEach((r,i)=>{const [label,value]=view.stats[i]??['',''];c.fillStyle='rgba(0,0,0,.22)';c.beginPath();c.roundRect(r.x,r.y,r.width,r.height,12);c.fill();
  canvasText(c,label,r.x+r.width/2,r.y+r.height*.32,r.width-8,11,'#8FA6C8','center');c.font=`800 15px ${OCEAN.fonts.body}`;c.fillStyle='#FFFFFF';c.textAlign='center';c.textBaseline='middle';c.fillText(value,r.x+r.width/2,r.y+r.height*.68,r.width-8);});
 goldButton(c,v.submit,16,!view.canSubmit);c.globalAlpha=view.canSubmit?1:.7;c.font=`900 16px ${OCEAN.fonts.body}`;const sw=c.measureText(view.submitLabel).width,sx=cx-(sw+26)/2;drawIcon(c,'trophy',sx+10,v.submit.y+v.submit.height/2,20,'#5A2C00');c.fillStyle='#5A2C00';c.textAlign='left';c.textBaseline='middle';c.fillText(view.submitLabel,sx+26,v.submit.y+v.submit.height/2);c.globalAlpha=1;
 if(v.noteY!==undefined&&view.note)canvasText(c,view.note,cx,v.noteY,k.width-32,11,'#7E93B5','center');
 // Rewarded offer under the card: a gold film button (double this run's shards, or the daily shard video).
 if(v.reward&&view.reward){const r=v.reward;goldButton(c,r,r.height/2,false);c.font=`800 15px ${OCEAN.fonts.body}`;const tw=Math.min(c.measureText(view.reward).width,r.width-64),tx=cx-(tw+28)/2;drawIcon(c,'film',tx+10,r.y+r.height/2,20,'#5A2C00');c.fillStyle='#5A2C00';c.textAlign='left';c.textBaseline='middle';c.fillText(view.reward,tx+28,r.y+r.height/2,r.width-64);}
 c.font=`${view.goal?800:700} 13px ${OCEAN.fonts.body}`;c.fillStyle=view.goal?'#FFD98A':'#A9C1DE';c.textAlign='center';c.textBaseline='middle';c.fillText(view.goal?`目标：${view.goal}`:'再来一局 · 选择模式',cx,v.againY,width-40);
 modeCards(c,v.rows,endless?0:1,true,true,'刚刚玩过');
 pillTools(c,v.tools,[{label:'回到主界面',icon:'menu',color:'#8EE6FF',badge:BADGE.sky},{label:'分享给好友',icon:'share',color:'#EAF6FF',badge:BADGE.mint}]);
 if(v.footY!==undefined)canvasText(c,`${GAME_NAME} · V${MINIGAME_VERSION}`,cx,v.footY,width-40,11,OCEAN.colors.muted,'center');
 c.restore();
}

export function drawModePicker(c:CanvasRenderingContext2D,width:number,height:number,v:ReturnType<typeof modePickerLayout>,selected:number,muted:boolean,now=0,stars='0/36',shards=0,welfareDot=false,netStatus='',club=false){
 c.save();backdrop(c,width,height,now);
 // Hero: a little arena with a brick dome, a bouncing ball, a sliding paddle and an orbiting spark.
 const h=v.hero,cx=h.x+h.width/2,cy=h.y+h.height/2,r=h.width/2;
 const inner=c.createRadialGradient?.(cx,cy-r*.2,0,cx,cy,r);inner?.addColorStop(0,'rgba(30,50,110,.6)');inner?.addColorStop(1,'rgba(6,10,28,.95)');
 c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.fillStyle=inner||'#0B1224';c.fill();
 c.strokeStyle='rgba(79,227,255,.25)';c.lineWidth=8;c.stroke();c.strokeStyle='rgba(120,220,255,.85)';c.lineWidth=2;c.stroke();
 c.setLineDash?.([3,4]);c.strokeStyle='rgba(255,210,77,.35)';c.lineWidth=1;c.beginPath();c.arc(cx,cy,r*1.14,0,Math.PI*2);c.stroke();c.setLineDash?.([]);
 const orbit=now/9000*Math.PI*2-Math.PI/2;c.fillStyle='#FFD24D';c.beginPath();c.arc(cx+Math.cos(orbit)*r*1.14,cy+Math.sin(orbit)*r*1.14,4,0,Math.PI*2);c.fill();
 const bands=levelBandColors(1),cell=r*.15,step=cell*1.2;
 [3,5,7,7,7,5].forEach((n,row)=>{c.fillStyle=bands[row];for(let i=0;i<n;i++){const bx=cx+(i-(n-1)/2)*step-cell/2,by=h.y+h.height*.15+row*step;c.beginPath();c.roundRect(bx,by,cell,cell,2);c.fill();}});
 const t=(Math.sin(now/2400*Math.PI*2)+1)/2,px=cx+(t-.5)*r*.6;
 c.fillStyle='#8EE6FF';c.beginPath();c.roundRect(px-r*.3,cy+r*.6,r*.6,Math.max(3,r*.08),3);c.fill();
 const bt=(now%2400)/2400,bx=cx+(bt-.5)*r*.8,by=cy+r*.55-Math.abs(Math.sin(bt*Math.PI*2))*r*.1;
 c.fillStyle='rgba(79,227,255,.35)';c.beginPath();c.arc(bx,by,r*.1,0,Math.PI*2);c.fill();c.fillStyle='#FFFFFF';c.beginPath();c.arc(bx,by,r*.055,0,Math.PI*2);c.fill();

 // Logo: chunky gold lettering with a brown drop edge (no shadowBlur: it is costly every frame).
 const size=v.tight?36:46;c.font=`900 ${size}px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';
 const name=GAME_NAME,spaced=c as CanvasRenderingContext2D&{letterSpacing?:string};spaced.letterSpacing=`${Math.round(size*.12)}px`;c.fillStyle='rgba(140,60,0,.75)';c.fillText(name,width/2,v.logoY+3,width-32);
 const gold=c.createLinearGradient(0,v.logoY-size/2,0,v.logoY+size/2);gold?.addColorStop(0,'#FFFFFF');gold?.addColorStop(.55,'#FFE27A');gold?.addColorStop(1,'#FFB31F');c.fillStyle=gold||'#FFE27A';c.fillText(name,width/2,v.logoY,width-32);spaced.letterSpacing='0px';
 if(v.tagY!==undefined)canvasText(c,'圆形弹球 · 击碎星际砖墙',width/2,v.tagY,width-40,13,'#A9C1DE','center');

 modeCards(c,v.rows,selected,v.tight,false,'上次玩过',true);
 // Level map: gold-edged wide button with the star total.
 {const m=v.map;const g=c.createLinearGradient(0,m.y,0,m.y+m.height);g?.addColorStop(0,'rgba(255,210,77,.18)');g?.addColorStop(1,'rgba(255,210,77,.05)');c.fillStyle=g||'rgba(255,210,77,.1)';c.strokeStyle='rgba(255,210,77,.6)';c.lineWidth=1.2;c.beginPath();c.roundRect(m.x,m.y,m.width,m.height,16);c.fill();c.stroke();
  c.font=`900 19px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#FFD24D';c.fillText('★',m.x+26,m.y+m.height/2+1);
  c.font=`800 15px ${OCEAN.fonts.body}`;c.textAlign='left';c.fillStyle='#FFE9A8';c.fillText('关卡地图 · 选关刷星',m.x+44,m.y+m.height/2+1,m.width-130);
  c.font=`800 13px ${OCEAN.fonts.body}`;const sw=c.measureText(stars).width+20;c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.roundRect(m.x+m.width-sw-12,m.y+m.height/2-11,sw,22,11);c.fill();c.fillStyle='#FFD24D';c.textAlign='center';c.fillText(stars,m.x+m.width-12-sw/2,m.y+m.height/2+1);}
 void muted;pillTools(c,v.tools,[{label:'设置',icon:'gear',color:'#8A93C8',badge:BADGE.slate},{label:'收藏馆',icon:'hanger',color:'#FF8CC6',badge:BADGE.pink},{label:'排行榜',icon:'trophy',color:'#FFD24D',badge:BADGE.gold}]);
 // Shard count on the 皮肤 key, always in sight.
 const skin=v.tools[1];if(skin)shardChip(c,skin.x+skin.width-10,skin.y-4,shards,18);
 drawGift(c,v.welfare,welfareDot,now);
 if(club)canvasText(c,'游戏圈',v.club.x+v.club.width/2,v.club.y+v.club.height+14,64,13,'#BFEFD9','center');
 HEALTH_ADVICE.forEach((line,i)=>canvasText(c,line,width/2,v.healthY+7+i*14,width-32,10,'rgba(200,210,235,.62)','center'));
 // 2.29: the footer says whether progress is backed up (online) or kept on this phone only.
 if(v.footY!==undefined)canvasText(c,`${netStatus||'每局结束后可重新选择模式'} · V${MINIGAME_VERSION}`,width/2,v.footY,width-40,11,netStatus.startsWith('已联网')?'#7FF5D6':OCEAN.colors.muted,'center');
 c.restore();
}

export interface ReviveView {score:number;left:number;max:number;endless:boolean;
 /** 2.23: revive cards in stock (a no-ad button), and whether a rewarded video can be offered. */
 cards?:number;ads?:boolean}
/** Revive card over the dimmed game: glowing heart, score, a gold "watch video" button and a quiet "give up". */
export function drawReviveCard(c:CanvasRenderingContext2D,width:number,height:number,view:ReviveView,now=0){
 c.save();c.fillStyle='rgba(3,5,12,.78)';c.fillRect(0,0,width,height);
 const withCard=(view.cards??0)>0,withAd=view.ads!==false,extra=(withCard?58:0)-(withAd?0:58),w=Math.min(340,width-40),h=372+extra,x=(width-w)/2,y=Math.max(40,(height-h)/2-20),cx=width/2;
 c.fillStyle='#5A2AB8';c.beginPath();c.roundRect(x,y+6,w,h,26);c.fill();
 const bg=c.createLinearGradient(0,y,0,y+h);bg?.addColorStop(0,'#2A2266');bg?.addColorStop(.6,'#151A46');bg?.addColorStop(1,'#0E1236');c.fillStyle=bg||'#151A46';c.beginPath();c.roundRect(x,y,w,h,26);c.fill();
 c.strokeStyle='rgba(255,255,255,.14)';c.lineWidth=1;c.stroke();
 // Heart that gently beats.
 const beat=1+Math.sin(now/260)*.06,hr=24*beat,hy=y+48;c.fillStyle='rgba(255,94,138,.25)';c.beginPath();c.arc(cx,hy,hr*1.7,0,Math.PI*2);c.fill();
 c.fillStyle='#FF5E8A';c.beginPath();c.moveTo(cx,hy+hr*.9);c.bezierCurveTo(cx-hr*1.5,hy-hr*.1,cx-hr*.7,hy-hr*1.15,cx,hy-hr*.35);c.bezierCurveTo(cx+hr*.7,hy-hr*1.15,cx+hr*1.5,hy-hr*.1,cx,hy+hr*.9);c.fill();
 c.fillStyle='rgba(255,255,255,.55)';c.beginPath();c.ellipse(cx-hr*.45,hy-hr*.35,hr*.18,hr*.12,-.6,0,Math.PI*2);c.fill();
 c.font=`900 24px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#FFFFFF';c.fillText('生命耗尽',cx,y+98,w-32);
 canvasText(c,withAd?'看完一段视频，+1 条命继续本局':'使用复活卡，+1 条命继续本局',cx,y+126,w-32,13,'#C9D6EE','center');
 canvasText(c,view.endless?'并一次清掉最底部 20 行砖':'下一球随机送：×3球 / 闪电 / 火球 / 穿透',cx,y+146,w-32,12,view.endless?'#8FA6C8':'#FFD98A','center');
 const sy=y+176;canvasText(c,'本局得分',cx,sy,w-32,12,'#A9C1DE','center');
 const score=view.score.toLocaleString('zh-CN');c.font=`900 34px ${OCEAN.fonts.numbers}`;c.fillStyle='rgba(140,60,0,.7)';c.fillText(score,cx,sy+30,w-32);
 const gold=c.createLinearGradient(0,sy+14,0,sy+46);gold?.addColorStop(0,'#FFFFFF');gold?.addColorStop(.5,'#FFE27A');gold?.addColorStop(1,'#FFB31F');c.fillStyle=gold||'#FFE27A';c.fillText(score,cx,sy+28,w-32);
 const skip={x:x+20,y:y+h-48,width:w-40,height:34};let top=skip.y-58;
 const watch=withAd?{x:x+20,y:top,width:w-40,height:50}:undefined;if(watch)top-=58;
 const card=withCard?{x:x+20,y:top,width:w-40,height:50}:undefined;
 if(card){c.fillStyle='rgba(47,199,154,.35)';c.beginPath();c.roundRect(card.x,card.y+5,card.width,card.height,18);c.fill();
  const g1=c.createLinearGradient(0,card.y,0,card.y+card.height);g1?.addColorStop(0,'#9FF7DF');g1?.addColorStop(1,'#2FC79A');c.fillStyle=g1||'#2FC79A';c.beginPath();c.roundRect(card.x,card.y,card.width,card.height,18);c.fill();
  canvasText(c,`使用复活卡（剩 ${view.cards}）`,cx,card.y+card.height/2,card.width-24,17,'#063A2C','center');}
 if(watch){c.fillStyle='#C9770A';c.beginPath();c.roundRect(watch.x,watch.y+5,watch.width,watch.height,18);c.fill();
  const g2=c.createLinearGradient(0,watch.y,0,watch.y+watch.height);g2?.addColorStop(0,'#FFE27A');g2?.addColorStop(1,'#FFB31F');c.fillStyle=g2||'#FFD24D';c.beginPath();c.roundRect(watch.x,watch.y,watch.width,watch.height,18);c.fill();
  // 2.27: the button names both rewards, not just the extra life.
  const my=watch.y+watch.height/2-7;c.font=`900 17px ${OCEAN.fonts.body}`;const label='看视频复活',lw=c.measureText(label).width,lx=cx-(lw+30)/2;drawIcon(c,'film',lx+11,my,22,'#5A2C00');c.fillStyle='#5A2C00';c.textAlign='left';c.textBaseline='middle';c.fillText(label,lx+30,my);
  canvasText(c,view.endless?'+1 条命 · 清掉底部 20 行':'+1 条命 · 下一球送特效',cx,watch.y+watch.height/2+12,watch.width-24,11,'#7A4A00','center');}
 canvasText(c,`还可复活 ${view.left} 次（每局 ${view.max} 次）· 复活后照常上榜`,cx,(card??watch??skip).y-14,w-28,11,'#7E93B5','center');
 canvasText(c,'放弃，查看结算',cx,skip.y+skip.height/2,w-40,13,'#8FA6C8','center');
 c.restore();return {watch,card,skip};
}

export interface MapView {readonly names:readonly string[];readonly stars:readonly number[];readonly open:readonly boolean[];readonly boss:readonly boolean[];readonly total:number;readonly max:number;/** 2.33: chapter shown (0-based), twelve levels each. */readonly page?:number;readonly chapters?:readonly string[]}
/** Levels per map page (one chapter). */
export const MAP_PAGE=12;
/**
 * Level map (mirrors .level-map on the web): one chapter of twelve nodes on a winding path, three per row, each with
 * its best stars, and chapter tabs. Returns the node rectangles (index = level - 1; other chapters' levels have none),
 * the tab rectangles and the close button.
 */
export function drawLevelMap(c:CanvasRenderingContext2D,width:number,height:number,top:number,bottom:number,view:MapView,now=0){
 c.save();backdrop(c,width,height,now);
 const side=width<=360?10:16,w=Math.min(420,width-side*2),x=(width-w)/2,pad=12,head=54,chapters=view.chapters??[],sub=chapters.length>1?58:22,pages=Math.max(1,Math.ceil(view.names.length/MAP_PAGE)),page=Math.max(0,Math.min(pages-1,view.page??0)),first=page*MAP_PAGE;
 const rows=4,cellW=(w-pad*2)/3,cellH=Math.max(78,Math.min(104,(bottom-top-head-sub-40)/rows)),h=head+sub+rows*cellH+pad*2,y=Math.max(top+4,top+(bottom-top-h)/2);
 c.fillStyle='#5A2AB8';c.beginPath();c.roundRect(x,y+6,w,h,24);c.fill();
 const bg=c.createLinearGradient(0,y,0,y+h);bg?.addColorStop(0,'#2A2266');bg?.addColorStop(.6,'#151A46');bg?.addColorStop(1,'#0E1236');c.fillStyle=bg||'#151A46';c.beginPath();c.roundRect(x,y,w,h,24);c.fill();c.strokeStyle='rgba(255,255,255,.14)';c.lineWidth=1;c.stroke();
 c.font=`900 21px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#FFFFFF';c.fillText('关卡地图',width/2-34,y+30);
 const total=`★ ${view.total}/${view.max}`;c.font=`800 13px ${OCEAN.fonts.body}`;const tw=c.measureText(total).width+18;c.fillStyle='rgba(255,210,77,.16)';c.beginPath();c.roundRect(width/2+18,y+19,tw,22,11);c.fill();c.fillStyle='#FFD24D';c.fillText(total,width/2+18+tw/2,y+30);
 const close={x:x+w-44,y:y+12,width:34,height:34};c.fillStyle='#9E1F33';c.beginPath();c.arc(close.x+17,close.y+19,16,0,Math.PI*2);c.fill();c.fillStyle='#E8384F';c.beginPath();c.arc(close.x+17,close.y+17,16,0,Math.PI*2);c.fill();
 c.strokeStyle='#FFFFFF';c.lineWidth=3;c.lineCap='round';c.beginPath();c.moveTo(close.x+11,close.y+11);c.lineTo(close.x+23,close.y+23);c.moveTo(close.x+23,close.y+11);c.lineTo(close.x+11,close.y+23);c.stroke();c.lineCap='butt';
 canvasText(c,'进度自动保存 · 不丢命★★★ · 丢1命★★ · 通关★',width/2,y+head+4,w-24,11,'#8FA6C8','center');
 // Chapter tabs: a locked chapter is dimmed (its first level is not open yet) but can still be browsed.
 const tabs:Rect[]=[];if(chapters.length>1){const tw2=(w-pad*2-8*(chapters.length-1))/chapters.length;chapters.forEach((label,i)=>{const r={x:x+pad+i*(tw2+8),y:y+head+20,width:tw2,height:30},on=i===page,locked=!view.open[i*MAP_PAGE];tabs.push(r);
  c.fillStyle=on?'#FFD24D':'rgba(255,255,255,.08)';c.beginPath();c.roundRect(r.x,r.y,r.width,r.height,15);c.fill();if(!on){c.strokeStyle='rgba(255,255,255,.16)';c.lineWidth=1;c.stroke();}
  const got=view.stars.slice(i*MAP_PAGE,(i+1)*MAP_PAGE).reduce((a,b)=>a+b,0);canvasText(c,locked?`${label} · 未解锁`:`${label}  ★${got}/${MAP_PAGE*3}`,r.x+r.width/2,r.y+r.height/2,r.width-10,12,on?'#5A2C00':locked?'#7E93B5':'#EAF6FF','center');});}
 const nodes:Rect[]=[],centres:[number,number][]=[],shown=Math.max(0,Math.min(MAP_PAGE,view.names.length-first));
 for(let k0=0;k0<shown;k0++){const row=Math.floor(k0/3),k=k0%3,col=row%2?2-k:k;const r={x:x+pad+col*cellW+4,y:y+head+sub+pad+row*cellH,width:cellW-8,height:cellH-8};nodes[first+k0]=r;centres.push([r.x+r.width/2,r.y+24]);}
 // Path: dotted gold line through the node centres in level order.
 c.setLineDash?.([4,6]);c.strokeStyle='rgba(255,210,77,.4)';c.lineWidth=2.5;c.beginPath();centres.forEach(([px,py],i)=>{if(i)c.lineTo(px,py);else c.moveTo(px,py);});c.stroke();c.setLineDash?.([]);
 nodes.forEach((r,i)=>{if(!r)return;const k0=i-first;const open=view.open[i],stars=view.stars[i],boss=view.boss[i],[cx,cy]=centres[k0];
  c.globalAlpha=open?1:.45;c.fillStyle=stars===3?'rgba(255,210,77,.12)':'rgba(255,255,255,.06)';c.strokeStyle=stars===3?'rgba(255,210,77,.6)':'rgba(255,255,255,.14)';c.lineWidth=1;c.beginPath();c.roundRect(r.x,r.y,r.width,r.height,16);c.fill();c.stroke();
  c.fillStyle=open?(boss?'#A82A66':'#C9770A'):'rgba(0,0,0,.3)';c.beginPath();c.arc(cx,cy+3,18,0,Math.PI*2);c.fill();
  const g=c.createLinearGradient(0,cy-18,0,cy+18);if(open){g?.addColorStop(0,boss?'#FF8CC6':'#FFE27A');g?.addColorStop(1,boss?'#E0458F':'#FFB31F');}c.fillStyle=open?(g||'#FFD24D'):'rgba(255,255,255,.14)';c.beginPath();c.arc(cx,cy,18,0,Math.PI*2);c.fill();
  c.font=`900 ${open?17:13}px ${OCEAN.fonts.body}`;c.fillStyle=open?(boss?'#FFFFFF':'#5A2C00'):'#C9D6EE';c.fillText(open?String(i+1):'锁',cx,cy+1);
  if(boss){c.font=`900 9px ${OCEAN.fonts.body}`;c.fillStyle='#FF8CC6';c.textAlign='right';c.fillText('BOSS',r.x+r.width-6,r.y+10);c.textAlign='center';}
  c.font=`800 12px ${OCEAN.fonts.body}`;c.fillStyle='#EAF6FF';c.fillText(view.names[i],cx,r.y+r.height-28,r.width-8);
  // Earned stars gold, missing ones grey (the hollow ☆ glyph is too close to ★ in some phone fonts).
  c.font=`700 14px ${OCEAN.fonts.body}`;for(let k=0;k<3;k++){c.fillStyle=k<stars?'#FFD24D':'rgba(255,255,255,.2)';c.fillText('★',cx+(k-1)*16,r.y+r.height-11);}c.globalAlpha=1;});
 c.restore();
 return {nodes,close,tabs,page};
}

/** The picker's 福利 key: a gift box that bobs gently, with a red dot while a reward is waiting. */
function drawGift(c:CanvasRenderingContext2D,r:{x:number;y:number;width:number;height:number},dot:boolean,now:number){
 c.save();const cx=r.x+r.width/2,bob=dot?Math.sin(now/260)*2:0,by=r.y+20+bob;
 // 2.28: with something to claim the gift glows and gives a little shake every 3.2s (the sign-in no longer pops up by itself).
 if(dot){const pulse=.5+.5*Math.sin(now/300),halo=c.createRadialGradient(cx,by,4,cx,by,30);halo?.addColorStop(0,`rgba(255,210,77,${.35+.25*pulse})`);halo?.addColorStop(1,'rgba(255,210,77,0)');
  c.fillStyle=halo||'rgba(255,210,77,.3)';c.beginPath();c.arc(cx,by,30,0,Math.PI*2);c.fill();
  const t=now%3200,wig=t<640?Math.sin(t/640*Math.PI*4)*.24*(1-t/640):0;c.translate(cx,by+16);c.rotate(wig);c.translate(-cx,-(by+16));
  c.fillStyle='#FFF4C2';for(let k=0;k<3;k++){const a=now/700+k*2.1,sx=cx+Math.cos(a)*24,sy=by+Math.sin(a)*18;c.globalAlpha=.5+.5*Math.sin(now/200+k);c.beginPath();c.arc(sx,sy,1.6,0,Math.PI*2);c.fill();}c.globalAlpha=1;}
 const g=c.createLinearGradient(0,by-12,0,by+14);g?.addColorStop(0,'#FF8CC6');g?.addColorStop(1,'#E0458F');
 c.fillStyle=g||'#FF6FB1';c.beginPath();c.roundRect(cx-15,by-4,30,20,5);c.fill();c.fillStyle='#FF6FB1';c.beginPath();c.roundRect(cx-17,by-12,34,10,4);c.fill();
 c.fillStyle='#FFD24D';c.fillRect(cx-3,by-12,6,28);
 c.strokeStyle='#FFD24D';c.lineWidth=3;c.beginPath();c.ellipse(cx-6,by-15,6,4,-.5,0,Math.PI*2);c.stroke();c.beginPath();c.ellipse(cx+6,by-15,6,4,.5,0,Math.PI*2);c.stroke();
 // Label and red dot stay still (only the box shakes).
 c.restore();c.save();canvasText(c,dot?'可领取':'福利',cx,r.y+r.height-8,r.width+8,12,'#FFE27A','center');
 if(dot){c.fillStyle='#FF4F6D';c.beginPath();c.arc(cx+17,by-14,6,0,Math.PI*2);c.fill();c.lineWidth=1.5;c.strokeStyle='#FFFFFF';c.stroke();}
 c.restore();
}
