import {describe,expect,it} from 'vitest';
import {CHAPTER2_LEVELS} from '../src/Levels';
import {Blocks} from '../src/Blocks';
import {C} from '../src/GameConfig';
import {obstaclePose,sweptBounds} from '../src/ObstacleGeometry';
import {Physics} from '../src/Physics';

/** 2.35: chapter 2 brings back the bar layouts of the original ten levels (横梁, 十字迷阵, 双轨, 旋转屏障 …). */
describe('第二章挡杆',()=>{
 it('第13～24关每关都有挡杆，机关数总体逐关增加，含旋转十字和固定十字',()=>{
  const counts=CHAPTER2_LEVELS.map(l=>l.obstacles?.length??0);expect(counts.every(n=>n>=1)).toBe(true);
  const regular=CHAPTER2_LEVELS.filter(l=>!l.pattern!.boss).map(l=>l.obstacles!.length);expect(regular[0]).toBe(1);expect(regular.at(-1)).toBe(4);
  const kinds=(n:number)=>CHAPTER2_LEVELS[n-13].obstacles!.map(o=>o.kind);
  expect(kinds(13)).toEqual(['fixed']);expect(kinds(14)).toEqual(['rotating','rotating']);expect(kinds(16)).toEqual(['moving']);expect(kinds(23)).toEqual(['fixed','fixed','moving','rotating']);
  const cross=CHAPTER2_LEVELS[4].obstacles!;expect(cross.map(o=>o.angle)).toEqual([0,Math.PI/2]);
  const spin=CHAPTER2_LEVELS[1].obstacles!;expect(spin[0].x).toBe(spin[1].x);expect(spin[0].y).toBe(spin[1].y);expect(spin[1].angle-spin[0].angle).toBeCloseTo(Math.PI/2,10);
 });
 for(const level of CHAPTER2_LEVELS)it(`第${level.number}关：机关运动范围在球场内、不与砖块重叠、离出口有距离且留有通路`,()=>{
  const blocks=new Blocks();blocks.reset(level.obstacles??[],level);
  for(const obstacle of level.obstacles??[]){const bounds=sweptBounds(obstacle,C.ball.radius);expect(bounds.bottom).toBeLessThan(C.arena.y+C.arena.radius-15);
   for(let t=0;t<12;t+=.2){const pose=obstaclePose(obstacle,t,{x:0,y:0,angle:0,vx:0,vy:0,omega:0});const half=(obstacle.length-obstacle.thickness)/2;for(const sign of [-1,1])expect(Math.hypot(pose.x+sign*half*Math.cos(pose.angle)-C.arena.x,pose.y+sign*half*Math.sin(pose.angle)-C.arena.y)+obstacle.thickness/2+C.ball.radius).toBeLessThan(C.arena.radius);}
   const reserved=sweptBounds(obstacle,C.ball.radius*2+2);for(let i=0;i<blocks.alive.length;i++)if(blocks.alive[i]){const x=blocks.left+i%blocks.cols*blocks.step,y=blocks.top+Math.floor(i/blocks.cols)*blocks.step;expect(x+blocks.size<=reserved.left||x>=reserved.right||y+blocks.size<=reserved.top||y>=reserved.bottom).toBe(true);}
  }
  const step=5,queue:[number,number][]=[[400,835]],seen=new Set(['400,835']);let reachable=false;
  for(let head=0;head<queue.length;head++){const [x,y]=queue[head];if(y<=660){reachable=true;break;}for(const [dx,dy] of [[step,0],[-step,0],[0,step],[0,-step]]){const nx=x+dx,ny=y+dy,key=`${nx},${ny}`;if(seen.has(key)||ny<650||ny>835||Math.hypot(nx-C.arena.x,ny-C.arena.y)>C.arena.radius-C.ball.radius-1)continue;seen.add(key);if((level.obstacles??[]).some(o=>{const r=sweptBounds(o,C.ball.radius+1);return nx>r.left&&nx<r.right&&ny>r.top&&ny<r.bottom;}))continue;queue.push([nx,ny]);}}
  expect(reachable).toBe(true);
 });
 it('旋转十字：两根杆同心转动，始终互相垂直',()=>{
  const p=new Physics();p.level=CHAPTER2_LEVELS[1];p.reset();const [a,b]=p.obstacles.items;
  for(let i=0;i<300;i++)p.advance(C.step);expect(Math.abs(Math.cos(b.angle-a.angle))).toBeLessThan(1e-9);expect(a.x).toBe(b.x);expect(a.y).toBe(b.y);
 });
});
