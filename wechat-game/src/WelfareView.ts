import {OCEAN} from '../../shared/VisualTheme';
import {drawGem} from '../../shared/CanvasUI';
import {drawIcon} from '../../shared/Icons';
import {rewardText,type Reward,type ItemKind} from '../../src/campaign/Welfare';
import type {Rect} from './Layout';

/** WeChat 福利中心 (2.23): sign-in, daily tasks and the item bag on one full-screen page; taps come back as ids. */
export type WelfareTab='sign'|'tasks'|'bag';
export interface WelfareView {
 tab:WelfareTab;ads:boolean;shards:number;
 sign:{index:number;count:number;signed:boolean;rewards:readonly Reward[]};
 tasks:{id:string;text:string;value:number;goal:number;done:boolean;claimed:boolean;reward:Reward}[];
 chest:{ready:boolean;claimed:boolean;reward:Reward};
 items:{kind:ItemKind;name:string;desc:string;count:number;cap:number;videosLeft:number;price:number}[];
 /** Red dots on the tabs. */
 dots:{sign:boolean;tasks:boolean};
}
export type WelfareHit={rect:Rect;id:string};
function text(c:CanvasRenderingContext2D,value:string,x:number,y:number,max:number,size:number,color:string,weight=800,align:CanvasTextAlign='left'){c.font=`${weight} ${size}px ${OCEAN.fonts.body}`;c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(value,x,y,Math.max(1,max));}
function box(c:CanvasRenderingContext2D,r:Rect,radius:number,fill:string|CanvasGradient,stroke?:string,line=1){c.beginPath();c.roundRect(r.x,r.y,r.width,r.height,radius);c.fillStyle=fill;c.fill();if(stroke){c.lineWidth=line;c.strokeStyle=stroke;c.stroke();}}
/** Small action button: gold (claim), film (voluntary video), mint (done) or dim (not yet). */
function button(c:CanvasRenderingContext2D,r:Rect,label:string,tone:'gold'|'film'|'mint'|'dim'|'plain'){
 if(tone==='gold'||tone==='film'){c.fillStyle='#C9770A';c.beginPath();c.roundRect(r.x,r.y+3,r.width,r.height,r.height/2);c.fill();const g=c.createLinearGradient(0,r.y,0,r.y+r.height);g?.addColorStop(0,'#FFE27A');g?.addColorStop(1,'#FFB31F');box(c,r,r.height/2,g||'#FFD24D');}
 else box(c,r,r.height/2,tone==='mint'?'rgba(127,245,214,.14)':tone==='plain'?'rgba(255,255,255,.12)':'rgba(255,255,255,.07)',tone==='mint'?'rgba(127,245,214,.6)':tone==='plain'?'rgba(255,255,255,.6)':'rgba(255,255,255,.16)',tone==='plain'?1.5:1);
 const ink=tone==='gold'||tone==='film'?'#5A2C00':tone==='mint'?'#7FF5D6':tone==='plain'?'#FFFFFF':'#8FA6C8';
 if(tone==='film'){c.font=`900 13px ${OCEAN.fonts.body}`;const tw=Math.min(c.measureText(label).width,r.width-34),left=r.x+r.width/2-(tw+20)/2;drawIcon(c,'film',left+7,r.y+r.height/2,14,ink);text(c,label,left+18,r.y+r.height/2,r.width-34,13,ink,900);}
 else text(c,label,r.x+r.width/2,r.y+r.height/2,r.width-12,13,ink,900,'center');
}
function dot(c:CanvasRenderingContext2D,x:number,y:number){c.fillStyle='#FF4F6D';c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill();c.lineWidth=1.5;c.strokeStyle='#FFFFFF';c.stroke();}
/** Little item badge for the bag and reward cells. */
export function drawItemIcon(c:CanvasRenderingContext2D,kind:ItemKind,x:number,y:number,size:number){
 c.save();const r=size/2;const tone=kind==='supply'?['#7FD8FF','#3A8CFF']:kind==='rescue'?['#FFB38A','#FF5E3A']:kind==='paddleTrial'?['#C9A2FF','#7A4CFF']:kind==='trailTrial'?['#FFE27A','#FF9A2E']:['#FF9BCB','#FF4F8E'];
 const g=c.createLinearGradient(0,y-r,0,y+r);g?.addColorStop(0,tone[0]);g?.addColorStop(1,tone[1]);c.fillStyle=g||tone[1];c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.lineWidth=1.5;c.strokeStyle='rgba(255,255,255,.8)';c.stroke();
 c.fillStyle='#FFFFFF';
 if(kind==='supply'){for(const [dx,dy] of [[-.35,.18],[.35,.18],[0,-.32]]){c.beginPath();c.arc(x+dx*r,y+dy*r,r*.24,0,Math.PI*2);c.fill();}}
 else if(kind==='rescue'){c.beginPath();c.moveTo(x-r*.5,y+r*.05);c.lineTo(x,y-r*.5);c.lineTo(x+r*.5,y+r*.05);c.lineTo(x+r*.2,y+r*.05);c.lineTo(x+r*.2,y+r*.5);c.lineTo(x-r*.2,y+r*.5);c.lineTo(x-r*.2,y+r*.05);c.closePath();c.fill();}
 else if(kind==='paddleTrial'){c.beginPath();c.roundRect(x-r*.6,y+r*.08,r*1.2,r*.3,r*.15);c.fill();c.beginPath();c.arc(x,y-r*.3,r*.2,0,Math.PI*2);c.fill();trialTag(c,x,y,r);}
 else if(kind==='trailTrial'){c.beginPath();c.arc(x+r*.28,y-r*.22,r*.24,0,Math.PI*2);c.fill();c.globalAlpha=.75;c.beginPath();c.moveTo(x+r*.1,y-r*.4);c.lineTo(x-r*.62,y+r*.3);c.lineTo(x+r*.42,y-r*.02);c.closePath();c.fill();c.globalAlpha=1;trialTag(c,x,y,r);}
 else{const h=r*.55;c.beginPath();c.moveTo(x,y+h*.9);c.bezierCurveTo(x-h*1.5,y-h*.1,x-h*.7,y-h*1.15,x,y-h*.35);c.bezierCurveTo(x+h*.7,y-h*1.15,x+h*1.5,y-h*.1,x,y+h*.9);c.fill();}
 c.restore();
}
/** The little 「试」 tag on a trial card badge. */
function trialTag(c:CanvasRenderingContext2D,x:number,y:number,r:number){const t=r*.42;c.fillStyle='#FF4F6D';c.beginPath();c.arc(x+r*.72,y+r*.62,t,0,Math.PI*2);c.fill();c.lineWidth=1;c.strokeStyle='#FFFFFF';c.stroke();
 c.fillStyle='#FFFFFF';c.font=`900 ${Math.max(7,t*1.25)}px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';c.fillText('试',x+r*.72,y+r*.64);}
/** Icons for a reward: gem for shards, item badges for items. */
function rewardIcons(c:CanvasRenderingContext2D,r:Reward,x:number,y:number,size:number){let cx=x;
 for(const kind of ['supply','rescue','revive','paddleTrial','trailTrial'] as const)if(r[kind]){drawItemIcon(c,kind,cx,y,size);cx+=size+3;}
 if(r.shards){drawGem(c,cx,y,size);cx+=size+3;}return cx;}
export function welfareLayout(width:number,top:number,bottom:number){
 const side=width<=360?10:14,x=side,w=width-side*2,tabsY=top+52;
 return {x,w,close:{x:width-side-44,y:top+4,width:44,height:44},tabs:[0,1,2].map(i=>({x:x+i*(w+8)/3,y:tabsY,width:(w+8)/3-8,height:40})),body:{x,y:tabsY+52,width:w,height:Math.max(80,bottom-(tabsY+52)-8)}};
}
export function drawWelfare(c:CanvasRenderingContext2D,width:number,height:number,top:number,bottom:number,v:WelfareView,now:number):WelfareHit[]{
 const hits:WelfareHit[]=[],L=welfareLayout(width,top,bottom);c.save();
 const bg=c.createLinearGradient(0,0,0,height);bg?.addColorStop(0,'#2A1458');bg?.addColorStop(1,'#060A24');c.fillStyle=bg||'#160E40';c.fillRect(0,0,width,height);
 text(c,'福利中心',L.x+2,top+22,width*.5,22,'#FFE27A',900);text(c,'签到 · 每日任务 · 道具背包，奖励全部可领',L.x+2,top+44,width*.7,11,'#A9C1DE',600);
 c.fillStyle='rgba(255,255,255,.1)';c.beginPath();c.arc(L.close.x+22,L.close.y+20,17,0,Math.PI*2);c.fill();text(c,'×',L.close.x+22,L.close.y+19,30,24,'#EAF6FF',700,'center');hits.push({rect:L.close,id:'close'});
 (['sign','tasks','bag'] as const).forEach((tab,i)=>{const r=L.tabs[i],on=v.tab===tab;box(c,r,12,on?'rgba(255,210,77,.2)':'rgba(255,255,255,.06)',on?'#FFD24D':'rgba(255,255,255,.16)',on?2:1);
  text(c,tab==='sign'?'每日签到':tab==='tasks'?'每日任务':'道具背包',r.x+r.width/2,r.y+r.height/2,r.width-10,14,on?'#FFD24D':'#C9D6EE',900,'center');
  if((tab==='sign'&&v.dots.sign)||(tab==='tasks'&&v.dots.tasks))dot(c,r.x+r.width-10,r.y+8);hits.push({rect:r,id:`tab:${tab}`});});
 const B=L.body;
 if(v.tab==='sign'){
  // 7 cells: 4 on top, 3 below (day 7, the big pack, is wider).
  const gap=8,cw=(B.width-gap*3)/4,ch=Math.min(104,Math.max(86,cw*1.15));
  v.sign.rewards.forEach((r,i)=>{const row=i<4?0:1,col=i<4?i:i-4,w=i===6?cw*2+gap:cw,cell={x:B.x+col*(cw+gap),y:B.y+row*(ch+gap),width:w,height:ch};
   const claimed=i<v.sign.index||(v.sign.signed&&i===v.sign.index),today=!v.sign.signed&&i===v.sign.index;
   box(c,cell,14,today?'rgba(255,210,77,.18)':claimed?'rgba(127,245,214,.08)':'rgba(255,255,255,.06)',today?'#FFD24D':claimed?'rgba(127,245,214,.5)':'rgba(255,255,255,.14)',today?2:1);
   text(c,i===6?'第 7 天 · 大礼包':`第 ${i+1} 天`,cell.x+cell.width/2,cell.y+16,cell.width-8,12,today?'#FFD24D':'#C9D6EE',800,'center');
   const icons=Object.values(r).filter(Boolean).length,size=Math.min(26,(cell.width-12)/Math.max(1,icons)-3);rewardIcons(c,r,cell.x+cell.width/2-(icons*(size+3)-3)/2+size/2,cell.y+ch*.48,size);
   text(c,claimed?'✓ 已领取':rewardText(r),cell.x+cell.width/2,cell.y+ch-16,cell.width-8,10,claimed?'#7FF5D6':'#EAF6FF',700,'center');});
  const by=B.y+ch*2+gap+18;text(c,`已累计签到 ${v.sign.count} 天 · 断签不清零`,B.x+B.width/2,by,B.width,12,'#A9C1DE',700,'center');
  if(!v.sign.signed){const half=(B.width-10)/2,claim={x:B.x,y:by+18,width:v.ads?half:B.width,height:46};button(c,claim,v.ads?'领取':'领取今日奖励',v.ads?'plain':'gold');hits.push({rect:claim,id:'sign:1'});
   if(v.ads){const twice={x:B.x+half+10,y:by+18,width:half,height:46};button(c,twice,'看视频双倍领取','film');hits.push({rect:twice,id:'sign:2'});}}
  else button(c,{x:B.x,y:by+18,width:B.width,height:46},'今日已签到，明天再来','mint');
 }else if(v.tab==='tasks'){
  // Short screens (320×568) squeeze rows so the chest still fits above the bottom edge.
  const gap=8,rowH=Math.max(60,Math.min(74,Math.floor((B.height-gap*4-74-18)/4))),chH=rowH<74?Math.max(64,rowH+4):84,k=rowH/74,bh=rowH<70?24:28;let y=B.y;
  for(const t of v.tasks){const r={x:B.x,y,width:B.width,height:rowH};box(c,r,14,t.claimed?'rgba(127,245,214,.07)':'rgba(255,255,255,.06)',t.done&&!t.claimed?'#FFD24D':'rgba(255,255,255,.14)',t.done&&!t.claimed?1.5:1);
   text(c,t.text,r.x+12,r.y+18*k,r.width*.56,14,'#FFFFFF',900);const end=rewardIcons(c,t.reward,r.x+20,r.y+44*k,18*Math.min(1,k+.1));text(c,rewardText(t.reward),end+2,r.y+44*k,r.width*.5-(end-r.x),11,'#FFD98A',700);
   const barW=r.width*.42,bx=r.x+12,byy=r.y+rowH-12;c.fillStyle='rgba(255,255,255,.12)';c.beginPath();c.roundRect(bx,byy,barW,5,2.5);c.fill();if(t.value>0){c.fillStyle=t.done?'#7FF5D6':'#7FD8FF';c.beginPath();c.roundRect(bx,byy,Math.max(5,barW*t.value/t.goal),5,2.5);c.fill();}
   text(c,`${t.value}/${t.goal}`,bx+barW+6,byy+2,60,10,'#A9C1DE',700);
   const bw=Math.min(118,r.width*.36),bxr=r.x+r.width-bw-10,top2=r.y+(rowH-bh*2-(rowH<70?4:6))/2;
   if(t.claimed)button(c,{x:bxr,y:r.y+(rowH-bh)/2,width:bw,height:bh},'✓ 已领取','mint');
   else if(!t.done)button(c,{x:bxr,y:r.y+(rowH-bh)/2,width:bw,height:bh},'进行中','dim');
   else{const a={x:bxr,y:v.ads?top2:r.y+(rowH-bh)/2,width:bw,height:bh};button(c,a,'领取',v.ads?'plain':'gold');hits.push({rect:a,id:`task:${t.id}:1`});
    if(v.ads){const d={x:bxr,y:top2+bh+(rowH<70?4:6),width:bw,height:bh};button(c,d,'双倍领取','film');hits.push({rect:d,id:`task:${t.id}:2`});}}
   y+=rowH+gap;}
  // Chest for finishing every task.
  const r={x:B.x,y,width:B.width,height:chH};const glow=c.createLinearGradient(0,y,0,y+chH);glow?.addColorStop(0,'rgba(255,201,58,.28)');glow?.addColorStop(1,'rgba(120,60,0,.25)');box(c,r,16,glow||'rgba(255,201,58,.2)','#FFC93A',v.chest.ready?2:1);
  // A little treasure chest.
  const cx=r.x+36,cy=r.y+chH/2;box(c,{x:cx-20,y:cy-8,width:40,height:24},5,'#B9651A','#5A2C00');box(c,{x:cx-22,y:cy-20,width:44,height:14},6,'#E08A2A','#5A2C00');c.fillStyle='#FFD24D';c.fillRect(cx-4,cy-12,8,14);
  if(v.chest.ready){c.globalAlpha=.5+.5*Math.sin(now/220);c.fillStyle='#FFF4C2';c.beginPath();c.arc(cx,cy-22,4,0,Math.PI*2);c.fill();c.globalAlpha=1;}
  text(c,'完成全部任务 · 宝箱',r.x+66,r.y+chH*.3,r.width*.5,14,'#FFE27A',900);text(c,rewardText(v.chest.reward),r.x+66,r.y+chH*.6,r.width*.5,12,'#FFF4C2',700);
  const bw=Math.min(118,r.width*.36),bxr=r.x+r.width-bw-10;
  const cbh=chH<84?26:28,one={x:bxr,y:r.y+(chH-cbh)/2,width:bw,height:cbh},ctop=r.y+(chH-cbh*2-6)/2;
  if(v.chest.claimed)button(c,one,'✓ 已领取','mint');
  else if(!v.chest.ready)button(c,one,'先完成任务','dim');
  else{const a=v.ads?{x:bxr,y:ctop,width:bw,height:cbh}:one;button(c,a,'打开宝箱',v.ads?'plain':'gold');hits.push({rect:a,id:'chest:1'});if(v.ads){const d={x:bxr,y:ctop+cbh+6,width:bw,height:cbh};button(c,d,'双倍领取','film');hits.push({rect:d,id:'chest:2'});}}
  if(y+chH+24<=B.y+B.height+8)text(c,'任务每天 0 点刷新',B.x+B.width/2,y+chH+16,B.width,11,'#7E93B5',600,'center');
 }else{
  // 2.41: five items (two trial cards); rows shrink on short screens so the whole bag stays visible.
  const n=v.items.length,gap=n>3?8:10,rowH=Math.max(66,Math.min(92,(B.height-58)/n-gap)),k=rowH/92;let y=B.y;
  for(const it of v.items){const r={x:B.x,y,width:B.width,height:rowH};box(c,r,16,'rgba(255,255,255,.06)','rgba(255,255,255,.14)');
   const trial=it.price<=0,icon=Math.min(40,rowH*.48);
   drawItemIcon(c,it.kind,r.x+34,r.y+rowH/2,icon);text(c,it.name,r.x+64,r.y+24*k,r.width*.5,16*Math.max(.88,k),'#FFFFFF',900);
   const bw=Math.min(132,r.width*.38);text(c,it.desc,r.x+64,r.y+46*k,r.width-64-bw-20,11,'#C9D6EE',600);
   text(c,`库存 ${it.count}/${it.cap}`,r.x+64,r.y+rowH-22*k,r.width*.4,13,it.count?'#7FF5D6':'#8FA6C8',900);
   // Two ways to stock up: a rewarded video (top) or shards (bottom, 2.28). Trial cards come from videos and sign-in only.
   const bh=Math.min(34,(rowH-26)/2+(trial?10:0)),b={x:r.x+r.width-bw-10,y:trial?r.y+(rowH-bh)/2:r.y+10*k,width:bw,height:bh},sb={x:b.x,y:r.y+rowH-10*k-bh,width:bw,height:bh};
   if(it.count>=it.cap)button(c,b,'已满','mint');else if(!v.ads)button(c,b,'任务和签到获得','dim');else if(it.videosLeft<=0)button(c,b,'今日已领完','dim');
   else{button(c,b,`+1（剩${it.videosLeft}次）`,'film');hits.push({rect:b,id:`item:${it.kind}`});}
   if(!trial){const afford=v.shards>=it.price&&it.count<it.cap;button(c,sb,`${it.price} 碎片换 1 个`,afford?'plain':'dim');if(it.count<it.cap)hits.push({rect:sb,id:`buy:${it.kind}`});}
   y+=rowH+gap;}
  text(c,'试用卡：在球球幻装点开未拥有的皮肤即可使用，每张免费 2 小时',B.x+B.width/2,y+6,B.width,11,'#FFD98A',700,'center');y+=18;
  const room=(dy:number)=>y+dy+6<=B.y+B.height;
  if(room(10))text(c,'道具每局使用上限不变：补给、救援各 1 次，复活最多 2 次',B.x+B.width/2,y+10,B.width,11,'#7E93B5',600,'center');
  if(room(28))text(c,'有库存时开局 / 压线 / 复活页直接使用，不用看视频',B.x+B.width/2,y+28,B.width,11,'#7E93B5',600,'center');
  if(room(46))text(c,`当前碎片 ${v.shards} · 碎片也可兑换道具`,B.x+B.width/2,y+46,B.width,11,'#FFD98A',700,'center');
 }
 c.restore();return hits;
}
