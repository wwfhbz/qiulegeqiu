import {socialLog,socialEnvironment} from './Diagnostics';
import {label} from '../../../src/online/ranking/RowPaint';
import type {CanvasSurface} from '../../../src/platform/Contracts';
import type {Wx,OpenContext} from '../Platform';
import {inside,type Rect} from '../Layout';
import {RankingCanvas,type FriendFrame,type RankingView} from '../RankingCanvas';
import type {AvatarCache} from './AvatarCache';
import {FRIEND_COLUMNS,FRIEND_LABELS,type SocialMode} from './Protocol';
export interface FriendActions {global:()=>void;tab:(mode:SocialMode)=>void;close:()=>void;invite:()=>void;retry:()=>void;status:()=>string;personal:(mode:SocialMode)=>FriendFrame['personal']}
/** Rows only shape the frame (the open-data canvas paints the real friends into the body). */
const FRAME_ROWS=Array.from({length:10},(_,i)=>({rank:i+1}));
/**
 * 2.40: the friend board uses the global board's frame and art (title, tabs, column header, personal card, buttons).
 * Its body is the open-data canvas, which paints the friend rows with the same row art. Two tabs: 好友·无尽 (scores)
 * and 好友·闯关 (how far each friend has come). Permission is asked on entry; there is no settings button any more.
 */
