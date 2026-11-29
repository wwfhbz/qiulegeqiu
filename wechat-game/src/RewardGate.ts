import type {RewardResult} from './Ads';
/**
 * One reward per fully watched rewarded video (2.22).
 * - Only one video at a time: a second tap while one is playing or settling is ignored ('busy').
 * - Each video gets a ticket; its reward can be granted once, even if the platform reports the close twice.
 * - Nothing is ever taken away: an early close, a load error or no fill simply grants nothing.
 */
export class RewardGate {
 private inFlight=false;private seq=0;private granted=new Set<number>();
 get busy(){return this.inFlight;}
 /**
  * Show a video through `show` and call `grant` exactly once if (and only if) it was watched to the end.
  * Returns the platform result, or 'busy' when another video is already in progress.
  */
 async run(show:()=>Promise<RewardResult>,grant:()=>void):Promise<RewardResult|'busy'>{
  if(this.inFlight)return 'busy';
  this.inFlight=true;const ticket=++this.seq;
  try{
   let result:RewardResult;try{result=await show();}catch{result='unavailable';}
   if(result==='rewarded'&&this.claim(ticket))grant();
   return result;
  }finally{this.inFlight=false;}
 }
 /** True the first time a ticket is claimed; every later claim of the same ticket is refused. */
 claim(ticket:number){if(this.granted.has(ticket))return false;this.granted.add(ticket);if(this.granted.size>64)this.granted.delete(Math.min(...this.granted));return true;}
}
