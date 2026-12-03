import {GAME_NAME} from '../../../shared/Brand';
import {OCEAN} from '../../../shared/VisualTheme';
/**
 * 2.37 share card (5:4, drawn at 1000×800): an original chibi superhero (teal suit, orange cape, gold gloves) flying up-left
 * and punching a wall of bricks apart with a comic "砰！" burst. The right column carries the title, the mode and
 * score (score shares) or the invitation (plain shares). Pure canvas drawing; no images, so it renders the same on
 * every phone.
 */
export interface ShareCardView {mode?:'campaign'|'endless';score?:number;detail?:string}
/**
 * 2.37: the real game picture (the arena canvas the player sees: ring, bricks, paddle) to place the hero in.
 * `hit` is where the fist lands, as fractions of the picture (0…1); by default just under the middle of the wall.
 */
export interface ShareScene {readonly image:CanvasImageSource;readonly width:number;readonly height:number;readonly hit?:{u:number;v:number}}
export const SHARE_CARD={width:1000,height:800} as const;
type Ctx=CanvasRenderingContext2D;
const TAU=Math.PI*2;
const BRICK_ROWS=['#FF5A7A','#FF9F43','#FFD24D','#5EE6A8','#4FC3FF','#8C7BFF'];

function grad(c:Ctx,x0:number,y0:number,x1:number,y1:number,stops:[number,string][]){const g=c.createLinearGradient(x0,y0,x1,y1);for(const [o,col] of stops)g?.addColorStop(o,col);return g||stops[stops.length-1][1];}
function radial(c:Ctx,x:number,y:number,r0:number,r1:number,stops:[number,string][]){const g=c.createRadialGradient(x,y,r0,x,y,r1);for(const [o,col] of stops)g?.addColorStop(o,col);return g||stops[stops.length-1][1];}
function circle(c:Ctx,x:number,y:number,r:number){c.beginPath();c.arc(x,y,r,0,TAU);}
/** Ellipse without ctx.ellipse (older WeChat canvases). */
function oval(c:Ctx,x:number,y:number,rx:number,ry:number,rot=0){c.save();c.translate(x,y);c.rotate(rot);c.scale(rx,ry);c.beginPath();c.arc(0,0,1,0,TAU);c.restore();}
function rrect(c:Ctx,x:number,y:number,w:number,h:number,r:number){c.beginPath();c.roundRect(x,y,w,h,r);}
/** Deterministic pseudo-random numbers so every share card looks the same. */
function rng(seed:number){let s=seed>>>0;return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function outlinedText(c:Ctx,text:string,x:number,y:number,size:number,fill:string|CanvasGradient,stroke:string,maxWidth:number,align:CanvasTextAlign='left',weight=900){
 c.save();c.font=`${weight} ${size}px ${OCEAN.fonts.body}`;c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';c.lineWidth=Math.max(4,size/7);c.strokeStyle=stroke;c.strokeText(text,x,y,maxWidth);c.fillStyle=fill;c.fillText(text,x,y,maxWidth);c.restore();}

function backdrop(c:Ctx,W:number,H:number,decor=true){
 c.fillStyle=grad(c,0,0,0,H,[[0,'#241A6B'],[.55,'#120F3D'],[1,'#070820']]);c.fillRect(0,0,W,H);
 c.fillStyle=radial(c,780,150,10,420,[[0,'rgba(255,95,180,.45)'],[1,'rgba(255,95,180,0)']]);c.fillRect(0,0,W,H);
 c.fillStyle=radial(c,180,700,10,460,[[0,'rgba(64,200,255,.35)'],[1,'rgba(64,200,255,0)']]);c.fillRect(0,0,W,H);
 const r=rng(7);for(let i=0;i<90;i++){const x=r()*W,y=r()*H,s=r()*2.4+.6;c.globalAlpha=.35+r()*.6;c.fillStyle='#FFFFFF';circle(c,x,y,s);c.fill();}
 c.globalAlpha=1;if(!decor)return;
 // A faint arena ring and the paddle below, so the card still reads as the game.
 c.strokeStyle='rgba(79,227,255,.22)';c.lineWidth=5;circle(c,330,430,330);c.stroke();
 c.fillStyle=grad(c,0,742,0,760,[[0,'#BFF6FF'],[1,'#3AA6FF']]);rrect(c,250,742,170,18,9);c.fill();
 c.fillStyle='rgba(79,227,255,.25)';rrect(c,240,736,190,30,15);c.fill();
}
/** The brick wall the hero smashes: rainbow rows with a broken corner and flying shards. */
function bricks(c:Ctx){
 const bw=62,bh=30,gap=6,x0=34,y0=70,hitX=350,hitY=300;
 for(let row=0;row<6;row++)for(let col=0;col<6;col++){
  const x=x0+col*(bw+gap)+(row%2?bw/2:0),y=y0+row*(bh+gap);if(x+bw>470)continue;
  const d=Math.hypot(x+bw/2-hitX,y+bh/2-hitY);if(d<120)continue;// smashed open around the fist
  const color=BRICK_ROWS[row];c.fillStyle='rgba(0,0,0,.3)';rrect(c,x,y+4,bw,bh,7);c.fill();c.fillStyle=color;rrect(c,x,y,bw,bh,7);c.fill();
  c.fillStyle='rgba(255,255,255,.35)';rrect(c,x+5,y+4,bw-10,7,3);c.fill();}
 // Shards flying away from the impact.
 const r=rng(11);for(let i=0;i<16;i++){const a=-Math.PI*.95+r()*Math.PI*1.1,dist=70+r()*150,x=hitX+Math.cos(a)*dist,y=hitY+Math.sin(a)*dist*.8,s=10+r()*18;
  c.save();c.translate(x,y);c.rotate(r()*TAU);c.fillStyle=BRICK_ROWS[Math.floor(r()*BRICK_ROWS.length)];c.globalAlpha=.75+r()*.25;c.fillRect(-s/2,-s/3,s,s*.66);c.restore();}
}
/** Comic "砰！" burst at the impact point. */
function burst(c:Ctx,x:number,y:number){
 c.save();const spikes=12;c.beginPath();for(let i=0;i<spikes*2;i++){const a=i*Math.PI/spikes-.2,r=i%2?52:96;const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r*.85;if(i)c.lineTo(px,py);else c.moveTo(px,py);}c.closePath();
 c.fillStyle=grad(c,0,y-90,0,y+90,[[0,'#FFF4A8'],[1,'#FFB31F']]);c.fill();c.lineWidth=6;c.strokeStyle='#E8384F';c.lineJoin='round';c.stroke();
 outlinedText(c,'砰！',x+4,y+2,50,'#E8384F','#FFFFFF',130,'center');c.restore();
}
/** Where the front glove sits in hero() local coordinates (the fist that lands on the bricks). */
const FIST={x:-176,y:4};
function limb(c:Ctx,x0:number,y0:number,x1:number,y1:number,w:number,fill:string,edge:string){
 c.lineCap='round';c.strokeStyle=edge;c.lineWidth=w+6;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();c.strokeStyle=fill;c.lineWidth=w;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();}
/**
 * An original chibi superhero (a kid in a teal suit, orange cape, gold gloves and boots, the game's ball-and-paddle
 * emblem on the chest), flying flat out with one fist forward. Local coordinates: the flight direction is −x (left);
 * the caller rotates and scales it.
 */
function hero(c:Ctx){
 const INK='#14204A',SKIN='#FFD9B8',SUIT='#1FC7C1',SUIT_D='#0E8C93',GOLD='#FFC93A',GOLD_D='#C9770A';
 // Speed lines behind.
 c.strokeStyle='rgba(255,255,255,.55)';c.lineCap='round';for(const [y,l,w] of [[-70,120,6],[-20,170,8],[30,140,6],[75,100,5]] as const){c.lineWidth=w;c.beginPath();c.moveTo(250,y);c.lineTo(250+l,y);c.stroke();}
 // Cape: from the shoulders, rippling back (+x).
 c.beginPath();c.moveTo(-6,-34);c.bezierCurveTo(90,-110,180,-60,300,-96);c.bezierCurveTo(270,-50,320,-14,286,24);c.bezierCurveTo(230,12,210,66,150,70);c.bezierCurveTo(100,40,50,30,10,22);c.closePath();
 c.fillStyle=grad(c,0,-110,0,70,[[0,'#FFB347'],[1,'#F2541B']]);c.fill();c.lineWidth=4;c.strokeStyle='#9C2F05';c.stroke();
 c.strokeStyle='rgba(255,255,255,.25)';c.lineWidth=5;c.beginPath();c.moveTo(60,-80);c.bezierCurveTo(130,-96,190,-66,250,-84);c.stroke();
 // Back arm (bent, glove at the hip) and legs stretched back with gold boots.
 limb(c,40,30,74,62,24,SUIT_D,INK);c.fillStyle=GOLD;circle(c,80,68,15);c.fill();c.lineWidth=3;c.strokeStyle=INK;c.stroke();
 limb(c,96,4,196,-14,30,SUIT_D,INK);limb(c,96,30,200,40,30,SUIT,INK);
 for(const [x,y,r] of [[204,-16,-.18],[208,42,.1]] as const){c.save();c.translate(x,y);c.rotate(r);c.fillStyle=GOLD;rrect(c,-8,-18,44,36,12);c.fill();c.lineWidth=3;c.strokeStyle=INK;c.stroke();c.fillStyle=GOLD_D;c.fillRect(-8,-18,10,36);c.restore();}
 // Torso: a teal capsule with a gold belt and the ball-and-paddle emblem.
 c.fillStyle=grad(c,0,-30,0,50,[[0,'#6FF0E6'],[.5,SUIT],[1,SUIT_D]]);rrect(c,-16,-30,132,78,38);c.fill();c.lineWidth=5;c.strokeStyle=INK;c.stroke();
 c.fillStyle=GOLD;c.fillRect(84,-26,14,70);c.strokeStyle=INK;c.lineWidth=3;c.strokeRect(84,-26,14,70);
 c.fillStyle='#FFFFFF';circle(c,34,6,21);c.fill();c.lineWidth=4;c.strokeStyle=GOLD;c.stroke();
 c.fillStyle='#3AA6FF';circle(c,34,0,7);c.fill();c.fillStyle='#F2541B';rrect(c,22,11,24,5,2.5);c.fill();
 // Front arm, straight ahead, with a big gold glove.
 limb(c,-10,10,-150,4,26,SUIT,INK);
 c.fillStyle=radial(c,-182,-4,4,34,[[0,'#FFF1B0'],[1,GOLD]]);circle(c,FIST.x,FIST.y,26);c.fill();c.lineWidth=4;c.strokeStyle=INK;c.stroke();
 c.strokeStyle=GOLD_D;c.lineWidth=3;for(const y of [-8,4,16]){c.beginPath();c.moveTo(-196,y);c.lineTo(-180,y+1);c.stroke();}
 c.fillStyle=GOLD;rrect(c,-160,-14,18,36,6);c.fill();c.lineWidth=3;c.strokeStyle=INK;c.stroke();
 // Head (big, chibi), turned toward the flight direction.
 const hx=-58,hy=-44;
 // Hair swept back by the wind.
 c.fillStyle='#2A1A4A';c.beginPath();c.moveTo(hx-48,hy-26);c.quadraticCurveTo(hx-20,hy-78,hx+40,hy-62);c.lineTo(hx+98,hy-76);c.lineTo(hx+60,hy-44);c.lineTo(hx+104,hy-34);c.lineTo(hx+56,hy-14);c.lineTo(hx+90,hy+6);c.lineTo(hx+40,hy+10);c.closePath();c.fill();
 c.fillStyle=SKIN;circle(c,hx,hy,54);c.fill();c.lineWidth=5;c.strokeStyle=INK;c.stroke();
 // Hair on top of the head (fringe).
 c.fillStyle='#2A1A4A';c.beginPath();c.moveTo(hx-52,hy-14);c.quadraticCurveTo(hx-44,hy-62,hx+8,hy-56);c.quadraticCurveTo(hx+46,hy-50,hx+52,hy-10);c.quadraticCurveTo(hx+30,hy-36,hx-4,hy-30);c.quadraticCurveTo(hx-30,hy-28,hx-52,hy-14);c.closePath();c.fill();
 // Ear.
 c.fillStyle=SKIN;oval(c,hx+40,hy+6,10,13);c.fill();c.lineWidth=3;c.strokeStyle=INK;c.stroke();
 // Domino mask with white eyes looking ahead, determined brows.
 c.fillStyle=SUIT_D;c.beginPath();c.moveTo(hx-56,hy-6);c.quadraticCurveTo(hx-30,hy-26,hx+14,hy-14);c.quadraticCurveTo(hx+12,hy+8,hx-10,hy+6);c.quadraticCurveTo(hx-30,hy+12,hx-56,hy+6);c.closePath();c.fill();c.lineWidth=3;c.strokeStyle=INK;c.stroke();
 c.beginPath();c.moveTo(hx+12,hy-12);c.lineTo(hx+44,hy-26);c.lineTo(hx+36,hy-2);c.closePath();c.fillStyle=SUIT_D;c.fill();
 for(const [x,y] of [[hx-38,hy-4],[hx-6,hy-4]] as const){c.fillStyle='#FFFFFF';oval(c,x,y,11,9);c.fill();c.fillStyle=INK;circle(c,x-4,y,5);c.fill();c.fillStyle='#FFFFFF';circle(c,x-6,y-2,1.8);c.fill();}
 c.strokeStyle=INK;c.lineWidth=5;c.beginPath();c.moveTo(hx-50,hy-24);c.lineTo(hx-26,hy-18);c.moveTo(hx-16,hy-18);c.lineTo(hx+8,hy-26);c.stroke();
 // Nose, grin and cheeks.
 c.fillStyle='#F0B48E';circle(c,hx-46,hy+14,5);c.fill();
 c.fillStyle='#8A1C1C';c.beginPath();c.moveTo(hx-46,hy+24);c.quadraticCurveTo(hx-28,hy+44,hx-6,hy+26);c.quadraticCurveTo(hx-26,hy+32,hx-46,hy+24);c.closePath();c.fill();
 c.fillStyle='#FFFFFF';c.beginPath();c.moveTo(hx-43,hy+25);c.quadraticCurveTo(hx-26,hy+31,hx-9,hy+27);c.lineTo(hx-12,hy+31);c.quadraticCurveTo(hx-26,hy+35,hx-40,hy+29);c.closePath();c.fill();
 c.fillStyle='rgba(255,120,150,.45)';oval(c,hx-12,hy+18,10,6);c.fill();
}

export function drawShareCard(c:Ctx,view:ShareCardView={},scene?:ShareScene){
 const {width:W,height:H}=SHARE_CARD;c.save();backdrop(c,W,H,!scene);
 if(scene&&scene.width>0&&scene.height>0){
  // The game's own picture on the left (aspect kept), framed like the playfield, with the hero punching into it.
  const boxH=H-36,boxW=Math.min(600,boxH*scene.width/scene.height),bh=boxW*scene.height/scene.width,bx=24+(600-boxW)/2,by=(H-bh)/2;
  c.fillStyle='rgba(3,5,18,.55)';rrect(c,bx-8,by-8,boxW+16,bh+16,26);c.fill();
  c.save();rrect(c,bx,by,boxW,bh,20);c.clip();c.drawImage(scene.image,bx,by,boxW,bh);c.restore();
  c.strokeStyle='rgba(79,227,255,.35)';c.lineWidth=3;rrect(c,bx,by,boxW,bh,20);c.stroke();
  const hit=scene.hit??{u:.5,v:.42},hx=bx+hit.u*boxW,hy=by+hit.v*bh,k=Math.max(.5,Math.min(.72,boxW/760)),turn=.62;
  // A smashed crater where the fist lands, with brick shards flying out.
  c.save();c.fillStyle=radial(c,hx,hy,4,70*k/.6,[[0,'rgba(5,6,22,.95)'],[.7,'rgba(5,6,22,.75)'],[1,'rgba(5,6,22,0)']]);circle(c,hx,hy,70*k/.6);c.fill();
  const r=rng(23);for(let i=0;i<14;i++){const ang=-Math.PI+r()*Math.PI,dist=(50+r()*90)*k/.6,sx=hx+Math.cos(ang)*dist,sy=hy+Math.sin(ang)*dist,sz=(10+r()*14)*k/.6;c.save();c.translate(sx,sy);c.rotate(r()*TAU);c.fillStyle=BRICK_ROWS[Math.floor(r()*BRICK_ROWS.length)];c.fillRect(-sz/2,-sz/3,sz,sz*.66);c.restore();}
  c.restore();
  // Place the body so the front glove (FIST) lands on the hit point.
  const gx=FIST.x*k,gy=FIST.y*k,ox=gx*Math.cos(turn)-gy*Math.sin(turn),oy=gx*Math.sin(turn)+gy*Math.cos(turn);
  c.save();c.translate(hx,hy);c.scale(.72,.72);burst(c,-62,-58);c.restore();
  c.save();c.translate(hx-ox,hy-oy);c.rotate(turn);c.scale(k,k);hero(c);c.restore();
 }else{
  bricks(c);
  // The burst sits behind the glove, so the fist reads as punching through it.
  burst(c,306,318);
  c.save();c.translate(430,486);c.rotate(.62);c.scale(.86,.86);hero(c);c.restore();
 }
 // Right column.
 const cx=808,col=320;
 outlinedText(c,GAME_NAME,cx,110,86,grad(c,0,70,0,150,[[0,'#FFFFFF'],[.45,'#FFE27A'],[1,'#FFB31F']]),'#6A2A00',col,'center');
 const scored=typeof view.score==='number';
 const chip=scored?(view.mode==='campaign'?'闯关模式':'无尽模式')+(view.detail?' · '+view.detail:''):'圆形弹球 · 击碎星际砖墙';
 c.font=`800 26px ${OCEAN.fonts.body}`;const cw=Math.min(col+20,c.measureText(chip).width+44);
 c.fillStyle=grad(c,cx-cw/2,0,cx+cw/2,0,view.mode==='campaign'?[[0,'#4FD8FF'],[1,'#4B5BFF']]:[[0,'#FF8CC6'],[1,'#7A4BFF']]);rrect(c,cx-cw/2,176,cw,50,25);c.fill();
 c.fillStyle='#FFFFFF';c.textAlign='center';c.textBaseline='middle';c.fillText(chip,cx,202,cw-24);
 if(scored){
  c.font=`700 30px ${OCEAN.fonts.body}`;c.fillStyle='#C9D6EE';c.fillText('我的得分',cx,288,col);
  const text=view.score!.toLocaleString('en-US');const size=text.length>7?92:text.length>5?112:132;
  outlinedText(c,text,cx,388,size,grad(c,0,330,0,450,[[0,'#FFFFFF'],[.45,'#FFE27A'],[1,'#FFB31F']]),'#6A2A00',col,'center');
 }else{
  for(const [i,line] of ['两章 24 关闯关','无尽模式冲全球榜'].entries()){c.font=`800 38px ${OCEAN.fonts.body}`;c.fillStyle=i?'#FFB3DA':'#9FF0FF';c.fillText(line,cx,300+i*70,col);}
 }
 // Call to action.
 const cta=scored?'你能超过我吗？':'一起来挑战！',bw=320,by=520;
 c.fillStyle='#A82A66';rrect(c,cx-bw/2,by+8,bw,84,42);c.fill();
 c.fillStyle=grad(c,0,by,0,by+84,[[0,'#FF9BCB'],[1,'#FF4F98']]);rrect(c,cx-bw/2,by,bw,84,42);c.fill();
 c.globalAlpha=.5;c.strokeStyle='#FFFFFF';c.lineWidth=3;c.beginPath();c.moveTo(cx-bw/2+40,by+4);c.lineTo(cx+bw/2-40,by+4);c.stroke();c.globalAlpha=1;
 c.font=`900 36px ${OCEAN.fonts.body}`;c.fillStyle='#FFFFFF';c.fillText(cta+' ▶',cx,by+44,bw-30);
 c.font=`600 22px ${OCEAN.fonts.body}`;c.fillStyle='rgba(201,214,238,.75)';c.fillText(scored?'点开卡片，接受挑战':'点开卡片，马上开玩',cx,by+132,col);
 if(scored){c.font=`500 18px ${OCEAN.fonts.body}`;c.fillStyle='rgba(169,193,222,.55)';c.fillText('成绩以服务器校验为准',cx,H-34,col);}
 c.restore();
}
