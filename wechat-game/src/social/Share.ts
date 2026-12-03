import {GAME_NAME} from '../../../shared/Brand';
import {drawShareCard,SHARE_CARD,type ShareScene} from './ShareCard';
import {context} from '../CanvasAdapter';
import type {Wx} from '../Platform';
import type {SocialMode} from './Protocol';
export interface ShareScore {mode:SocialMode;score:number;/** e.g. 第 12 阶段 / 第 5 关 */detail?:string}
export const shareTitle=(s:ShareScore)=>`我在《${GAME_NAME}》${s.mode==='campaign'?'闯关':'无尽'}模式获得 ${s.score} 分，你能超过我吗？`;
/** Score share: the 2.37 superhero card with this run's mode, stage/level and score. */
export async function scoreShare(wx:Wx,score:ShareScore,scene?:ShareScene){
 const canvas=wx.createCanvas();canvas.width=SHARE_CARD.width;canvas.height=SHARE_CARD.height;drawShareCard(context(canvas),{mode:score.mode,score:score.score,detail:score.detail},scene);
 const imageUrl=await new Promise<string|undefined>(resolve=>{let settled=false;const timer=setTimeout(()=>finish(),3000);const finish=(path?:string)=>{if(settled)return;settled=true;clearTimeout(timer);resolve(path);};try{if(!canvas.toTempFilePath){finish();return;}canvas.toTempFilePath({success:r=>finish(r.tempFilePath),fail:()=>finish()});}catch{finish();}});
 return {title:shareTitle(score),imageUrl,query:'source=score&mode='+score.mode};
}
