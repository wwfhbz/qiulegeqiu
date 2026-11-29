/**
 * Relative paddle steering (2.21.2): the paddle moves by how far the finger (or mouse) slides, like a trackpad.
 * Touching the screen never makes it jump to the touched spot; holding and sliding keeps steering continuously.
 * Positions are in world x (the same units as Physics.targetX), so the strip below the arena steers 1:1.
 */
export class RelativeSteer {
  private last?: number;
  constructor(private readonly physics: () => { targetX: number; setTarget(x: number): void }) {}
  /** A finger went down (or a mouse entered): remember where, move nothing. */
  start(x: number) { this.last = x; }
  /** The finger slid to x: shift the paddle's target by the same distance. */
  move(x: number) {
    if (this.last === undefined) { this.last = x; return; }
    const p = this.physics(); p.setTarget(p.targetX + (x - this.last)); this.last = x;
  }
  /** The finger lifted (or the mouse left): the next touch starts a new slide. */
  end() { this.last = undefined; }
  get active() { return this.last !== undefined; }
}
