import type {TrailSkin,PaddleSkin} from './Renderer';
/**
 * Skin painting shared by the game renderer and the WeChat skin collection previews (2.22), so a preview is
 * pixel-for-pixel what the player sees in play. Cosmetic only: nothing here touches physics, hit boxes or scoring.
 */
export interface SkinBall {x:number;y:number;vx:number;vy:number;radius:number;alive:boolean}
/** One petal: a pointed teardrop of length 2r around (x,y), turned by rot. */
export function petalPath(c:CanvasRenderingContext2D,x:number,y:number,r:number,rot:number){const cs=Math.cos(rot),sn=Math.sin(rot),P=(u:number,v:number)=>[x+u*cs-v*sn,y+u*sn+v*cs] as const;
 const [ax,ay]=P(0,-r),[bx,by]=P(r*.8,0),[cx,cy]=P(0,r),[dx,dy]=P(-r*.8,0);c.beginPath();c.moveTo(ax,ay);c.quadraticCurveTo(bx,by,cx,cy);c.quadraticCurveTo(dx,dy,ax,ay);c.closePath();}
/** A five-petal blossom: round petals, a lighter inner ring and a golden centre. */
export function flowerPath(c:CanvasRenderingContext2D,x:number,y:number,r:number,rot:number,petal:string,inner:string,centre:string){
 c.fillStyle=petal;for(let i=0;i<5;i++){const a=rot+i*Math.PI*2/5;c.beginPath();c.arc(x+Math.cos(a)*r*.55,y+Math.sin(a)*r*.55,r*.48,0,Math.PI*2);c.fill();}
 c.fillStyle=inner;c.beginPath();c.arc(x,y,r*.42,0,Math.PI*2);c.fill();c.fillStyle=centre;c.beginPath();c.arc(x,y,r*.26,0,Math.PI*2);c.fill();}
/** A four-point twinkle star. */
export function starPath(c:CanvasRenderingContext2D,x:number,y:number,r:number,rot=0){c.beginPath();for(let i=0;i<8;i++){const a=rot+i*Math.PI/4,d=i%2?r*.32:r;const px=x+Math.cos(a)*d,py=y+Math.sin(a)*d;if(i)c.lineTo(px,py);else c.moveTo(px,py);}c.closePath();}
/** A feather / flame tongue: a curved leaf shape from (x,y) pointing along angle a. */
export function featherPath(c:CanvasRenderingContext2D,x:number,y:number,len:number,width:number,a:number){const cs=Math.cos(a),sn=Math.sin(a),P=(u:number,v:number)=>[x+u*cs-v*sn,y+u*sn+v*cs] as const;
 const [tx,ty]=P(len,0),[l1x,l1y]=P(len*.35,-width),[r1x,r1y]=P(len*.5,width*.7);c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(l1x,l1y,tx,ty);c.quadraticCurveTo(r1x,r1y,x,y);c.closePath();}
/**
 * 2.25 artwork skins: the player-supplied art for the second wave, cut out to transparent sprites
 * (public/skin-art/*.png). Hosts load them once with loadSkinArt; until an image has loaded (or in tests)
 * the hand-painted version below is used, so nothing ever waits on an image.
 */
export const SKIN_ART_IDS=['frost','thunder','dragon','prism','phoenix','galaxy'] as const;
export type SkinArtId=typeof SKIN_ART_IDS[number];
interface SkinArt {img:CanvasImageSource;w:number;h:number}
const ART:Partial<Record<SkinArtId,SkinArt>>={};
/** Paddle art: drawn width as a multiple of the paddle width, and the art's height fraction that sits on the paddle line. */
/**
 * Paddle art: drawn width as a multiple of the paddle width, and the art's height fraction that sits on the paddle line.
 * 2.52 神龙之刃 is the player's animated reference (a golden Chinese dragon on a red bar with cloud scrolls): a
 * vertical sheet of `frames` frames played every `frameMs`; `cx` is the bar centre as a fraction of the frame width.
 */
type PaddleArtSpec={width:number;line:number;frames?:number;frameMs?:number;cx?:number;
 /** Art keeps its natural size up to a paddle of `maxRatio`×height; a wider paddle (加宽 power: up to ×2) lengthens the body by stretching only these two
  *  horizontal bands (fractions of the art width, one each side of `cx`), so the head, tail, clouds and medallion never grow or distort. */
 maxRatio?:number;stretch?:readonly [readonly [number,number],readonly [number,number]]};
const PADDLE_ART:Partial<Record<SkinArtId,PaddleArtSpec>>={frost:{width:1.3,line:.5},thunder:{width:1.22,line:.5},dragon:{width:1.35,line:.658,frames:9,frameMs:110,cx:.4955,maxRatio:11,stretch:[[.28,.4],[.6,.68]]}};
/** Trail art: where the ball sits in the sprite, which way the art is flying (radians) and its drawn width in game units. */
/** `src`: the part of the sprite that is drawn (2.43: the prism art had a parallel column of colour dots, cut away). */
const TRAIL_ART:Partial<Record<SkinArtId,{hx:number;hy:number;angle:number;width:number;upright:boolean;src?:{x:number;y:number;w:number;h:number}}>>={
 galaxy:{hx:164.7,hy:71.3,angle:-.54,width:76,upright:true},
 phoenix:{hx:180,hy:48,angle:-.52,width:96,upright:true},
 prism:{hx:85,hy:206,angle:Math.PI/2,width:44,upright:false,src:{x:54,y:0,w:58,h:209}},
};
export function setSkinArt(id:SkinArtId,img:CanvasImageSource,w:number,h:number){if(w>0&&h>0)ART[id]={img,w,h};}
export function hasSkinArt(id:string){return !!ART[id as SkinArtId];}
/** Load every art sprite from base (e.g. 'assets/skins/' in WeChat, '/skin-art/' on the web). */
type ArtImage={src:string;width?:number;height?:number;onload?:((...args:never[])=>unknown)|null};
export function loadSkinArt(base:string,create:()=>ArtImage|undefined|null){
 for(const id of SKIN_ART_IDS){try{const im=create();if(!im)return;im.onload=()=>setSkinArt(id,im as unknown as CanvasImageSource,im.width??0,im.height??0);im.src=base+id+'.png';}catch{/* No image support: keep the painted fallback. */}}}
