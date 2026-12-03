import {OCEAN} from '../../shared/VisualTheme';
/**
 * 2.32 新手引导 (WeChat), in the style of most casual mini games: a dimmed screen with one spotlight, an animated
 * finger, one short sentence, and the player actually doing the action before the guide moves on.
 *
 * - First run: two hands-on steps before the first launch — slide to move the paddle (done only after a real slide),
 *   then tap to launch.
 * - Situational tips, each shown once, the first time it matters (the game pauses; a tap continues):
 *   the first falling power-up, the first lost ball, and the sinking wall on the first endless run.
 * - "跳过引导" skips everything; 设置 → 重看新手引导 brings it back.
 */
export type TipKind='power'|'lost'|'sink';
export const TUTORIAL_KEY='qiulegeqiu:wechat-tutorial:v1';
/** How far (world units) the paddle must be slid before the launch step. */
export const MOVE_GOAL=90;
interface Saved {basics:boolean;power:boolean;lost:boolean;sink:boolean;replay?:boolean}
/**
 * 2.40.1: what the player has already done, read from the real save (it comes back with the cloud save on a new
 * phone, unlike the guide's own record). Veterans never get the guide, not even the situational tips.
 */
export interface Experience {runs:number;cleared:number;endless:boolean}
const VETERAN_RUNS=3;
export interface TutorialStore {read(key:string):unknown;write(key:string,value:unknown):void}
export interface Spot {x:number;y:number;width:number;height:number;round:number}
export interface Tip {kind:TipKind;title:string;lines:string[];spot:Spot}
export const TIP_TEXT:Readonly<Record<TipKind,{title:string;lines:string[]}>>={
 power:{title:'接住道具',lines:['砖块里会掉出道具，用挡板接住','多球、加宽、闪电、火球……都能帮你更快清砖']},
 lost:{title:'小心底部开口',lines:['小球从底部开口掉出去会失去一条命','用挡板挡住它，别让它溜走']},
 sink:{title:'砖墙会下沉',lines:['无尽模式的砖墙会一行行往下压','压住虚线 10 秒会扣命，顶栏显示下一行下沉的进度']},
};
export class Tutorial {
 private saved:Saved;
 /** Hands-on first-run step, if any. */
 step:'move'|'launch'|undefined;
 /** Paddle distance slid during the move step. */
 moved=0;
 /** Situational tip on screen (the game is paused or waiting). */
 tip?:Tip;
 private seen:Experience;
 private experience:()=>Experience;
 /** `history`: the player's record (a boolean is the old "has finished a run" flag). */
 constructor(private store:TutorialStore,history:boolean|(()=>Experience)){const v=store.read(TUTORIAL_KEY) as Partial<Saved>|undefined;
  this.experience=typeof history==='function'?history:()=>history?{runs:VETERAN_RUNS,cleared:VETERAN_RUNS,endless:true}:{runs:0,cleared:0,endless:false};
  this.saved={basics:v?.basics===true,power:v?.power===true,lost:v?.lost===true,sink:v?.sink===true,replay:v?.replay===true};this.seen=this.read();this.settle();}
 private read():Experience{try{return this.experience();}catch{return {runs:0,cleared:0,endless:false};}}
 /** Mark what the player's record proves they already know (unless they asked to see the guide again). */
 private settle(){if(this.saved.replay)return;const e=this.seen,before=JSON.stringify(this.saved);
  if(e.runs>=1||e.cleared>=1||e.endless)this.saved.basics=true;
  if(e.runs>=VETERAN_RUNS||e.cleared>=2){this.saved.power=true;this.saved.lost=true;}
  if(e.endless)this.saved.sink=true;
  if(JSON.stringify(this.saved)!==before)this.save();}
 private save(){try{this.store.write(TUTORIAL_KEY,this.saved);}catch{/* the guide is optional */}}
 /** A fresh run is ready to launch: start the hands-on steps if the player has never done them. */
 beginRun(){if(!this.step&&!this.tip){this.seen=this.read();this.settle();}if(!this.saved.basics&&!this.step){this.step='move';this.moved=0;}}
 /** The paddle moved by dx (world units) while the move step is active. */
 onSlide(dx:number){if(this.step!=='move')return;this.moved+=Math.abs(dx);if(this.moved>=MOVE_GOAL)this.step='launch';}
 /** While sliding is being taught, a touch must not launch the ball. */
 get holdsLaunch(){return this.step==='move';}
 /** The ball was launched: the hands-on steps are done. */
 onLaunch(){if(!this.step)return;this.step=undefined;this.saved.basics=true;this.save();}
 wants(kind:TipKind){return this.saved.basics&&!this.saved[kind]&&!this.tip;}
 show(kind:TipKind,spot:Spot){if(!this.wants(kind))return false;this.tip={kind,...TIP_TEXT[kind],spot};this.saved[kind]=true;this.save();return true;}
 dismiss(){const had=!!this.tip;this.tip=undefined;return had;}
 skip(){this.step=undefined;this.tip=undefined;this.saved={basics:true,power:true,lost:true,sink:true};this.save();}
 reset(){this.saved={basics:false,power:false,lost:false,sink:false,replay:true};this.step=undefined;this.tip=undefined;this.save();}
 get active(){return !!this.step||!!this.tip;}
 get done(){return this.saved.basics&&this.saved.power&&this.saved.lost&&this.saved.sink;}
}

