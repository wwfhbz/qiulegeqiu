import type {PowerProfile} from './PowerRules';
import {TUTORIAL_POWERS,type BrickPowerConfig} from './BrickPowerRules';
import {LEGACY_LEVELS} from './LegacyLevels';
import {CAMPAIGN_PATTERNS,CHAPTER2_PATTERNS,type Pattern} from './campaign/Patterns';
export type ObstacleKind = 'fixed'|'moving'|'rotating';
export interface ObstacleConfig {
  readonly id:string;readonly kind:ObstacleKind;readonly x:number;readonly y:number;readonly length:number;readonly thickness:number;readonly angle:number;
  readonly amplitude?:number;readonly speed?:number;readonly phase?:number;readonly angularSpeed?:number;
}
export interface LevelConfig {readonly brickPowers?:BrickPowerConfig;readonly number:number;readonly name:string;readonly speedScale:number;readonly obstacles?:readonly ObstacleConfig[];readonly legacyNumber?:number;readonly brickCount?:number;readonly gridStep?:number;readonly gridSize?:number;readonly exitWidth?:number;/** V1.9+: bricks fill the whole bowl down to this many px above its bottom (instead of the top 80%). */readonly fullFloorGap?:number;readonly paddleScale?:number;readonly powerProfile?:PowerProfile;readonly powerDropMultiplier?:number;readonly autoAdvance?:boolean;/** Campaign 1.11+: picture layout (brick kinds per cell) and optional boss. */readonly pattern?:Pattern;/** One line on the level card: what is new on this level. */readonly intro?:string}

/** Frozen V1.3 twelve levels (rules 1.3.0): full ~4100-brick grids for levels 3–12. */
export const V13_LEVELS:readonly LevelConfig[]=[
 {brickPowers:TUTORIAL_POWERS.firstV13,number:1,name:'轻松出击',speedScale:.85,brickCount:600,gridStep:22,gridSize:20,exitWidth:200,paddleScale:1.3,powerProfile:'first',powerDropMultiplier:1,autoAdvance:true,obstacles:[]},
 {brickPowers:TUTORIAL_POWERS.secondV13,number:2,name:'渐入佳境',speedScale:.92,brickCount:1200,gridStep:16,gridSize:14,exitWidth:160,paddleScale:1.15,powerProfile:'first',powerDropMultiplier:1,autoAdvance:true,obstacles:[]},
 ...LEGACY_LEVELS.map(level=>({...level,number:level.number+2,legacyNumber:level.number,powerProfile:(level.number===1?'first':'later') as 'first'|'later',powerDropMultiplier:level.number===1?1:.5})),
];
/** Frozen V1.5 brick counts for levels 3–12 on the original 9px grid (a small central disc). */
export const V15_LATER_BRICK_COUNTS=[1500,1600,1700,1800,1900,2000,2150,2300,2400,2500] as const;
/** Frozen V1.5 twelve levels (rules 1.5.0). */
export const V15_LEVELS:readonly LevelConfig[]=V13_LEVELS.map(level=>level.number===1?{...level,brickPowers:TUTORIAL_POWERS.firstV15}:level.number>=3?{...level,brickCount:V15_LATER_BRICK_COUNTS[level.number-3]}:level);

/**
 * V1.6 later levels fill the arena like the tutorials: each uses a coarser grid sized so the count
 * covers ~86–94% of the brick region (levels 1/2 cover ~89%/92%). Bricks shrink and counts grow gently.
 * Each entry: [gridStep, brickCount]; brick size keeps the tutorials' 2px gap.
 */
export const LATER_LAYOUTS=[[15,1320],[14,1500],[13,1700],[13,1800],[12,2000],[12,2100],[12,2150],[11,2400],[11,2480],[11,2560]] as const;
export const LATER_BRICK_COUNTS=LATER_LAYOUTS.map(([,count])=>count);
/** Frozen V1.6 drop rate: L3/L4 1 in 14 bricks, L5+ 1 in 28. */
const v16LaterDrop=(number:number)=>number<=4?1:.5;
/** Frozen V1.6 twelve levels (rules 1.6.0). */
export const V16_LEVELS:readonly LevelConfig[]=V13_LEVELS.map(level=>{
 if(level.number===1)return {...level,brickPowers:TUTORIAL_POWERS.first};
 if(level.number===2)return {...level,brickPowers:TUTORIAL_POWERS.second};
 const [gridStep,brickCount]=LATER_LAYOUTS[level.number-3];
 return {...level,gridStep,gridSize:gridStep-2,brickCount,powerDropMultiplier:v16LaterDrop(level.number)};
});

/**
 * V1.7: power-ups thin out as levels get harder — one random drop every 14 bricks on level 3,
 * then 4 more bricks per level up to 1 in 50 on level 12 (≈7.1% → 2.0% of bricks).
 */
