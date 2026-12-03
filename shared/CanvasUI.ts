import {OCEAN} from './VisualTheme';
export interface VisualRect{x:number;y:number;width:number;height:number}
export function panel(c:CanvasRenderingContext2D,r:VisualRect,fill:string|CanvasGradient=OCEAN.colors.panel,border?:string,radius=10){c.beginPath();c.roundRect(r.x,r.y,r.width,r.height,radius);c.fillStyle=fill;c.fill();if(border){c.lineWidth=1;c.strokeStyle=border;c.stroke();}}
export function canvasText(c:CanvasRenderingContext2D,text:string,x:number,y:number,width:number,size=12,color:string=OCEAN.colors.text,align:CanvasTextAlign='left'){c.font=`500 ${size}px ${OCEAN.fonts.body}`;c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(text,x,y,Math.max(1,width));}

/** Candy button styles shared by the WeChat UI: top colour, bottom colour, 3D edge, text colour. */
export const CANDY={
 violet:['#8B78FF','#5641D8','#3A2A9C','#FFFFFF'],gold:['#FFE27A','#FFB31F','#C9770A','#5A2C00'],
 sky:['#8EE6FF','#3AA6FF','#2165C2','#FFFFFF'],pink:['#FF9BCB','#FF4F98','#B8246A','#FFFFFF'],
 mint:['#7FF5D6','#20C79A','#118063','#0B3D30'],dim:['#7D74B8','#564D92','#3B3470','#E8E4FF'],
} as const;
export type CandyStyle=keyof typeof CANDY;
/** 2.34: where a finger is resting right now (screen px), so candy buttons under it draw pressed (sunk 3px). */
let press:{x:number;y:number}|undefined;
export function setPressPoint(point?:{x:number;y:number}){press=point;}
export function isPressed(r:VisualRect){return !!press&&press.x>=r.x&&press.x<=r.x+r.width&&press.y>=r.y&&press.y<=r.y+r.height;}
/** Chunky casual-game button: vertical gradient, darker 3D edge underneath and a glossy top line. */
export function candyButton(c:CanvasRenderingContext2D,r:VisualRect,style:CandyStyle='violet',radius=14,pressed=isPressed(r)){
 const [top,bottom,edge]=CANDY[style],lift=pressed?1:4;
 c.save();c.beginPath();c.roundRect(r.x,r.y+lift,r.width,r.height-lift,radius);c.fillStyle=edge;c.fill();
 const g=c.createLinearGradient(0,r.y,0,r.y+r.height-lift);g?.addColorStop(0,top);g?.addColorStop(1,bottom);
 c.beginPath();c.roundRect(r.x,r.y+(pressed?3:0),r.width,r.height-lift,radius);c.fillStyle=g||bottom;c.fill();
 c.globalAlpha=.55;c.strokeStyle='#FFFFFF';c.lineWidth=1.5;c.beginPath();c.moveTo(r.x+radius,r.y+1.5);c.lineTo(r.x+r.width-radius,r.y+1.5);c.stroke();c.restore();
}
/**
 * 2.34 square icon key (top bar): a candy button with a soft gloss cap and a bold white icon with a dark drop shadow.
 * Sinks while pressed.
 */
export function iconKey(c:CanvasRenderingContext2D,r:VisualRect,style:CandyStyle,draw:(x:number,y:number,color:string)=>void,ink='#FFFFFF'){
 const pressed=isPressed(r),radius=Math.min(14,r.height*.36);candyButton(c,r,style,radius,pressed);
 const dy=pressed?3:0,cx=r.x+r.width/2,cy=r.y+(r.height-4)/2+dy;
 c.save();c.globalAlpha=.22;c.fillStyle='#FFFFFF';c.beginPath();c.ellipse?.(cx,r.y+dy+r.height*.24,r.width*.34,r.height*.13,0,0,Math.PI*2);c.fill();c.restore();
 c.save();c.globalAlpha=.35;draw(cx,cy+1.5,CANDY[style][2]);c.restore();draw(cx,cy,ink);
}
/** Bold label with a soft dark outline, for text on candy buttons and headings. */
export function chunkyText(c:CanvasRenderingContext2D,text:string,x:number,y:number,width:number,size:number,color:string,align:CanvasTextAlign='center',outline='rgba(40,16,90,.45)'){
 c.save();c.font=`900 ${size}px ${OCEAN.fonts.body}`;c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';c.lineWidth=Math.max(2,size/6);c.strokeStyle=outline;c.strokeText(text,x,y,Math.max(1,width));c.fillStyle=color;c.fillText(text,x,y,Math.max(1,width));c.restore();
}
/** Gold gradient hero text (scores, titles). */
export function goldText(c:CanvasRenderingContext2D,text:string,x:number,y:number,width:number,size:number,align:CanvasTextAlign='center'){
 c.save();c.font=`900 ${size}px ${OCEAN.fonts.numbers}`;c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';
 c.lineWidth=Math.max(3,size/7);c.strokeStyle='rgba(120,50,0,.75)';c.strokeText(text,x,y+2,Math.max(1,width));
 const g=c.createLinearGradient(0,y-size/2,0,y+size/2);g?.addColorStop(0,'#FFFFFF');g?.addColorStop(.45,'#FFE27A');g?.addColorStop(1,'#FFB31F');c.fillStyle=g||'#FFD24D';c.fillText(text,x,y,Math.max(1,width));c.restore();
}
/** Frosted glass card. */
export function glassCard(c:CanvasRenderingContext2D,r:VisualRect,radius=18){
 // Solid translucent fill plus a highlight line: as frosted as a gradient, but much cheaper to paint every frame.
 c.save();c.beginPath();c.roundRect(r.x,r.y,r.width,r.height,radius);c.fillStyle='rgba(255,255,255,.10)';c.fill();c.strokeStyle='rgba(255,255,255,.16)';c.lineWidth=1;c.stroke();
 c.globalAlpha=.35;c.strokeStyle='#FFFFFF';c.beginPath();c.moveTo(r.x+radius,r.y+1);c.lineTo(r.x+r.width-radius,r.y+1);c.stroke();c.restore();
}

