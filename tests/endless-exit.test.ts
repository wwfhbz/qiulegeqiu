import {it,expect} from 'vitest';
import {Game} from '../src/Game';
import {C} from '../src/GameConfig';
import {EndlessField} from '../src/endless/EndlessField';
import {ENDLESS_V10,ENDLESS_V11,ENDLESS_CURRENT,ENDLESS_LEVEL,ENDLESS,endlessExitHalfWidth,endlessVersion} from '../src/endless/EndlessRules';
import {ENDLESS_RULES_VERSION,ENDLESS_V10_RULES_VERSION,SUPPORTED_RULES_VERSIONS} from '../shared/Challenge';
import {arenaWall,inExitSector,wallForLevel} from '../src/ArenaGeometry';

const sinkTo=(g:Game,stage:number)=>{g.physics.endless!.descents=(stage-1)*ENDLESS.rowsPerStage;};
it('1.10 为当前无尽规则：出口从第 4 阶段起每 3 阶段变宽一次，共 13 级，第 40 阶段开满',()=>{
 expect(ENDLESS_CURRENT).toBe(ENDLESS_V11);expect(endlessVersion(ENDLESS_V11)).toBe(ENDLESS_RULES_VERSION);expect(ENDLESS_RULES_VERSION).toBe('endless-1.10.0-1l-exit-v11');
 expect(SUPPORTED_RULES_VERSIONS).toContain(ENDLESS_V10_RULES_VERSION);
 const start=(ENDLESS_LEVEL.exitWidth!+C.arena.wallWidth)/2;
 for(const s of [1,2,3])expect(endlessExitHalfWidth(ENDLESS_V11,s)).toBeCloseTo(start,5);
 const widths=Array.from({length:60},(_,i)=>endlessExitHalfWidth(ENDLESS_V11,i+1));
 for(let i=1;i<widths.length;i++)expect(widths[i]).toBeGreaterThanOrEqual(widths[i-1]);// never shrinks
 expect(new Set(widths).size).toBe(14);// start + 13 steps
 expect(endlessExitHalfWidth(ENDLESS_V11,4)).toBeGreaterThan(start);expect(endlessExitHalfWidth(ENDLESS_V11,39)).toBeLessThan(206.3);
 expect(endlessExitHalfWidth(ENDLESS_V11,40)).toBe(206.3);expect(endlessExitHalfWidth(ENDLESS_V11,100)).toBe(206.3);
 // Each step is the same size (gradual), about 19px of visible gap.
 const steps=[...new Set(widths)].map((w,i,a)=>i?w-a[i-1]:0).slice(1);for(const d of steps)expect(d).toBeCloseTo(9.66,0);
 // Frozen 1.9 keeps the fixed opening.
 expect(endlessExitHalfWidth(ENDLESS_V10,40)).toBeCloseTo(start,5);
});
it('开满时出口两端正好落在无尽失败线（压线线）上，不会更低也不超过',()=>{
 const f=new EndlessField();f.start(1,ENDLESS_V11);const deathY=f.top+(f.floorRow+1)*f.step-1;
 const full=arenaWall(206.3);expect(full.endpointY).toBeGreaterThanOrEqual(deathY);expect(full.endpointY-deathY).toBeLessThan(.5);
 expect(arenaWall(206.4).endpointY).toBeLessThan(deathY+.1);
});
it('游戏内的墙随阶段变宽；新的一局重新从窄出口开始；冻结的 1.9 回放出口不变',()=>{
 const g=new Game();g.setMode('endless');const narrow=g.physics.wall.exitHalfWidth;expect(narrow).toBeCloseTo(80.7,5);
 sinkTo(g,10);expect(g.reachedLevel).toBe(10);const mid=g.physics.wall.exitHalfWidth;expect(mid).toBe(endlessExitHalfWidth(ENDLESS_V11,10));expect(mid).toBeGreaterThan(narrow);
 // A ball straight below the centre between the old and new edge now falls out.
 const dx=(narrow+mid)/2,dy=C.arena.radius*.95;expect(inExitSector(dx,dy,arenaWall(narrow))).toBe(false);expect(inExitSector(dx,dy,g.physics.wall)).toBe(true);
 sinkTo(g,45);expect(g.physics.wall.exitHalfWidth).toBe(206.3);
 g.reset();expect(g.physics.wall.exitHalfWidth).toBeCloseTo(80.7,5);
 const old=new Game();old.setMode('endless');const f=new EndlessField();f.variant=ENDLESS_V10;old.physics.useField(f);old.physics.reset();sinkTo(old,30);expect(old.physics.wall.exitHalfWidth).toBeCloseTo(80.7,5);
 const camp=new Game();expect(camp.physics.wall).toBe(wallForLevel(camp.levels.current));// campaign unchanged
});