export const LATER_DROP_EVERY=[14,18,22,26,30,34,38,42,46,50] as const;
/** Mirrors C.power.dropEvery (14); not imported because GameConfig → ArcadeRules → Levels is circular. */
export const BASE_DROP_EVERY=14;
/** Frozen twelve levels for rules 1.7.0 and 1.8.0. Layouts, obstacles, speeds, exits and paddles match V1.6. */
export const V17_LEVELS:readonly LevelConfig[]=V16_LEVELS.map(level=>level.number<3?level:{
 ...level,
 powerDropMultiplier:BASE_DROP_EVERY/LATER_DROP_EVERY[level.number-3],
 // Level 3 keeps the gentle ×3/wide-only mix as the bridge out of the tutorials.
 powerProfile:level.number===3?'first':'scarce',
});
/** Same clear band as endless mode's raised floor: the exit always stays open. */
export const FULL_FLOOR_GAP=64;
/**
 * Current twelve levels (rules 1.9.0): level 1 unchanged; levels 2–12 fill the whole bowl (every cell down to the
 * floor, obstacles keep their swept area clear); level 2 keeps its ×3/wide counts; levels 3–12 add lightning/pierce/fire drops.
 */
export const V110_LEVELS:readonly LevelConfig[]=V17_LEVELS.map(level=>{
 if(level.number===1)return level;
 const full={...level,brickCount:undefined,fullFloorGap:FULL_FLOOR_GAP};
 if(level.number===2)return {...full,brickPowers:TUTORIAL_POWERS.secondV19};
 return {...full,powerProfile:level.number===3?'firstSkills':'scarceSkills'};
});

const moving=(id:string,x:number,y:number,length:number,amplitude:number,phase=0):ObstacleConfig=>({id,kind:'moving',x,y,length,thickness:10,angle:0,amplitude,speed:.75,phase});
const rotating=(id:string,x:number,y:number,length:number,angle=0):ObstacleConfig=>({id,kind:'rotating',x,y,length,thickness:10,angle,angularSpeed:.65});
/** 2.35: two rotating bars at right angles on one hub — a spinning cross. */
const spinningCross=(id:string,x:number,y:number,length:number)=>[rotating(id+'横',x,y,length),rotating(id+'竖',x,y,length,Math.PI/2)];
const fixed=(id:string,x:number,y:number,length:number,angle:number):ObstacleConfig=>({id,kind:'fixed',x,y,length,thickness:10,angle});
/**
 * Campaign 1.11 levels 3–12: a picture per level on a full bowl, one new brick kind or mechanic each, bosses on 8 and 12.
 * [name, gridStep, speedScale, paddleScale, exitWidth, power profile, drop every N bricks, obstacles]
 */
const V111_LATER:readonly [string,number,number,number,number,PowerProfile,number,readonly ObstacleConfig[],string][]=[
 ['星光',14,1.00,1.10,140,'patterns',14,[],'新砖块：蓝色硬砖，要打两下'],
 ['微笑',12,1.04,1.10,130,'patterns',18,[],'新砖块：红色炸弹砖，一炸一片'],
 ['城堡',11,1.08,1.05,120,'patterns',22,[],'新砖块：灰色钢砖，打不坏，从缺口钻进去'],
 ['双子',12,1.12,1.00,110,'patterns',24,[moving('封锁梁',400,770,150,120)],'新砖块：紫色硬砖，要打三下'],
 ['漩涡',10,1.15,1.00,106,'patterns',26,[rotating('旋转屏障',400,770,140)],'钢砖螺旋 · 顺着漩涡打进中心'],
 ['守门巨像',10,1.15,1.00,106,'boss',18,[],'Boss：击碎核心 40 下，钢盾会旋转'],
 ['连环',11,1.20,0.95,100,'patternsLate',30,[moving('巡逻梁',400,772,110,100)],'炸弹连环 · 一颗引爆半张图'],
 ['迷宫',10,1.24,0.95,95,'patternsLate',34,[],'钢砖迷宫 · 找缺口钻进去'],
 ['堡垒',10,1.28,0.90,90,'patternsLate',38,[fixed('左斜梁',320,770,130,-.3),fixed('右斜梁',480,770,130,.3)],'三层城墙 · 中心是炸弹芯'],
 ['星核',10,1.32,0.90,90,'boss',22,[],'最终 Boss：核心 80 下，双层钢盾'],
];
/** Frozen twelve levels of rules 1.11.0 (chapter 1): levels 1–2 as in 1.10, levels 3–12 the picture levels above. */
export const V111_LEVELS:readonly LevelConfig[]=V110_LEVELS.map(level=>{
 if(level.number<3)return level;
 const [name,gridStep,speedScale,paddleScale,exitWidth,powerProfile,every,obstacles,intro]=V111_LATER[level.number-3];
 return {number:level.number,name,intro,speedScale,paddleScale,exitWidth,gridStep,gridSize:gridStep-2,fullFloorGap:FULL_FLOOR_GAP,powerProfile,powerDropMultiplier:BASE_DROP_EVERY/every,obstacles,pattern:CAMPAIGN_PATTERNS[level.number-1]};
});
/**
 * 2.33 chapter 2 (levels 13–24, 深空): starts a touch easier than level 12 and climbs past it — balls ×1.24→×1.46,
 * paddle ×0.95→×0.84, exit 100→80, a drop every 30→48 bricks; bosses on 18 and 24; every level has bars in the
 * lower corridor (2.35), from one fixed bar to four moving/turning ones. Campaign is unranked, so the
 * rules version (and the server replay of 1.11 runs) keeps the frozen twelve-level table.
 */
