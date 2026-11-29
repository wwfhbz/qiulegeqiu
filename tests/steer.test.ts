import {expect,it} from 'vitest';
import {RelativeSteer} from '../src/Steer';
import {Game} from '../src/Game';
import {C} from '../src/GameConfig';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';

it('相对操控：按下不动，滑多少挡板目标就移多少；抬起后重新按下从当前位置继续',()=>{
 const g=new Game(),s=new RelativeSteer(()=>g.physics),p=g.physics;const start=p.targetX;
 s.start(700);expect(p.targetX).toBe(start);
 s.move(730);expect(p.targetX).toBeCloseTo(start+30,9);s.move(690);expect(p.targetX).toBeCloseTo(start-10,9);
 s.end();s.start(100);expect(p.targetX).toBeCloseTo(start-10,9);s.move(120);expect(p.targetX).toBeCloseTo(start+10,9);
 // Pushing past the wall clamps; sliding back moves away from the wall at once (no dead zone).
 s.move(5000);const wall=p.targetX;s.move(4990);expect(p.targetX).toBeCloseTo(wall-10,9);
});
it('微信：点球场任意位置挡板都不跳过去；按住滑动时挡板平滑跟随，可一直操控',()=>{
 const f=wxFixture(),app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});
 try{(app as unknown as {chooseMode(m:string):void}).chooseMode('endless');let now=100;app.frame(now);
  const v=(app as unknown as {view:{arena:{x:number;y:number;width:number;height:number}}}).view,y=v.arena.y+v.arena.height-20,p=app.game.physics;
  const sx=(world:number)=>v.arena.x+world/C.width*v.arena.width;
  app.game.start();const before=p.targetX;
  // Tap far right and far left: the paddle target stays where it was.
  f.events.down(f.touch(1,sx(760),y));expect(p.targetX).toBe(before);f.events.up(f.touch(1,sx(760),y));
  f.events.down(f.touch(2,sx(40),y));expect(p.targetX).toBe(before);
  // Hold and slide right a little at a time: the target follows the slide, the paddle glides there.
  for(let i=1;i<=10;i++){f.events.move(f.touch(2,sx(40+i*10),y));now+=16;app.frame(now);}
  expect(p.targetX-before).toBeGreaterThan(85);expect(p.targetX-before).toBeLessThan(115);expect(p.paddleX).toBeGreaterThan(before);
  f.events.up(f.touch(2,sx(140),y));const held=p.targetX;
  f.events.down(f.touch(3,sx(700),y));expect(p.targetX).toBe(held);
 }finally{app.dispose();}
});
