import {ball,badge,star} from './Artwork';
/**
 * Shared ranking-row art (2.40): the global board (main canvas) and the WeChat friend board (open-data canvas, which
 * cannot use the main context) draw rows with exactly the same tiers, badges, avatar ring and text.
 * All sizes are in the 1200-wide reference units of ReferenceLayout; `u` is screen pixels → reference units.
 */
/** 2.47.1: one type scale (screen px) for every ranking text, so the board reads as one piece. */
export const TYPE={title:20,tab:14,head:12,name:15,scoreTop:16,score:15,cell:13,nav:14,cardTitle:14,cardName:12,cardKey:12,cardValue:15,message:14,messageLine:12} as const;
/** Avatar radius and name x offset (from the player column's left edge), shared with the column header so 「玩家」 lines up with the names. */
export function avatarRadius(height:number,honor:boolean){return Math.min(height*.4,honor?46:42);}
/** 2.48.1: the avatar starts a little into the player column so rank · player · score spread evenly. */
export const identityLead=(width:number)=>width*.04;
export const nameOffset=(fr:number,width:number)=>identityLead(width)+fr*2+16;
export interface Box {x:number;y:number;width:number;height:number}
export function rounded(c:CanvasRenderingContext2D,r:Box,radius:number,fill:string|CanvasGradient,stroke?:string){c.beginPath();c.roundRect(r.x,r.y,r.width,r.height,radius);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=2;c.stroke();}}
export function gradient(c:CanvasRenderingContext2D,y:number,h:number,stops:readonly string[]){const g=c.createLinearGradient(0,y,0,y+h);stops.forEach((color,i)=>g?.addColorStop(i/(stops.length-1),color));return g||stops[1];}
export function label(c:CanvasRenderingContext2D,text:string,x:number,y:number,width:number,size:number,color:string,align:CanvasTextAlign='center',truncate=false){c.textAlign=align;c.textBaseline='middle';c.font=`900 ${size}px "Microsoft YaHei",sans-serif`;let value=text;const chars=[...text];while(truncate&&chars.length>1&&c.measureText(value).width>width){chars.pop();value=chars.join('')+'…';}c.strokeStyle='#32162d';c.lineWidth=3;c.strokeText(value,x,y,width);c.fillStyle=color;c.fillText(value,x,y,width);}
/** Row look per tier (WeChat ranking): 1–3 gold with flowing light, 4 silver, 5 bronze, 6+ plain. */
export const TIERS={
 gold:{fill:['#ffc56f','#bb4c1c','#a34321','#ffdf59'],stroke:'#fff5a2',score:'#fff37d',badge:undefined},
 silver:{fill:['#f2f6fb','#9eabbd','#7a879a','#dfe6ef'],stroke:'#ffffff',score:'#ffffff',badge:{light:'#f4f8ff',dark:'#6d7b90'}},
 bronze:{fill:['#f0b47e','#a35a2b','#874822','#e39d61'],stroke:'#ffd3a8',score:'#ffe7cc',badge:{light:'#ffd9b5',dark:'#9a4d1f'}},
 plain:{fill:['#285a95','#143466','#214c82'],stroke:'#4e99d4',score:'#f0f6ff',badge:undefined},
} as const;
export const tierOf=(rank:number)=>rank>=1&&rank<=3?'gold':rank===4?'silver':rank===5?'bronze':'plain';
/** An avatar in a circle with the gold ring, or the default ball while it loads (or when there is none). */
export function face(c:CanvasRenderingContext2D,img:CanvasImageSource|undefined,x:number,y:number,r:number){if(!img){ball(c,x,y,r);return;}
 c.save();c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.closePath();c.fillStyle='#ffffff';c.fill();c.clip();try{c.drawImage(img,x-r,y-r,r*2,r*2);}catch{/* a broken image keeps the white disc */}c.restore();c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.lineWidth=Math.max(2,r*.12);c.strokeStyle='#fff3c4';c.stroke();}
/** One value cell: `main` is the big tier-coloured number (the score column). */
export interface Cell {text:string;main?:boolean}
export interface RowContent {rank:number;name:string;avatar?:CanvasImageSource;cells:Cell[];mine?:boolean}
/** `columns`: width fractions — rank, player, then one per cell (they sum to 1). */
export function paintRow(c:CanvasRenderingContext2D,r:Box,row:RowContent,columns:readonly number[],u:number,phase=0,quality='off'){
 const tier=tierOf(row.rank),gold=tier==='gold',style=TIERS[tier],honor=row.rank>=1&&row.rank<=3;
 c.save();c.shadowColor='#ffd520';c.shadowBlur=gold?2:0;
 rounded(c,r,26,gradient(c,r.y,r.height,style.fill),row.mine?'#8ff7ff':style.stroke);c.shadowBlur=0;
 if(row.mine){c.lineWidth=5;c.strokeStyle='#8ff7ff';c.beginPath();c.roundRect(r.x,r.y,r.width,r.height,26);c.stroke();}
 if(gold&&quality==='full'){c.save();c.beginPath();c.roundRect(r.x,r.y,r.width,r.height,26);c.clip();c.globalAlpha=.08;c.fillStyle='#fffcca';const sx=r.x+((phase%5)/5)*(r.width+180)-180;c.fillRect(sx,r.y,100,r.height);c.restore();}
 let x=r.x;const centers=columns.map(part=>{const w=r.width*part,center=x+w/2;x+=w;return center;}),cy=r.y+r.height/2;
 badge(c,row.rank,centers[0],cy,135,honor?88:68,style.badge,false);
 // 2.47: bigger avatar and name (they were hard to read on phones).
 const fr=avatarRadius(r.height,honor),identityX=r.x+r.width*columns[0];face(c,row.avatar,identityX+identityLead(r.width)+fr,cy,fr);
 label(c,row.name,identityX+nameOffset(fr,r.width),cy,r.width*columns[1]-nameOffset(fr,r.width)-6,TYPE.name*u,'#fff5e6','left',true);
 row.cells.forEach((cell,i)=>{const col=i+2;if(col>=columns.length)return;const w=r.width*columns[col];
  label(c,cell.text,centers[col],cy,w-10,(cell.main?(honor?TYPE.scoreTop:TYPE.score):TYPE.cell)*u,cell.main?style.score:'#fff6e5');});
 if(gold){const amount=quality==='full'?3:1;for(let i=0;i<amount;i++)star(c,i===0?r.x+5:i===1?r.x+r.width-5:r.x+r.width*.55,r.y+(i===1?r.height:1),i===2?6:10,quality==='off'?'#fff3a9':Math.sin(phase*1.5+i)>0?'#fff9d2':'#ffe48b');}
 c.restore();
}