export class FriendBoard {
 body:Rect={x:0,y:0,width:0,height:0};private open?:OpenContext;private key='';private active=true;private allowed=false;private message='正在检查朋友信息权限…';private frame:RankingCanvas;
 /** 2.45: the next show is from 刷新, so the open-data side reads again instead of using its cache (still throttled there). */
 private force=false;
 /**
  * 2.49.1: on a phone the open-data context can still be starting when the first 'show' is posted, and that message is
  * lost (the board stayed on 正在读取 until another tab was tapped). The same 'show' is sent again a few times shortly
  * after; the open-data side treats a repeat as a redraw from its cache.
  */
 private shownAt=0;private resent=0;private lastShow?:Record<string,unknown>;static readonly RESEND_MS=[300,1000,2500,5000] as const;
 constructor(private wx:Wx,readonly mode:SocialMode,private actions:FriendActions,avatars?:AvatarCache,cacheFactory?:()=>CanvasSurface){socialEnvironment(wx);try{this.open=wx.getOpenDataContext?.();}catch(e){socialLog('getOpenDataContext',e,mode);}
  const view:RankingView={state:'ready',items:FRAME_ROWS as RankingView['items'],offset:0,nextOffset:null,friends:{title:'好友排行榜',labels:FRIEND_LABELS[mode],columns:FRIEND_COLUMNS[mode],personal:actions.personal(mode)}};
  this.frame=new RankingCanvas(view,[
   {label:'全球榜',tab:true,run:actions.global},
   {label:'好友·无尽',tab:true,disabled:mode==='endless',run:()=>actions.tab('endless')},
   {label:'好友·闯关',tab:true,disabled:mode==='campaign',run:()=>actions.tab('campaign')},
   {label:'邀请好友',run:actions.invite},
   {label:'刷新',run:()=>{this.force=true;this.block('正在刷新好友榜…');actions.retry();}},
   {label:'关闭',run:actions.close},
  ],undefined,cacheFactory,avatars);
 }
 private send(message:Record<string,unknown>){try{this.open?.postMessage(message);}catch(e){socialLog('postMessage',e,this.mode);this.open=undefined;this.key='';}}
 hide(){this.active=false;this.send({type:'hide'});}
 resume(){this.active=true;this.block('正在重新检查朋友信息权限…');this.actions.retry();}
 allow(){this.allowed=true;this.message='';this.key='';if(!this.open)try{this.open=this.wx.getOpenDataContext?.();}catch(e){socialLog('getOpenDataContext',e,this.mode);}}
 block(message:string){this.allowed=false;this.message=message;this.key='';this.send({type:'hide'});}
 scroll(dy:number,x:number,y:number){if(this.active&&this.allowed&&inside(this.body,x,y))this.send({type:'scroll',dy});}
 tap(x:number,y:number){this.frame.tap(x,y);}
 /** Tappable controls with their rectangles (tests and layout checks). */
 get hits(){return this.frame.hits;}
 /** Labels of the tappable controls (tests and diagnostics). */
 get labels(){return this.frame.hits.length?['全球榜','好友·无尽','好友·闯关','邀请好友','刷新','关闭']:[];}
 draw(c:CanvasRenderingContext2D,width:number,top:number,bottom:number,ratio=1,now=0,art?:CanvasImageSource){if(!this.active)return;
  // 2.44: while the open-data canvas is live it also paints the player's own WeChat avatar + nickname on the personal
  // card (WeChat gives them to the open-data context without any authorization); the main canvas cannot read them.
  const personal=this.actions.personal(this.mode),native=this.allowed&&!!this.open;this.frame.view.friends!.personal=native?{...personal,native:true}:personal;
  this.frame.draw(c,width,top,bottom,now,false,false,art,ratio);this.body=this.frame.body;const s=this.frame.pixelScale,u=1/s,strip=this.frame.personalStrip;
  const key=[width,top,bottom,ratio,strip.width,strip.height].join(':');
  if(this.allowed&&this.open&&key!==this.key){this.key=key;try{this.open.canvas.width=Math.ceil(Math.max(this.body.width,strip.width)*ratio);this.open.canvas.height=Math.ceil((this.body.height+strip.height)*ratio);this.lastShow={type:'show',mode:this.mode,width:this.body.width,height:this.body.height,ratio,scale:s,stripWidth:strip.width,stripHeight:strip.height,selfName:personal.name,force:this.force};this.send(this.lastShow);this.force=false;this.shownAt=Date.now();this.resent=0;}catch(e){socialLog('sharedCanvas',e,this.mode);this.open=undefined;}}
  if(this.allowed&&this.open&&this.lastShow&&this.resent<FriendBoard.RESEND_MS.length&&Date.now()-this.shownAt>=FriendBoard.RESEND_MS[this.resent]){this.resent++;this.send({...this.lastShow,force:false,repeat:true});}
  if(this.allowed&&this.open){try{const img=this.open.canvas as unknown as CanvasSurface as CanvasImageSource;c.drawImage(img,0,0,Math.ceil(this.body.width*ratio),Math.ceil(this.body.height*ratio),this.body.x,this.body.y,this.body.width,this.body.height);
    if(strip.width>0&&strip.height>0)c.drawImage(img,0,Math.ceil(this.body.height*ratio),Math.ceil(strip.width*ratio),Math.ceil(strip.height*ratio),strip.x,strip.y,strip.width,strip.height);}catch(e){socialLog('drawSharedCanvas',e,this.mode);this.open=undefined;}return;}
  // Not shown yet: the reason in the body, in the board's own lettering.
  c.save();c.translate(this.body.x,this.body.y);c.scale(s,s);const W=this.body.width*u;
  const lines=this.open?wrap(c,this.message,W-24*u,13*u):['当前微信环境暂不支持好友榜'];
  lines.forEach((line,i)=>label(c,line,12*u,(30+i*22)*u,W-24*u,13*u,'#fff0ac','left'));
  const tip=this.open?this.actions.status():'可继续查看全球榜和单机游玩';label(c,tip,12*u,(30+lines.length*22+12)*u,W-24*u,10*u,'#c6c5ed','left');c.restore();
 }
}
/** Break a long status message into lines that fit (long errors were shrunk to unreadable size on one line). */
function wrap(c:CanvasRenderingContext2D,text:string,max:number,size:number){c.font=`900 ${size}px "Microsoft YaHei",sans-serif`;const lines:string[]=[];let line='';
 for(const ch of text){const next=line+ch,w=Number(c.measureText(next)?.width);if(line&&Number.isFinite(w)&&w>max){lines.push(line);line=ch;}else line=next;}
 if(line)lines.push(line);return lines.slice(0,5);}