function paddleArt(c:CanvasRenderingContext2D,id:SkinArtId,x:number,y:number,w:number,h:number,now=0){const art=ART[id],spec=PADDLE_ART[id];if(!art||!spec)return false;
 const frames=spec.frames??1,fh=art.h/frames,f=frames>1?Math.floor(Math.max(0,now)/(spec.frameMs??100))%frames:0,sy=f*fh;
 const full=w*spec.width,dw=spec.stretch&&spec.maxRatio?Math.min(full,Math.min(w,h*spec.maxRatio)*spec.width):full,dh=dw*fh/art.w,dx=x-dw*(spec.cx??.5),dy=y+h/2-dh*spec.line;
 if(!spec.stretch||full<=dw+.5){c.drawImage(art.img,0,sy,art.w,fh,dx,dy,dw,dh);return true;}
 // Wider than natural: fixed | stretched | fixed (centre) | stretched | fixed, each stretched band taking half of the extra width so the centre stays on x.
 const half=(full-dw)/2,[[a,b],[p,q]]=spec.stretch,cuts=[0,a,b,p,q,1],extra=[0,half,0,half,0];let ox=dx-half;
 for(let i=0;i<5;i++){const s0=cuts[i]*art.w,sw=(cuts[i+1]-cuts[i])*art.w,ow=(cuts[i+1]-cuts[i])*dw+extra[i];c.drawImage(art.img,s0,sy,sw,fh,ox,dy,ow+(i<4?.6:0),dh);ox+=ow;}
 return true;}
/**
 * 2.41: the art trails move like the first three (流星/爱心/花瓣): the sprite sways with the ball, breathes along its
 * length and shimmers; the phoenix flaps its wings. Particles stream off it on top (see trailMotes).
 */
function trailArt(c:CanvasRenderingContext2D,id:SkinArtId,ball:SkinBall,now:number){const art=ART[id],spec=TRAIL_ART[id];if(!art||!spec)return false;
 const move=Math.atan2(ball.vy,ball.vx),k=spec.width/art.w,seed=(ball.x+ball.y)*.01;
 const sway=Math.sin(now/170+seed)*.07,stretch=1+.07*Math.sin(now/140+seed),flap=id==='phoenix'?1+.16*Math.sin(now/105+seed):1+.04*Math.sin(now/190+seed);
 c.save();c.translate(ball.x,ball.y);c.rotate(move-spec.angle+sway);
 // Keep a bird (or the comet's lit side) upright when flying leftwards.
 if(spec.upright&&Math.cos(move)<0)c.scale(1,-1);c.scale(k,k);
 // Stretch along the art's own flight direction and flap across it, both anchored at the ball.
 c.rotate(spec.angle);c.scale(stretch,flap);c.rotate(-spec.angle);
 const src=spec.src??{x:0,y:0,w:art.w,h:art.h},blit=()=>c.drawImage(art.img,src.x,src.y,src.w,src.h,src.x-spec.hx,src.y-spec.hy,src.w,src.h);blit();
 // A travelling glint: the same sprite added on top, pulsing.
 const glow=.5+.5*Math.sin(now/230+seed*3);if(glow>.55){c.globalCompositeOperation='lighter';c.globalAlpha=(glow-.55)*.55;blit();}
 c.restore();return true;}
/** 2.43 火凤凰: the phoenix's own bird, cut from the art (its head bird), flown as a flock. */
const PHOENIX_BIRD={x:128,y:0,w:112,h:58,cx:58,cy:32,angle:-.32};
/** One small phoenix: the art bird when loaded, otherwise a painted one (body, two flapping flame wings, tail). */
function phoenixBird(c:CanvasRenderingContext2D,x:number,y:number,size:number,heading:number,flap:number,alpha:number){
 const art=ART.phoenix,left=Math.cos(heading)<0;c.save();c.globalAlpha=alpha;c.translate(x,y);
 if(art){const b=PHOENIX_BIRD,k=size/b.w;c.rotate(heading-(left?-b.angle:b.angle)*(left?-1:1));if(left)c.scale(1,-1);c.scale(k,k*flap);c.drawImage(art.img,b.x,b.y,b.w,b.h,-b.cx,-b.cy,b.w,b.h);c.restore();return;}
 c.rotate(heading);if(left)c.scale(1,-1);const s=size/2;
 for(const side of [-1,1]){const g=c.createLinearGradient?.(0,0,-s*.4,side*s*1.1*flap);if(g){g.addColorStop(0,'#FFF1B8');g.addColorStop(1,'rgba(255,150,30,.2)');c.fillStyle=g;}else c.fillStyle='#FFC23A';
  c.beginPath();c.moveTo(s*.15,0);c.quadraticCurveTo(-s*.1,side*s*.9*flap,-s*.7,side*s*1.05*flap);c.quadraticCurveTo(-s*.35,side*s*.35*flap,-s*.25,0);c.closePath();c.fill();}
 c.fillStyle='#FFD24D';c.beginPath();c.ellipse(0,0,s*.42,s*.16,0,0,Math.PI*2);c.fill();c.fillStyle='#FFF6D8';c.beginPath();c.arc(s*.4,-s*.04,s*.13,0,Math.PI*2);c.fill();
 c.fillStyle='rgba(255,120,30,.75)';c.beginPath();c.moveTo(-s*.35,0);c.quadraticCurveTo(-s*.8,s*.18,-s*1.1,s*.02);c.quadraticCurveTo(-s*.8,-s*.08,-s*.35,0);c.fill();c.restore();}