const CHAPTER2_LATER:readonly [number,number,number,number,PowerProfile,number,readonly ObstacleConfig[],string][]=[
 // 2.35: the bar layouts of the original ten levels (横梁阻击 … 终极突破) come back in the lower corridor, one step
 // harder every level: one bar → two → a moving bar → a cross → twin rails → corridor → maze → four bars.
 [11,1.24,0.95,100,'patternsLate',30,[fixed('横梁',400,748,240,0)],'第二章 · 深空：横梁回来了 · 球更快、道具更少'],
 [10,1.26,0.94,98,'patternsLate',32,spinningCross('风车十字',400,760,130),'旋转十字挡杆 · 风车叶尖藏着炸弹'],
 [10,1.28,0.92,96,'patternsLate',34,[fixed('上防线',330,734,190,0),fixed('下防线',470,785,190,0)],'双重防线 · 引爆蜂房里的炸弹'],
 [10,1.30,0.92,94,'patternsLate',36,[moving('封锁梁',400,752,160,125)],'移动封锁梁 · 钢框钻石从四角打进去'],
 [10,1.32,0.90,92,'patternsLate',38,[fixed('横向迷阵',400,746,200,0),fixed('纵向迷阵',400,765,100,Math.PI/2)],'十字迷阵 · 钢铸心锁上下两处缺口'],
 [10,1.32,0.90,92,'boss',24,[fixed('护卫横梁',400,760,200,0)],'Boss：核心 60 下，双层钢盾 · 横梁护卫'],
 [10,1.36,0.88,90,'patternsLate',40,[moving('上轨',400,734,145,135),moving('下轨',400,785,145,95,Math.PI)],'双轨夹击 · 钢铁闪电劈开砖墙'],
 [10,1.38,0.88,88,'patternsLate',42,spinningCross('齿轮十字',400,754,150),'大号旋转十字 · 齿轮钢圈三个缺口'],
 [10,1.40,0.86,86,'patternsLate',44,[fixed('左走廊',300,735,120,0),fixed('右走廊',490,790,120,0),moving('巡逻梁',400,760,110,95)],'机关走廊 · 雪花臂间藏着炸弹'],
 [10,1.42,0.86,84,'patternsLate',46,[fixed('迷宫定梁',290,734,110,0),moving('迷宫动梁',325,785,100,50),rotating('迷宫转梁',500,746,92)],'动态迷宫 · 双螺旋钢墙'],
 [10,1.45,0.84,82,'patternsLate',48,[fixed('终极横梁',280,728,105,0),fixed('终极纵梁',410,762,74,Math.PI/2),moving('终极动梁',300,775,100,35),rotating('终极转梁',520,740,96)],'终极突破四连机关 · 五层城墙'],
 [10,1.46,0.84,80,'boss',26,spinningCross('核心十字',400,762,120),'最终 Boss：核心 120 下，三层钢盾，会补砖 · 旋转十字'],
];
export const CHAPTER2_LEVELS:readonly LevelConfig[]=CHAPTER2_LATER.map(([gridStep,speedScale,paddleScale,exitWidth,powerProfile,every,obstacles,intro],i)=>{
 const pattern=CHAPTER2_PATTERNS[i];
 return {number:13+i,name:pattern.name,intro,speedScale,paddleScale,exitWidth,gridStep,gridSize:gridStep-2,fullFloorGap:FULL_FLOOR_GAP,powerProfile,powerDropMultiplier:BASE_DROP_EVERY/every,obstacles,pattern};
});
/** Number of levels per chapter on the level map. */
export const CHAPTER_SIZE=12;
/** Chapter names on the level map and mode picker. */
export const CHAPTERS:readonly string[]=['第一章 星海','第二章 深空'];
/** Current campaign (2.33): chapter 1 (the frozen 1.11 table) then chapter 2. */
export const LEVELS:readonly LevelConfig[]=[...V111_LEVELS,...CHAPTER2_LEVELS];
export function dropMultiplier(level:LevelConfig){return level.powerDropMultiplier??((level.legacyNumber??level.number)===1?1:.5);}
export function powerProfile(level:LevelConfig){return level.powerProfile??((level.legacyNumber??level.number)===1?'first':'later');}

/** Immutable twelve-level baseline before the fixed tutorial quotas. */
export const PREVIOUS_LEVELS:readonly LevelConfig[]=V13_LEVELS.map(({brickPowers:_removed,...level})=>level);