type Ctx=CanvasRenderingContext2D;
function text(c:Ctx,value:string,x:number,y:number,max:number,size:number,color:string,weight=800){c.font=`${weight} ${size}px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(value,x,y,Math.max(1,max));}
/** Dim everything except one rounded spotlight (even-odd fill), with a soft glowing edge. */
export function spotlight(c:Ctx,width:number,height:number,s:Spot,now:number){
 c.save();c.fillStyle='rgba(2,4,14,.68)';c.beginPath();c.rect(0,0,width,height);c.roundRect(s.x,s.y,s.width,s.height,s.round);c.fill('evenodd');
 const pulse=.55+.45*Math.sin(now/260);c.strokeStyle=`rgba(255,226,122,${.5+.4*pulse})`;c.lineWidth=2.5;c.setLineDash?.([8,6]);c.lineDashOffset=-now/40;c.beginPath();c.roundRect(s.x,s.y,s.width,s.height,s.round);c.stroke();c.setLineDash?.([]);c.restore();}
/** An animated fingertip: a bright dot with a ripple, used for "slide" (moving) and "tap" (pulsing in place). */
export function finger(c:Ctx,x:number,y:number,now:number,tap:boolean){
 c.save();const t=(now%1100)/1100;if(tap){c.globalAlpha=1-t;c.strokeStyle='#FFE27A';c.lineWidth=3;c.beginPath();c.arc(x,y,10+t*26,0,Math.PI*2);c.stroke();c.globalAlpha=1;}
 const g=c.createRadialGradient(x,y,2,x,y,18);g?.addColorStop(0,'rgba(255,255,255,.95)');g?.addColorStop(1,'rgba(255,226,122,0)');c.fillStyle=g||'rgba(255,255,255,.8)';c.beginPath();c.arc(x,y,18,0,Math.PI*2);c.fill();
 c.fillStyle='#FFFFFF';c.beginPath();c.arc(x,y,7,0,Math.PI*2);c.fill();c.restore();}
/** A speech card above or below the spotlight; returns the card rect. */
export function card(c:Ctx,width:number,title:string,lines:string[],anchorY:number,above:boolean,footer?:string){
 const w=Math.min(320,width-32),h=58+lines.length*20+(footer?26:0),x=(width-w)/2,y=above?anchorY-h-16:anchorY+16;
 c.save();c.fillStyle='rgba(201,119,10,.9)';c.beginPath();c.roundRect(x,y+4,w,h,18);c.fill();
 const bg=c.createLinearGradient(0,y,0,y+h);bg?.addColorStop(0,'#1F2560');bg?.addColorStop(1,'#12163F');c.fillStyle=bg||'#161B4A';c.beginPath();c.roundRect(x,y,w,h,18);c.fill();
 c.strokeStyle='rgba(255,226,122,.7)';c.lineWidth=1.5;c.stroke();
 text(c,title,width/2,y+24,w-24,17,'#FFE27A',900);lines.forEach((line,i)=>text(c,line,width/2,y+50+i*20,w-24,13,'#EAF6FF',600));
 if(footer)text(c,footer,width/2,y+h-16,w-24,12,'#A9C1DE',700);c.restore();return {x,y,width:w,height:h};}