/** A flock of little phoenixes following the ball (like the hearts / blossoms), each flapping on its own beat. */
function phoenixFlock(c:CanvasRenderingContext2D,ball:SkinBall,now:number){
 const speed=Math.hypot(ball.vx,ball.vy)||1,ux=ball.vx/speed,uy=ball.vy/speed,px=-uy,py=ux,r=ball.radius,heading=Math.atan2(uy,ux),seed=(ball.x+ball.y)*.02;
 for(let k=4;k>=0;k--){const d=r*3+k*13,sway=Math.sin(now/170+k*1.6+seed)*(2+k*1.6),x=ball.x-ux*d+px*sway,y=ball.y-uy*d+py*sway;
  phoenixBird(c,x,y,24-k*3.2,heading+Math.sin(now/240+k)*.18,1+.32*Math.sin(now/85+k*1.3+seed),.95-k*.14);}
}
/** Moving particles shared by the painted and the art versions of the three newer trails. */
function trailMotes(c:CanvasRenderingContext2D,trail:'prism'|'phoenix'|'galaxy',ball:SkinBall,base:number,now:number,art:boolean){
 const speed=Math.hypot(ball.vx,ball.vy)||1,ux=ball.vx/speed,uy=ball.vy/speed,px=-uy,py=ux,r=ball.radius,seed=(ball.x+ball.y)*.003;
 if(trail==='prism'){
  for(let k=0;k<(art?8:6);k++){const ph=(now/600+k/(art?8:6)+seed)%1,side=k%2?1:-1,d=r*2+ph*(art?70:60),off=side*(art?2+ph*5:4+ph*14),sx=ball.x-ux*d+px*off,sy=ball.y-uy*d+py*off;
   c.globalAlpha=.95*(1-ph);c.fillStyle=RAINBOW[(k*2+Math.floor(now/300))%RAINBOW.length];starPath(c,sx,sy,2.6*(1-ph*.5)+1,now/300+k);c.fill();}
  if(art)for(let k=0;k<4;k++){const ph=(now/420+k/4+seed)%1,d=r*1.5+ph*44,off=Math.sin(now/150+k*1.9)*6,bx=ball.x-ux*d+px*off,by=ball.y-uy*d+py*off;
   c.globalAlpha=.8*(1-ph);c.fillStyle=RAINBOW[(k+Math.floor(now/200))%RAINBOW.length];c.beginPath();c.arc(bx,by,1.8+1.6*(1-ph),0,Math.PI*2);c.fill();c.fillStyle='#FFFFFF';c.beginPath();c.arc(bx-.6,by-.6,.7,0,Math.PI*2);c.fill();}
 }else if(trail==='phoenix'){
  for(let k=0;k<(art?7:5);k++){const ph=(now/450+k/(art?7:5)+seed)%1,side=k%2?1:-1,d=r*2+ph*(art?66:56),off=side*(3+ph*(art?14:10)),ex=ball.x-ux*d+px*off,ey=ball.y-uy*d+py*off;c.globalAlpha=.9*(1-ph);c.fillStyle=k%2?'#FFF1B8':'#FFD24D';c.beginPath();c.arc(ex,ey,1.3+(art?.5*(1-ph):0),0,Math.PI*2);c.fill();}
 }else{
  const len=Math.max(64,base*3.6),w=r*2;
  for(let k=0;k<10;k++){const ph=art?(now/1400+k*.1+seed)%1:(k*.11+(ball.x*.01)%1)%1,d=r*2.5+ph*len*.8,off=Math.sin(k*2.3)*w*.9*(1-ph*.6),sx=ball.x-ux*d+px*off,sy=ball.y-uy*d+py*off,tw=.5+.5*Math.sin(now/120+k*1.7);
   c.globalAlpha=(.6+.4*tw)*(art?1-ph*.7:1);c.fillStyle=k%3===2&&art?'#FFD9F2':'#FFFFFF';starPath(c,sx,sy,1.4+tw*1.6,k+(art?now/500:0));c.fill();}
  c.strokeStyle='rgba(220,230,255,.6)';c.lineWidth=1;for(let k=0;k<3;k++){const ph=(now/300+k/3)%1,off=(k-1)*w*1.6,sx=ball.x-ux*(r*3+ph*40)+px*off,sy=ball.y-uy*(r*3+ph*40)+py*off;c.globalAlpha=.7*(1-ph);c.beginPath();c.moveTo(sx,sy);c.lineTo(sx-ux*14,sy-uy*14);c.stroke();}
 }
 c.globalAlpha=1;}
const RAINBOW=['#FF5E6A','#FFB347','#FFE45C','#6BF2A0','#4FD5FF','#7A8CFF','#D07CFF'];
/** Jagged lightning from (x1,y1) to (x2,y2); flickers with the 60ms frame bucket. */
function bolt(c:CanvasRenderingContext2D,x1:number,y1:number,x2:number,y2:number,amp:number,seed:number,segments=7){c.beginPath();c.moveTo(x1,y1);
 for(let i=1;i<segments;i++){const t=i/segments,j=Math.sin(seed*12.9898+i*78.233)*43758.5453;const n=(j-Math.floor(j))*2-1;c.lineTo(x1+(x2-x1)*t,y1+(y2-y1)*t+n*amp);}c.lineTo(x2,y2);c.stroke();}
export function heartPath(c:CanvasRenderingContext2D,x:number,y:number,r:number){c.beginPath();c.moveTo(x,y+r*.9);c.bezierCurveTo(x-r*1.5,y-r*.1,x-r*.7,y-r*1.15,x,y-r*.35);c.bezierCurveTo(x+r*.7,y-r*1.15,x+r*1.5,y-r*.1,x,y+r*.9);}

