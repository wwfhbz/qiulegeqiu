import {expect,it} from 'vitest';
import {Boss,bossStages} from '../src/campaign/Boss';
import {CAMPAIGN_PATTERNS,Cell} from '../src/campaign/Patterns';
import {LEVELS,V110_LEVELS,V111_LEVELS,CHAPTER2_LEVELS,CHAPTER_SIZE,CHAPTERS} from '../src/Levels';
import {CampaignProgress,LEVEL_COUNT,MAX_STARS} from '../src/campaign/Progress';
import {Blocks} from '../src/Blocks';
import {C} from '../src/GameConfig';

const hitsOf=(l:typeof LEVELS[number])=>{const b=new Blocks();b.reset(l.obstacles??[],l);let n=l.pattern?.boss?.hp??0;for(let i=0;i<b.alive.length;i++)if(Number.isFinite(b.hp[i]))n+=b.hp[i];return n;};
it('1.11关卡表（第一章，冻结）：前两关与1.10相同，第3～12关为图案关，难度参数逐关加大，第8/12关有Boss',()=>{
 expect(V111_LEVELS).toHaveLength(12);expect(LEVELS.slice(0,12)).toEqual(V111_LEVELS);
 expect(V111_LEVELS[0]).toBe(V110_LEVELS[0]);expect(V111_LEVELS[1]).toBe(V110_LEVELS[1]);
 const later=V111_LEVELS.slice(2);expect(later.every(l=>!!l.pattern&&!!l.intro)).toBe(true);
 for(let i=1;i<later.length;i++){expect(later[i].speedScale).toBeGreaterThanOrEqual(later[i-1].speedScale);expect(later[i].paddleScale!).toBeLessThanOrEqual(later[i-1].paddleScale!);expect(later[i].exitWidth!).toBeLessThanOrEqual(later[i-1].exitWidth!);}
 expect(V111_LEVELS.filter(l=>l.pattern?.boss).map(l=>[l.number,l.pattern!.boss!.hp])).toEqual([[8,40],[12,80]]);
 // Total hits needed grow level by level (the boss level 8 is the mid-campaign peak).
 const hits=V111_LEVELS.map(hitsOf);
 for(let i=1;i<12;i++)if(i!==8)expect(hits[i]).toBeGreaterThan(hits[i-1]);
 expect(CAMPAIGN_PATTERNS).toHaveLength(12);
});
it('2.33第二章：第13～24关全是新图案，速度/挡板/开口/掉落逐关收紧且整体比第一章难，第18/24关Boss，第24关会补砖',()=>{
 expect(LEVELS).toHaveLength(24);expect(LEVELS.map(l=>l.number)).toEqual(Array.from({length:24},(_,i)=>i+1));
 expect(CHAPTER2_LEVELS).toEqual(LEVELS.slice(12));expect(CHAPTER_SIZE).toBe(12);expect(CHAPTERS).toHaveLength(2);
 expect(new Set(LEVELS.map(l=>l.name)).size).toBe(24);expect(CHAPTER2_LEVELS.every(l=>!!l.pattern&&!!l.intro&&l.gridSize===l.gridStep!-2)).toBe(true);
 for(let i=1;i<12;i++){const a=CHAPTER2_LEVELS[i-1],b=CHAPTER2_LEVELS[i];expect(b.speedScale).toBeGreaterThanOrEqual(a.speedScale);expect(b.paddleScale!).toBeLessThanOrEqual(a.paddleScale!);expect(b.exitWidth!).toBeLessThanOrEqual(a.exitWidth!);if(!b.pattern!.boss&&!a.pattern!.boss)expect(b.powerDropMultiplier!).toBeLessThan(a.powerDropMultiplier!);}
 // Chapter 2 opens a little gentler than the final boss but already faster than level 11; it ends well past chapter 1.
 const l11=LEVELS[10],last=LEVELS[23];expect(LEVELS[12].speedScale).toBeLessThan(LEVELS[11].speedScale);expect(LEVELS[12].speedScale).toBeGreaterThan(l11.speedScale-.05);
 expect(last.speedScale).toBeGreaterThan(LEVELS[11].speedScale);expect(last.exitWidth!).toBeLessThan(LEVELS[11].exitWidth!);
 // The paddle is always wider than the exit so the exit can be covered.
 for(const l of CHAPTER2_LEVELS)expect(112*l.paddleScale!).toBeGreaterThan(l.exitWidth!);
 expect(LEVELS.filter(l=>l.pattern?.boss).map(l=>[l.number,l.pattern!.boss!.hp,l.pattern!.boss!.shields.length])).toEqual([[8,40,1],[12,80,2],[18,60,2],[24,120,3]]);
 expect(LEVELS.filter(l=>l.pattern?.refill).map(l=>l.number)).toEqual([12,24]);
 // Each picture uses at least three brick kinds, and the hits needed rise level by level apart from the bosses.
 for(const l of CHAPTER2_LEVELS){const b=new Blocks();b.reset(l.obstacles??[],l);const kinds=new Set<number>();for(let i=0;i<b.alive.length;i++)if(b.alive[i])kinds.add(b.kinds[i]);expect(kinds.size).toBeGreaterThanOrEqual(3);expect(b.total).toBeGreaterThan(1500);}
 const hits=CHAPTER2_LEVELS.map(hitsOf),regular=hits.filter((_,i)=>!CHAPTER2_LEVELS[i].pattern!.boss);
 for(let i=1;i<regular.length;i++)expect(regular[i]).toBeGreaterThan(regular[i-1]);
 expect(regular.at(-1)!).toBeGreaterThan(Math.max(...V111_LEVELS.map(hitsOf)));
 // Boss shields sit inside the empty middle, clear of every brick.
 for(const l of CHAPTER2_LEVELS.filter(l=>l.pattern!.boss)){const boss=l.pattern!.boss!;for(const s of boss.shields)for(let a=0;a<360;a+=5){const r=s.radius+s.width/2+.01,u=boss.u+Math.sin(a*Math.PI/180)*r,v=boss.v-Math.cos(a*Math.PI/180)*r;expect(l.pattern!.cell(u,v)).toBe(0);}}
});
it('2.33进度：24关72星，旧存档的12关星星保留，第12关通关后开放第13关',()=>{
 expect(LEVEL_COUNT).toBe(24);expect(MAX_STARS).toBe(72);
 const saved:{v:string|null}={v:JSON.stringify({stars:[3,3,3,3,3,3,3,3,3,3,3,2],reached:12})};
 const p=new CampaignProgress({read:()=>saved.v,write:v=>{saved.v=v;}});expect(p.total).toBe(35);expect(p.unlocked(13)).toBe(true);expect(p.unlocked(14)).toBe(false);expect(p.frontier).toBe(13);
 expect(p.record(13,3)).toBe(true);expect(p.unlocked(14)).toBe(true);expect(JSON.parse(saved.v!).stars).toHaveLength(24);
});
it('Boss：钢盾实心处反弹不掉血，从缺口进入撞核心才掉血；半血/三分之一血进入下一阶段',()=>{
 const config=LEVELS[7].pattern!.boss!,boss=new Boss(config),shield=config.shields[0],r=shield.radius*C.arena.radius;
 // Aim at the solid part of the ring (opposite the gap) from outside: bounces outward, core untouched.
 const solid=boss.angles[0]+Math.PI,ball={x:boss.x+Math.cos(solid)*(r+shield.width*C.arena.radius/2+3),y:boss.y+Math.sin(solid)*(r+shield.width*C.arena.radius/2+3),vx:-Math.cos(solid)*400,vy:-Math.sin(solid)*400,radius:C.ball.radius};
 expect(boss.collide(ball)).toBe('shield');expect(ball.vx*Math.cos(solid)+ball.vy*Math.sin(solid)).toBeGreaterThan(0);expect(boss.hp).toBe(40);
 // Touching the core reflects the ball; damage() is the per-hit rule.
 const inside={x:boss.x+boss.radius+C.ball.radius-1,y:boss.y,vx:-400,vy:0,radius:C.ball.radius};expect(boss.collide(inside)).toBe('core');expect(inside.vx).toBeGreaterThan(0);
 expect(bossStages(config)).toEqual([20]);for(let i=0;i<19;i++)expect(boss.damage()).toBeUndefined();expect(boss.damage()).toBe(1);expect(boss.stage).toBe(1);
 const final=new Boss(LEVELS[11].pattern!.boss!);expect(bossStages(final.config)).toEqual([54,27]);
 // Rings turn deterministically each tick and faster after a stage.
 const a0=boss.angles[0];boss.update(C.step);expect(boss.angles[0]).toBeCloseTo(a0+config.shields[0].speed*1.6*C.step,10);
});
it('第12关补砖带只在空格补2下硬砖；钢砖不计入过关数',()=>{
 const b=new Blocks();b.reset([],LEVELS[11]);expect(b.refillCells.length).toBeGreaterThan(50);
 const total=b.total,remaining=b.remaining;expect(b.refill(b.refillCells)).toHaveLength(0);
 for(const i of b.refillCells.slice(0,10)){b.crush=true;b.hit(i);}b.crush=false;
 const revived=b.refill(b.refillCells);expect(revived).toHaveLength(10);expect(b.total).toBe(total+10);expect(b.remaining).toBe(remaining);expect(revived.every(i=>b.kinds[i]===Cell.Hard2&&b.hp[i]===2)).toBe(true);
});
