import type {Wx} from './Platform';
type Rect={x:number;y:number;width:number;height:number};
/** Official 游戏圈 icon colours (wx.createGameClubButton type 'image'). */
export type ClubIcon='green'|'white'|'dark'|'light';
/**
 * 2.46 游戏圈 entry: WeChat's native button sits on top of the canvas, so it is placed only while the main screen is in
 * view and destroyed everywhere else (it would otherwise float over the game, panels and dialogs).
 */
export class GameClub {
 private button?:{show?():void;hide?():void;destroy():void};private key='';
 constructor(private wx:Wx,private icon:ClubIcon='green'){}
 get supported(){return !!this.wx.createGameClubButton&&this.wx.canIUse?.('createGameClubButton')!==false;}
 get placed(){return !!this.button;}
 /** Put the button on `rect` (screen pixels), or remove it with undefined. Cheap to call every frame. */
 place(rect?:Rect){const key=rect&&this.supported?[rect.x,rect.y,rect.width,rect.height].map(Math.round).join(','):'';if(key===this.key)return;this.key=key;this.clear();
  if(!rect||!key)return;
  try{this.button=this.wx.createGameClubButton!({type:'image',icon:this.icon,style:{left:Math.round(rect.x),top:Math.round(rect.y),width:Math.round(rect.width),height:Math.round(rect.height)}});}catch{this.button=undefined;}}
 clear(){try{this.button?.destroy();}catch{/* optional native UI */}this.button=undefined;}
 dispose(){this.key='';this.clear();}
}