/** Balls styled to match their trail (heart / meteor / blossom heads); detail only for the first 24 balls. */
export function paintSkinBalls(c:CanvasRenderingContext2D,trail:TrailSkin,balls:readonly SkinBall[],highlights:boolean,now:number){
   let detailed=0;
   for(const ball of balls)if(ball.alive){const r=ball.radius+.6,x=ball.x,y=ball.y,rich=highlights&&++detailed<=24;
    if(trail==='comet'){c.fillStyle='#BDEBFF';c.beginPath();c.arc(x,y,r+.8,0,Math.PI*2);c.fill();c.fillStyle='#FFFFFF';c.beginPath();c.arc(x,y,r-.2,0,Math.PI*2);c.fill();if(rich){c.fillStyle='#FFF4C2';c.beginPath();c.arc(x+r*.15,y+r*.15,r*.45,0,Math.PI*2);c.fill();}}
    else if(trail==='heart'){const hr=r*1.6;c.fillStyle='#FF4F8E';heartPath(c,x,y+hr*.12,hr);c.fill();if(rich){c.fillStyle='rgba(255,255,255,.85)';c.beginPath();c.arc(x-hr*.45,y-hr*.3,hr*.2,0,Math.PI*2);c.fill();}}
    else if(trail==='prism'){if(rich){c.fillStyle=RAINBOW[Math.floor(now/120+x*.05)%RAINBOW.length];c.globalAlpha=.55;c.beginPath();c.arc(x,y,r+2.4,0,Math.PI*2);c.fill();c.globalAlpha=1;}c.fillStyle='#FFFFFF';c.beginPath();c.arc(x,y,r+.4,0,Math.PI*2);c.fill();if(rich){c.fillStyle='#D9F4FF';c.beginPath();c.arc(x-r*.3,y-r*.3,r*.4,0,Math.PI*2);c.fill();}}
    else if(trail==='phoenix'){if(rich){c.fillStyle='rgba(255,140,30,.45)';c.beginPath();c.arc(x,y,r+3,0,Math.PI*2);c.fill();}c.fillStyle='#FFB02E';c.beginPath();c.arc(x,y,r+1,0,Math.PI*2);c.fill();c.fillStyle='#FFF6C8';c.beginPath();c.arc(x,y,r*.6,0,Math.PI*2);c.fill();}
    else if(trail==='galaxy'){if(rich){c.fillStyle='rgba(230,120,255,.35)';c.beginPath();c.arc(x,y,r+4.5,0,Math.PI*2);c.fill();c.fillStyle='rgba(255,200,255,.6)';c.beginPath();c.arc(x,y,r+2,0,Math.PI*2);c.fill();}c.fillStyle='#FFFFFF';c.beginPath();c.arc(x,y,r+.8,0,Math.PI*2);c.fill();}
    else{const rot=now/700+x*.01;if(rich)flowerPath(c,x,y,r*1.5,rot,'#FF8FC0','#FFE0EE','#FFD24D');else{c.fillStyle='#FF8FC0';c.beginPath();c.arc(x,y,r+.4,0,Math.PI*2);c.fill();}}
   }
  }
