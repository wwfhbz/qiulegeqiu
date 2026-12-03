import { describe, it, expect } from 'vitest';
import {LegacyGame} from './helpers/LegacyGame';
import { Game } from '../src/Game';
import { centralActionFor, activateCentralAction } from '../src/CentralAction';
import { C } from '../src/GameConfig';
import { ARCADE } from '../src/ArcadeRules';
import {breakAll} from './helpers/BreakAll';
const lose = (g: Game) => { for (const b of g.physics.balls) b.alive = false; g.update(C.step); };
const clear = (g: Game) => { breakAll(g);g.update(0); };
describe('中央状态动作', () => {
 it('首次等待显示开始，点击只发射现有球并隐藏',()=>{const g=new Game();expect(centralActionFor(g)?.label).toBe('▶ 开始游戏');const b=g.physics.balls[0];activateCentralAction(g);activateCentralAction(g);expect(g.state).toBe('running');expect(centralActionFor(g)).toBeNull();expect(g.physics.balls).toEqual([b]);expect(g.lives).toBe(3);});
 it('漏球后显示继续挑战，不重复扣命并保留得分',()=>{const g=new Game();activateCentralAction(g);g.physics.blocks.hit(g.physics.blocks.alive.findIndex(x=>x===1));lose(g);expect(g.lives).toBe(2);expect(g.readyReason).toBe('lifeLost');expect(centralActionFor(g)?.label).toBe('▶ 继续挑战');for(let i=0;i<10;i++)g.update(.1);activateCentralAction(g);activateCentralAction(g);expect(g.lives).toBe(2);expect(g.score.total).toBe(10);expect(g.physics.balls.length).toBe(1);expect(g.state).toBe('running');});
 it('暂停中央按钮与底部恢复都调用相同 Game.start，不重置球速和强化',()=>{const g=new Game();activateCentralAction(g);g.physics.collect('wide');g.physics.triple();g.pause();expect(centralActionFor(g)?.label).toBe('▶ 继续游戏');const balls=g.physics.balls;const speed=balls[0].vy;const wide=g.physics.wideRemaining;activateCentralAction(g);expect(g.state).toBe('running');expect(g.physics.balls).toBe(balls);expect(g.physics.balls[0].vy).toBe(speed);expect(g.physics.wideRemaining).toBe(wide);g.pause();g.start();expect(g.state).toBe('running');expect(g.physics.balls.length).toBe(3);});
 it('旧关通关中央下一关只切一次并发射，生命总分保留',()=>{const g=new LegacyGame();activateCentralAction(g);clear(g);expect(centralActionFor(g)?.label).toBe('下一关');const score=g.score.total;activateCentralAction(g);activateCentralAction(g);expect(g.levels.current.number).toBe(2);expect(g.state).toBe('running');expect(g.physics.balls.length).toBe(1);expect(g.physics.blocks.remaining).toBe(4203);expect(g.score.total).toBe(score);expect(g.lives).toBe(5);});
 it('Game Over 显示重新挑战，点击恢复五命零分并仅发射一球',()=>{const g=new Game();for(let i=0;i<ARCADE.initialLives;i++){activateCentralAction(g);lose(g);}expect(g.state).toBe('gameOver');expect(centralActionFor(g)?.label).toBe('重新挑战');activateCentralAction(g);activateCentralAction(g);expect(g.state).toBe('running');expect(g.lives).toBe(3);expect(g.score.total).toBe(0);expect(g.levels.current.number).toBe(1);expect(g.physics.balls.length).toBe(1);});
 it('最终胜利显示重新挑战，点击创建新局',()=>{const g=new Game();activateCentralAction(g);for(let i=0;i<ARCADE.levels.length;i++){clear(g);if(i<ARCADE.levels.length-1)activateCentralAction(g);}expect(g.state).toBe('victory');expect(centralActionFor(g)?.label).toBe('重新挑战');activateCentralAction(g);expect(g.state).toBe('running');expect(g.levels.current.number).toBe(1);expect(g.lives).toBe(3);expect(g.score.total).toBe(0);});
 it('底部重新开始仍返回首次等待状态',()=>{const g=new Game();activateCentralAction(g);lose(g);g.reset();expect(g.state).toBe('ready');expect(g.readyReason).toBe('initial');expect(centralActionFor(g)?.label).toBe('▶ 开始游戏');});
 it('保持两章24关配置、五命和160像素水平挡板间距',()=>{expect(ARCADE.levels.length).toBe(24);expect(ARCADE.initialLives).toBe(3);expect(C.paddle.y-C.paddle.height/2-C.arena.y-C.arena.radius).toBe(160);expect(C.paddle.width).toBe(112);expect(C.paddle.height).toBe(12);});
});
