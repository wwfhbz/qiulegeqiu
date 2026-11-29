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
export function heartPath(c:CanvasRenderingContext2D,x:number,y:number,r:number){c.beginPath();c.moveTo(x,y+r*.9);c.bezierCurveTo(x-r*1.5,y-r*.1,x-r*.7,y-r*1.15,x,y-r*.35);c.bezierCurveTo(x+r*.7,y-r*1.15,x+r*1.5,y-r*.1,x,y+r*.9);}

/** Balls styled to match their trail (heart / meteor / blossom heads); detail only for the first 24 balls. */
export function paintSkinBalls(c:CanvasRenderingContext2D,trail:TrailSkin,balls:readonly SkinBall[],highlights:boolean,now:number){
   let detailed=0;
   for(const ball of balls)if(ball.alive){const r=ball.radius+.6,x=ball.x,y=ball.y,rich=highlights&&++detailed<=24;
    if(trail==='comet'){c.fillStyle='#BDEBFF';c.beginPath();c.arc(x,y,r+.8,0,Math.PI*2);c.fill();c.fillStyle='#FFFFFF';c.beginPath();c.arc(x,y,r-.2,0,Math.PI*2);c.fill();if(rich){c.fillStyle='#FFF4C2';c.beginPath();c.arc(x+r*.15,y+r*.15,r*.45,0,Math.PI*2);c.fill();}}
    else if(trail==='heart'){const hr=r*1.6;c.fillStyle='#FF4F8E';heartPath(c,x,y+hr*.12,hr);c.fill();if(rich){c.fillStyle='rgba(255,255,255,.85)';c.beginPath();c.arc(x-hr*.45,y-hr*.3,hr*.2,0,Math.PI*2);c.fill();}}
    else{const rot=now/700+x*.01;if(rich)flowerPath(c,x,y,r*1.5,rot,'#FF8FC0','#FFE0EE','#FFD24D');else{c.fillStyle='#FF8FC0';c.beginPath();c.arc(x,y,r+.4,0,Math.PI*2);c.fill();}}
   }
  }
/** A paddle skin drawn over the paddle rectangle centred on x (same size as the plain paddle). */
export function paintPaddleSkin(c:CanvasRenderingContext2D,skin:Exclude<PaddleSkin,'default'>,x:number,y:number,w:number,h:number,now:number){
   const left=x-w/2,r=h/2;c.save();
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