/** A paddle skin drawn over the paddle rectangle centred on x (same size as the plain paddle). */
export function paintPaddleSkin(c:CanvasRenderingContext2D,skin:Exclude<PaddleSkin,'default'>,x:number,y:number,w:number,h:number,now:number){
   const left=x-w/2,r=h/2;c.save();
   if((skin==='frost'||skin==='thunder'||skin==='dragon')&&paddleArt(c,skin,x,y,w,h,now)){
    // 2.52: the dragon's sheet carries its own energy swirl; golden sparks rise off it on top.
    if(skin==='dragon'){c.fillStyle='#FFF4C2';for(let i=0;i<6;i++){const ph=((now/1100+i/6)%1),sx=x-w/2+w*((i*.37+.08)%1),sy=y-2-ph*h*2.6;c.globalAlpha=(1-ph)*.9;c.beginPath();c.arc(sx,sy,1.1+.6*(1-ph),0,Math.PI*2);c.fill();}c.globalAlpha=1;}
    c.restore();return;}
   c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.roundRect(left,y+3,w,h,r);c.fill();
   if(skin==='neon'){
    const g=c.createLinearGradient(left,0,left+w,0);g?.addColorStop(0,'#FF4FD8');g?.addColorStop(.5,'#7A5CFF');g?.addColorStop(1,'#4FE3FF');
    c.fillStyle=g||'#7A5CFF';c.beginPath();c.roundRect(left,y,w,h,r);c.fill();
    c.fillStyle='rgba(10,6,30,.55)';c.beginPath();c.roundRect(left+3,y+3,w-6,h-6,r-2);c.fill();
    const beat=.65+.35*Math.sin(now/180);c.globalAlpha=beat;c.fillStyle='#FFFFFF';c.beginPath();c.roundRect(left+6,y+h/2-1.2,w-12,2.4,1.2);c.fill();c.globalAlpha=1;
    for(const [side,color] of [[-1,'#FF4FD8'],[1,'#4FE3FF']] as const){c.fillStyle=color;c.beginPath();c.arc(x+side*(w/2-1),y+h/2,h*.62,0,Math.PI*2);c.fill();c.fillStyle='#FFFFFF';c.beginPath();c.arc(x+side*(w/2-1),y+h/2,h*.25,0,Math.PI*2);c.fill();}
   }else if(skin==='flame'){
    // Burning bar: glowing ember body, flickering flame tongues along the top and sparks rising off it.
    const g=c.createLinearGradient(0,y,0,y+h);g?.addColorStop(0,'#FFE45C');g?.addColorStop(.45,'#FF7A2E');g?.addColorStop(1,'#B3200E');
    c.fillStyle=g||'#FF7A2E';c.beginPath();c.roundRect(left,y,w,h,r);c.fill();
    c.save();c.beginPath();c.roundRect(left,y,w,h,r);c.clip();c.fillStyle='rgba(255,236,170,.28)';for(let k=0;k<3;k++){const t=((now/1400+k*.33)%1),cx=left+t*w;c.beginPath();c.ellipse(cx,y+h*.6,w*.12,h*.16,0,0,Math.PI*2);c.fill();}c.restore();
    const tongues=Math.max(5,Math.round(w/14));
    for(let k=0;k<tongues;k++){const fx=left+w*(k+.5)/tongues,flick=Math.sin(now/90+k*1.9)*.5+Math.sin(now/53+k*3.1)*.5,fh=h*(1.1+.55*flick),fw=w/tongues*.62;
     const fg=c.createLinearGradient(0,y-fh,0,y+2);fg?.addColorStop(0,'rgba(255,90,20,0)');fg?.addColorStop(.45,'#FF7A2E');fg?.addColorStop(1,'#FFE45C');
     c.fillStyle=fg||'#FF7A2E';c.beginPath();c.moveTo(fx-fw/2,y+2);c.quadraticCurveTo(fx-fw*.55,y-fh*.45,fx+Math.sin(now/120+k)*fw*.25,y-fh);c.quadraticCurveTo(fx+fw*.55,y-fh*.45,fx+fw/2,y+2);c.closePath();c.fill();}
    c.fillStyle='#FFE9A8';for(let k=0;k<5;k++){const t=((now/700+k*.2)%1),sx=left+w*((k*.37+.1)%1)+Math.sin(now/200+k)*4,sy=y-4-t*h*2.6;c.globalAlpha=1-t;c.beginPath();c.arc(sx,sy,1.3,0,Math.PI*2);c.fill();}c.globalAlpha=1;
    c.fillStyle='rgba(255,255,255,.6)';c.fillRect(left+r,y+1,w-r*2,1);
   }else if(skin==='frost'){
    // 冰晶之刃: a steel-blue blade with jagged ice shards above and below, a crystal cluster in the middle and drifting frost.
    c.fillStyle='rgba(140,220,255,.18)';c.beginPath();c.roundRect(left-4,y-4,w+8,h+8,r+4);c.fill();
    const shards=Math.max(6,Math.round(w/12));
    for(let k=0;k<shards;k++){const fx=left+w*(k+.5)/shards,tall=h*(.7+.45*((k*37)%5)/4),lean=((k*53)%3-1)*2,sw=w/shards*.7;
     for(const dir of [-1,1]){if(dir===1&&k%2)continue;const base=dir<0?y+1:y+h-1,tip=dir<0?y-tall:y+h+tall*.6;
      const sg=c.createLinearGradient(0,base,0,tip);sg?.addColorStop(0,'#8FD8FF');sg?.addColorStop(1,'rgba(230,250,255,.95)');c.fillStyle=sg||'#BDEBFF';
      c.beginPath();c.moveTo(fx-sw/2,base);c.lineTo(fx+lean,tip);c.lineTo(fx+sw/2,base);c.closePath();c.fill();}}
    const g=c.createLinearGradient(0,y,0,y+h);g?.addColorStop(0,'#F2FBFF');g?.addColorStop(.5,'#7FB8E8');g?.addColorStop(1,'#2F5A8F');
    c.fillStyle=g||'#7FB8E8';c.beginPath();c.roundRect(left,y,w,h,r);c.fill();
    c.strokeStyle='rgba(220,245,255,.9)';c.lineWidth=1;c.beginPath();c.moveTo(left+r,y+h*.55);c.lineTo(left+w-r,y+h*.55);c.stroke();
    // Centre crystal cluster.
    for(const [dx,len,a] of [[0,h*1.5,-Math.PI/2],[-5,h*1.1,-Math.PI/2-.55],[5,h*1.1,-Math.PI/2+.55],[-3,h*.8,Math.PI/2+.4],[3,h*.8,Math.PI/2-.4]] as const){
     const cx=x+dx,cy=y+h/2,tx=cx+Math.cos(a)*len,ty=cy+Math.sin(a)*len,nx=-Math.sin(a)*3,ny=Math.cos(a)*3;
     c.fillStyle='#E6F9FF';c.beginPath();c.moveTo(cx+nx,cy+ny);c.lineTo(tx,ty);c.lineTo(cx-nx,cy-ny);c.closePath();c.fill();c.strokeStyle='#5FB4F0';c.lineWidth=.8;c.stroke();}
    // Shimmer and frost sparkles drifting up.
    c.save();c.beginPath();c.roundRect(left,y,w,h,r);c.clip();const t=(now%2000)/2000,bx=left-14+t*(w+28);c.fillStyle='rgba(255,255,255,.7)';c.fillRect(bx,y,5,h);c.restore();
    c.fillStyle='#FFFFFF';for(let k=0;k<6;k++){const ph=((now/1600+k/6)%1),sx=left+w*((k*.41+.07)%1)+Math.sin(now/300+k)*3,sy=y-2-ph*h*2.4;c.globalAlpha=(1-ph)*.9;starPath(c,sx,sy,1.8+ (k%2),now/400+k);c.fill();}c.globalAlpha=1;
   }else if(skin==='thunder'){
    // 雷霆之力: a dark core carrying a bright violet-to-cyan beam, lightning crackling along it and sparking off the ends.
    c.fillStyle='rgba(120,90,255,.22)';c.beginPath();c.roundRect(left-5,y-5,w+10,h+10,r+5);c.fill();
    c.fillStyle='#120A2E';c.beginPath();c.roundRect(left,y,w,h,r);c.fill();
    const g=c.createLinearGradient(left,0,left+w,0);g?.addColorStop(0,'#B77CFF');g?.addColorStop(.5,'#FFFFFF');g?.addColorStop(1,'#4FD5FF');
    c.fillStyle=g||'#B77CFF';c.beginPath();c.roundRect(left+2,y+h*.3,w-4,h*.4,h*.2);c.fill();
    const seed=Math.floor(now/60);c.lineJoin='round';
    for(const [col,lw,amp] of [['rgba(160,120,255,.55)',3.2,h*.75],['#E9DDFF',1.4,h*.55],['#9FF3FF',1,h*.7]] as const){c.strokeStyle=col;c.lineWidth=lw;bolt(c,left+3,y+h/2,left+w-3,y+h/2,amp,seed+lw*7,Math.max(8,Math.round(w/10)));}
    for(const side of [-1,1]){const ex=x+side*(w/2-2),ey=y+h/2;const og=c.createRadialGradient(ex,ey,0,ex,ey,h*1.3);og?.addColorStop(0,'#FFFFFF');og?.addColorStop(.4,side<0?'#C9A2FF':'#8EE6FF');og?.addColorStop(1,'rgba(120,90,255,0)');c.fillStyle=og||'#FFFFFF';c.beginPath();c.arc(ex,ey,h*1.3,0,Math.PI*2);c.fill();
     c.strokeStyle=side<0?'#E0CCFF':'#C8F6FF';c.lineWidth=1;for(let k=0;k<3;k++){const a=(seed*1.7+k*2.1)%(Math.PI*2);bolt(c,ex,ey,ex+side*Math.abs(Math.cos(a))*h*1.6,ey+Math.sin(a)*h*1.6,2,seed+k+side*5,3);}}
   }else if(skin==='dragon'){
    // 2.52 神龙之刃 fallback while its animated sheet loads: a hand-painted Chinese dragon. Golden scaled body
    // along the paddle with a red dorsal fin and cream belly, a flat level fishtail on the left, and on the right a
    // Chinese dragon head: long snout, open jaw with fangs, deer antlers, red mane and long flowing whiskers.
    const k=h/12,cy=y+h/2,glow=.5+.5*Math.sin(now/400);
    c.fillStyle=`rgba(255,190,60,${.16+.14*glow})`;c.beginPath();c.roundRect(left-6,y-6,w+12,h+12,r+6);c.fill();
    const headX=left+w-22*k,bodyL=left+w*.1,bodyR=headX+3*k;
    // Dorsal fin: even red flame spikes (all the same height, so the back reads level).
    const fins=Math.max(6,Math.round((bodyR-bodyL)/(9*k)));
    for(let i=0;i<fins;i++){const fx=bodyL+(bodyR-bodyL)*(i+.5)/fins,fw=(bodyR-bodyL)/fins*.8,fh=4.2*k;const fg=c.createLinearGradient(0,y,0,y-fh);fg?.addColorStop(0,'#B3200E');fg?.addColorStop(1,'#FF7A3D');c.fillStyle=fg||'#D63A1E';
     c.beginPath();c.moveTo(fx-fw/2,y+1);c.quadraticCurveTo(fx-fw*.15,y-fh*.7,fx+fw*.3,y-fh);c.quadraticCurveTo(fx+fw*.15,y-fh*.35,fx+fw/2,y+1);c.closePath();c.fill();}
    // Flat fishtail on the left: two level lobes and a shallow notch, striped like a fin.
    {const tx=bodyL+2*k,tl=left-4*k;const tg=c.createLinearGradient(tl,0,tx,0);tg?.addColorStop(0,'#FF7A3D');tg?.addColorStop(1,'#C9770A');c.fillStyle=tg||'#E08A1A';
     c.beginPath();c.moveTo(tx,y+1*k);c.quadraticCurveTo(left+2*k,y-1.5*k,tl,y-2.5*k);c.quadraticCurveTo(left+1*k,cy,tl,y+h+2.5*k);c.quadraticCurveTo(left+2*k,y+h+1.5*k,tx,y+h-1*k);c.closePath();c.fill();
     c.strokeStyle='rgba(255,233,160,.7)';c.lineWidth=.8*k;for(const dy of [-.7,-.25,.25,.7]){c.beginPath();c.moveTo(tx-1*k,cy+dy*h*.4);c.lineTo(tl+3*k,cy+dy*h*.95);c.stroke();}}
    // Body: golden scales over a gradient, a cream belly band with segment lines, and a passing shine.
    const g=c.createLinearGradient(0,y,0,y+h);g?.addColorStop(0,'#FFF1B8');g?.addColorStop(.45,'#F5B53A');g?.addColorStop(1,'#8A4B00');
    c.fillStyle=g||'#F5B53A';c.beginPath();c.roundRect(bodyL,y,bodyR-bodyL,h,r);c.fill();
    c.save();c.beginPath();c.roundRect(bodyL,y,bodyR-bodyL,h,r);c.clip();
    c.fillStyle='#FFE6A6';c.fillRect(bodyL,y+h*.68,bodyR-bodyL,h*.32);c.strokeStyle='rgba(150,80,0,.5)';c.lineWidth=.7*k;for(let sx=bodyL+3*k;sx<bodyR;sx+=4*k){c.beginPath();c.moveTo(sx,y+h*.7);c.lineTo(sx,y+h);c.stroke();}
    c.strokeStyle='rgba(120,60,0,.55)';c.lineWidth=.8*k;const sc=3*k;
    for(let row=0;row<2;row++)for(let sx=bodyL+sc+(row?sc:0);sx<bodyR;sx+=sc*2){c.beginPath();c.arc(sx,y+h*(.22+row*.24),sc,Math.PI*.1,Math.PI*.9);c.stroke();}
    const t=(now%2600)/2600,bx=bodyL-16+t*(bodyR-bodyL+32);c.fillStyle='rgba(255,255,230,.5)';c.beginPath();c.moveTo(bx,y);c.lineTo(bx+8,y);c.lineTo(bx+2,y+h);c.lineTo(bx-6,y+h);c.closePath();c.fill();c.restore();
    // Two small claws under the body.
    c.strokeStyle='#C9770A';c.lineWidth=1.4*k;c.lineCap='round';for(const fx of [bodyL+(bodyR-bodyL)*.3,bodyL+(bodyR-bodyL)*.68]){c.beginPath();c.moveTo(fx,y+h-1*k);c.lineTo(fx+1.5*k,y+h+2.5*k);c.moveTo(fx+1.5*k,y+h+2.5*k);c.lineTo(fx+3.5*k,y+h+2.8*k);c.moveTo(fx+1.5*k,y+h+2.5*k);c.lineTo(fx-.5*k,y+h+3.2*k);c.stroke();}
    // Head, drawn in a 12-unit design space (the body is 12 high) with its neck at (headX, cy).
    c.save();c.translate(headX,cy);c.scale(k,k);const sway=Math.sin(now/260);
    // Red mane behind the head.
    c.fillStyle='#D62A1E';for(const [a2,l2] of [[-2.5,11],[-2.9,9],[2.7,10],[3.0,8]] as const){featherPath(c,1,a2>0?3:-3,l2,3,a2);c.fill();}
    // Antlers: a deer-like horn with one tine, swept back.
    c.strokeStyle='#7A3A00';c.lineWidth=2.6;c.lineCap='round';const horn=()=>{c.beginPath();c.moveTo(5,-6);c.quadraticCurveTo(-1,-11,-10,-14);c.moveTo(-1,-10);c.quadraticCurveTo(-1,-13,1,-16);c.moveTo(-6,-12.5);c.quadraticCurveTo(-7,-15,-5.5,-17.5);c.stroke();};horn();c.strokeStyle='#FFE9A0';c.lineWidth=1.4;horn();
    // Lower jaw, then the open mouth and the upper head with a long snout.
    const hg=c.createLinearGradient(0,-9,0,7);hg?.addColorStop(0,'#FFF1B8');hg?.addColorStop(.55,'#F5B53A');hg?.addColorStop(1,'#A85F00');
    c.fillStyle='#A85F00';c.beginPath();c.moveTo(2,3);c.quadraticCurveTo(12,2,21,3.5);c.quadraticCurveTo(19,6.5,10,6.5);c.quadraticCurveTo(4,6.5,0,6);c.closePath();c.fill();
    c.fillStyle='#7A0E0E';c.beginPath();c.moveTo(8,.5);c.lineTo(21,1);c.lineTo(20.5,3.4);c.lineTo(9,2.8);c.closePath();c.fill();
    c.fillStyle=hg||'#F5B53A';c.beginPath();c.moveTo(-1,-6);c.quadraticCurveTo(6,-10,12,-7.5);c.quadraticCurveTo(17,-6.5,21,-5.5);c.quadraticCurveTo(25,-4.5,24,-1.5);c.quadraticCurveTo(23.5,.8,21,1);c.lineTo(9,.5);c.quadraticCurveTo(3,1.5,-1,6);c.closePath();c.fill();
    c.strokeStyle='rgba(120,60,0,.6)';c.lineWidth=.6;c.stroke();
    // Fangs, nose, brow and eye.
    c.fillStyle='#FFFFFF';for(const fx of [12,16,19.5]){c.beginPath();c.moveTo(fx,.7);c.lineTo(fx+1.2,.8);c.lineTo(fx+.5,2.6);c.closePath();c.fill();}
    c.fillStyle='#C9770A';c.beginPath();c.arc(22.2,-3.2,1.5,0,Math.PI*2);c.fill();
    c.fillStyle='#D62A1E';c.beginPath();c.moveTo(6,-6.4);c.quadraticCurveTo(9.5,-9,13,-6.6);c.quadraticCurveTo(9.5,-7.4,6,-6.4);c.fill();
    c.fillStyle='#FFFFFF';c.beginPath();c.ellipse(10,-4.4,2,1.5,0,0,Math.PI*2);c.fill();c.fillStyle='#1A0A00';c.beginPath();c.arc(10.6,-4.4,1,0,Math.PI*2);c.fill();
    // Long whiskers flowing from the snout, swaying.
    c.strokeStyle='rgba(255,233,160,.95)';c.lineWidth=.9;c.beginPath();c.moveTo(22,-1.5);c.quadraticCurveTo(28,-6+sway,32,-2+sway*1.5);c.stroke();
    c.beginPath();c.moveTo(21,.5);c.quadraticCurveTo(26,6+sway,22,9+sway*1.5);c.stroke();
    // Beard tuft under the jaw.
    c.fillStyle='#D62A1E';featherPath(c,12,6,5,1.6,2.2);c.fill();
    c.restore();
    // Golden motes rising off the dragon.
    c.fillStyle='#FFF4C2';for(let i=0;i<5;i++){const ph=((now/1200+i/5)%1),sx=left+w*((i*.29+.1)%1),sy=y-3-ph*h*2;c.globalAlpha=(1-ph)*.85;c.beginPath();c.arc(sx,sy,1.2,0,Math.PI*2);c.fill();}c.globalAlpha=1;
   }else{
    const g=c.createLinearGradient(0,y,0,y+h);g?.addColorStop(0,'#FFF4C2');g?.addColorStop(.5,'#FFD24D');g?.addColorStop(1,'#C9770A');
    c.fillStyle=g||'#FFD24D';c.beginPath();c.roundRect(left,y,w,h,r);c.fill();
    c.strokeStyle='#8A4B00';c.lineWidth=1;c.beginPath();c.roundRect(left+.5,y+.5,w-1,h-1,r);c.stroke();
    // Shine sweep every 2.4 s.
    c.save();c.beginPath();c.roundRect(left,y,w,h,r);c.clip();const t=(now%2400)/2400,bx=left-20+t*(w+40);c.fillStyle='rgba(255,255,255,.55)';c.beginPath();c.moveTo(bx,y);c.lineTo(bx+10,y);c.lineTo(bx+4,y+h);c.lineTo(bx-6,y+h);c.closePath();c.fill();c.restore();
    // Centre gem.
    const gs=h*.75;c.fillStyle='#B0127A';c.beginPath();c.moveTo(x,y+h/2-gs);c.lineTo(x+gs*.8,y+h/2);c.lineTo(x,y+h/2+gs);c.lineTo(x-gs*.8,y+h/2);c.closePath();c.fill();
    c.fillStyle='#FF6FD0';c.beginPath();c.moveTo(x,y+h/2-gs*.6);c.lineTo(x+gs*.45,y+h/2);c.lineTo(x,y+h/2+gs*.15);c.lineTo(x-gs*.45,y+h/2);c.closePath();c.fill();
    for(const side of [-1,1]){c.fillStyle='#FFF4C2';c.beginPath();c.arc(x+side*(w/2-6),y+h/2,1.8,0,Math.PI*2);c.fill();}
   }
   c.restore();
  }