/** Deep-space neon styles (V2.2): a dark glass fill, a thin edge and an optional accent bar on the left. */
export const NEON={cyan:'#4FE3FF',pink:'#FF6FB1',gold:'#FFD24D',dim:'#6F86A8'} as const;
export type NeonAccent=keyof typeof NEON;
export function neonButton(c:CanvasRenderingContext2D,r:VisualRect,accent:NeonAccent='cyan',radius=8,bar=false){
 c.save();c.beginPath();c.roundRect(r.x,r.y,r.width,r.height,radius);c.fillStyle='rgba(10,18,40,.82)';c.fill();
 c.strokeStyle=accent==='dim'?'rgba(120,200,255,.18)':NEON[accent]+'66';c.lineWidth=1;c.stroke();
 if(bar){c.fillStyle=NEON[accent];c.fillRect(r.x,r.y+4,3,r.height-8);}c.restore();
}
/** Text with a soft neon glow. Uses shadowBlur, so keep it to screens that are not redrawn every game frame (panels). */
export function glowText(c:CanvasRenderingContext2D,text:string,x:number,y:number,width:number,size:number,color:string,align:CanvasTextAlign='center',font:string=OCEAN.fonts.numbers,weight=800){
 c.save();c.font=`${weight} ${size}px ${font}`;c.textAlign=align;c.textBaseline='middle';c.shadowColor=color;c.shadowBlur=size/2;c.fillStyle=color;c.fillText(text,x,y,Math.max(1,width));c.restore();
}

/** Skin shard gem: a faceted cyan-violet crystal with a highlight, centred on (x, y). */
export function drawGem(c:CanvasRenderingContext2D,x:number,y:number,size:number){
 const s=size/24,p=(px:number,py:number):[number,number]=>[x+(px-12)*s,y+(py-12)*s];
 const outline=[p(6,3),p(18,3),p(22.5,9),p(12,21.5),p(1.5,9)];
 c.save();
 const body=c.createLinearGradient?.(x,y-size/2,x,y+size/2);body?.addColorStop(0,'#9FF6FF');body?.addColorStop(.45,'#5AA8FF');body?.addColorStop(1,'#8A4BFF');
 c.beginPath();outline.forEach(([px,py],i)=>i?c.lineTo(px,py):c.moveTo(px,py));c.closePath();c.fillStyle=body||'#5AA8FF';c.fill();
 c.lineWidth=Math.max(1,1.2*s);c.strokeStyle='rgba(255,255,255,.85)';c.stroke();
 // Facets: the crown line and three cuts down to the tip.
 c.beginPath();const [a,b]=[p(1.5,9),p(22.5,9)];c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);
 for(const [tx,ty] of [[6,3],[12,3],[18,3]]){const top=p(tx,ty),mid=p(tx===12?12:tx===6?8.5:15.5,9);c.moveTo(top[0],top[1]);c.lineTo(mid[0],mid[1]);}
 for(const mx of [8.5,15.5]){const m=p(mx,9),tip=p(12,21.5);c.moveTo(m[0],m[1]);c.lineTo(tip[0],tip[1]);}
 c.lineWidth=Math.max(.8,.8*s);c.strokeStyle='rgba(255,255,255,.45)';c.stroke();
 // Shine.
 const [hx,hy]=p(8,6);c.beginPath();c.ellipse?.(hx,hy,2.2*s,1.1*s,-.5,0,Math.PI*2);c.fillStyle='rgba(255,255,255,.9)';c.fill();
 c.restore();
}
/** A compact shard counter chip: gem + number on a dark pill (mode picker badge, HUD-like spots). */
export function shardChip(c:CanvasRenderingContext2D,x:number,y:number,count:number,height=22){
 c.save();c.font=`900 ${Math.round(height*.62)}px ${OCEAN.fonts.numbers}`;const text=String(count),w=height+c.measureText(text).width+10;
 c.beginPath();c.roundRect(x-w/2,y-height/2,w,height,height/2);c.fillStyle='rgba(10,14,48,.92)';c.fill();c.lineWidth=1.5;c.strokeStyle='#7FD8FF';c.stroke();
 drawGem(c,x-w/2+height/2+1,y,height*.78);c.fillStyle='#FFFFFF';c.textAlign='left';c.textBaseline='middle';c.fillText(text,x-w/2+height+3,y+1);c.restore();
}