/** Trail behind each ball (at most 24): hearts, a meteor streak with little meteors, or blossoms and petals. */
export function paintSkinTrail(c:CanvasRenderingContext2D,trail:Exclude<TrailSkin,'none'>,balls:readonly SkinBall[],base:number,now:number){
   let drawn=0;c.save();c.lineCap='round';
   for(const ball of balls)if(ball.alive){if(++drawn>24)break;
    if(trail==='phoenix'){phoenixFlock(c,ball,now);trailMotes(c,'phoenix',ball,base,now,!!ART.phoenix);continue;}
    if((trail==='prism'||trail==='galaxy')&&trailArt(c,trail,ball,now)){trailMotes(c,trail,ball,base,now,true);continue;}
    const speed=Math.hypot(ball.vx,ball.vy)||1,ux=ball.vx/speed,uy=ball.vy/speed,px=-uy,py=ux,r=ball.radius;
    if(trail==='heart'){
     for(let k=0;k<4;k++){const d=r*2.6+k*12,sway=Math.sin(now/140+k*1.7+ball.x*.05)*2.6*k/3,x=ball.x-ux*d+px*sway,y=ball.y-uy*d+py*sway,hr=r*(1.3-k*.18);
      c.globalAlpha=.85-k*.18;c.fillStyle=k%2?'#FF9BCB':'#FF5E8A';heartPath(c,x,y,hr);c.fill();}
    }else if(trail==='comet'){
     // Main streak: a tapered wedge from the head backwards, white → pale gold → icy blue.
     const len=Math.max(56,base*3),tx=ball.x-ux*len,ty=ball.y-uy*len,w=r*1.05;
     const g=c.createLinearGradient?.(ball.x,ball.y,tx,ty);
     if(g){g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.3,'rgba(255,226,122,.7)');g.addColorStop(1,'rgba(79,195,255,0)');c.fillStyle=g;c.globalAlpha=1;}else{c.fillStyle='#FFE27A';c.globalAlpha=.6;}
     c.beginPath();c.moveTo(ball.x+px*w,ball.y+py*w);c.lineTo(tx,ty);c.lineTo(ball.x-px*w,ball.y-py*w);c.closePath();c.fill();
     // A swarm of little meteors flowing out behind, each a short bright streak with a white head.
     for(let k=0;k<5;k++){const ph=(now/520+k*.2+(ball.x+ball.y)*.002)%1,side=k%2?1:-1,d=r*2+ph*62,off=side*(3+ph*11+k),hx=ball.x-ux*d+px*off,hy=ball.y-uy*d+py*off,sl=6+4*(1-ph);
      c.globalAlpha=.9*(1-ph);c.strokeStyle=k%2?'#8EE6FF':'#FFE27A';c.lineWidth=1.6;c.beginPath();c.moveTo(hx,hy);c.lineTo(hx-ux*sl,hy-uy*sl);c.stroke();
      c.fillStyle='#FFFFFF';c.beginPath();c.arc(hx,hy,1.3,0,Math.PI*2);c.fill();}
    }else if(trail==='prism'){
     // 七彩流光: a seven-colour ribbon that waves behind the ball, with colourful twinkles scattered off it.
     const segs=7,step=Math.max(7,base*.45);c.lineWidth=r*1.5;
     for(let k=0;k<segs;k++){const d0=r*1.2+k*step,d1=d0+step,w0=Math.sin(now/160+k*.9+ball.x*.03)*2.2*k/segs,w1=Math.sin(now/160+(k+1)*.9+ball.x*.03)*2.2*(k+1)/segs;
      c.globalAlpha=.85*(1-k/segs);c.strokeStyle=RAINBOW[k];c.beginPath();c.moveTo(ball.x-ux*d0+px*w0,ball.y-uy*d0+py*w0);c.lineTo(ball.x-ux*d1+px*w1,ball.y-uy*d1+py*w1);c.stroke();}
     trailMotes(c,'prism',ball,base,now,false);
    }else if(trail==='galaxy'){
     // 银河星辰: a wide magenta-to-blue comet tail holding its own stars, with a soft nebula puff and streaking speed lines.
     const len=Math.max(64,base*3.6),tx=ball.x-ux*len,ty=ball.y-uy*len,w=r*2;
     const g=c.createLinearGradient?.(ball.x,ball.y,tx,ty);if(g){g.addColorStop(0,'rgba(255,230,255,.95)');g.addColorStop(.3,'rgba(230,90,255,.7)');g.addColorStop(.7,'rgba(90,110,255,.35)');g.addColorStop(1,'rgba(40,60,200,0)');c.fillStyle=g;c.globalAlpha=1;}else{c.fillStyle='#C86BFF';c.globalAlpha=.6;}
     // Head halo, then a tail that flares out a little behind the head and tapers to a point.
     const halo=c.createRadialGradient?.(ball.x,ball.y,0,ball.x,ball.y,r*5);if(halo){halo.addColorStop(0,'rgba(255,220,255,.55)');halo.addColorStop(1,'rgba(200,80,255,0)');c.fillStyle=halo;c.beginPath();c.arc(ball.x,ball.y,r*5,0,Math.PI*2);c.fill();c.fillStyle=g||'#C86BFF';}
     const mx=ball.x-ux*len*.3,my=ball.y-uy*len*.3;c.beginPath();c.moveTo(ball.x+px*w*.7,ball.y+py*w*.7);c.quadraticCurveTo(mx+px*w*1.5,my+py*w*1.5,tx,ty);c.quadraticCurveTo(mx-px*w*1.5,my-py*w*1.5,ball.x-px*w*.7,ball.y-py*w*.7);c.closePath();c.fill();
     const nx=ball.x-ux*len*.55,ny=ball.y-uy*len*.55;c.globalAlpha=.35;c.fillStyle='#7FD8FF';c.beginPath();c.arc(nx+px*w*.8,ny+py*w*.8,r*2.2,0,Math.PI*2);c.fill();
     trailMotes(c,'galaxy',ball,base,now,false);
    }else{
     // Small blossoms in a gentle sway, plus a few loose petals tumbling off the line.
     const tones=[['#FF8FC0','#FFE0EE'],['#FFFFFF','#FFE0EE'],['#FFB38A','#FFF1E0'],['#C9A2FF','#F1E6FF']];
     for(let k=0;k<4;k++){const d=r*2.4+k*12,sway=Math.sin(now/180+k*1.5+ball.x*.04)*3*(k+1)/4,x=ball.x-ux*d+px*sway,y=ball.y-uy*d+py*sway,fr=r*(1.05-k*.15),t=tones[k];
      c.globalAlpha=.92-k*.17;flowerPath(c,x,y,fr,now/500+k,t[0],t[1],'#FFD24D');}
     for(let k=0;k<3;k++){const ph=(now/700+k/3+ball.x*.003)%1,side=k%2?1:-1,d=r*2+ph*48,off=side*(5+ph*12),x=ball.x-ux*d+px*off,y=ball.y-uy*d+py*off+ph*6;
      c.globalAlpha=.8*(1-ph);c.fillStyle=k%2?'#FFB3D4':'#FF8FC0';petalPath(c,x,y,r*.75,now/260+k*2);c.fill();}
    }
   }
   c.restore();
  }
