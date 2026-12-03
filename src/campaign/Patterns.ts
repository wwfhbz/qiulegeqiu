/**
 * Campaign level layouts (1.11 chapter 1, 2.33 chapter 2) (pure geometry, no state). Each level paints the bowl with brick kinds as a function
 * of the cell centre in arena units: u to the right, v downwards, the arena radius = 1, origin at the arena centre.
 * The block grid later asks `cellKind` for every cell that fits the bowl; the same function draws the previews.
 */
export const enum Cell { Empty=0, Normal=1, Hard2=2, Hard3=3, Steel=4, Bomb=5 }
/** Boss: a core with hit points and rotating steel shield rings (each with one or two openings). */
export interface BossShield {readonly radius:number;readonly width:number;readonly gaps:number;readonly gapDeg:number;readonly speed:number}
export interface BossConfig {readonly name:string;readonly u:number;readonly v:number;readonly radius:number;readonly hp:number;readonly shields:readonly BossShield[]}
export interface Pattern {readonly name:string;readonly shape:string;readonly cell:(u:number,v:number)=>Cell;readonly boss?:BossConfig;/** Final boss: cells that grow back as 2-hit bricks each time it reaches a new stage. */readonly refill?:(u:number,v:number)=>boolean}

const TAU=Math.PI*2;
const len=(u:number,v:number)=>Math.hypot(u,v);
/** Angle measured clockwise from straight up, 0…2π. */
const bearing=(u:number,v:number)=>(Math.atan2(u,-v)+TAU)%TAU;
/** Distance from p to segment a–b. */
function segDist(px:number,py:number,ax:number,ay:number,bx:number,by:number){const dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(px-ax-t*dx,py-ay-t*dy);}
/** Five-pointed star polygon (points up), outer radius R, inner r. */
function starPolygon(cu:number,cv:number,R:number,r:number){const pts:[number,number][]=[];for(let i=0;i<10;i++){const a=i*Math.PI/5,rr=i%2?r:R;pts.push([cu+Math.sin(a)*rr,cv-Math.cos(a)*rr]);}return pts;}
function inPolygon(u:number,v:number,pts:readonly [number,number][]){let inside=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [xi,yi]=pts[i],[xj,yj]=pts[j];if((yi>v)!==(yj>v)&&u<(xj-xi)*(v-yi)/(yj-yi)+xi)inside=!inside;}return inside;}
function polygonEdgeDist(u:number,v:number,pts:readonly [number,number][]){let d=Infinity;for(let i=0,j=pts.length-1;i<pts.length;j=i++)d=Math.min(d,segDist(u,v,pts[j][0],pts[j][1],pts[i][0],pts[i][1]));return d;}
/** True when the bearing is inside one of `count` evenly spaced openings of `deg` degrees, the first centred at `offset`. */
function inGap(angle:number,count:number,deg:number,offset=0){const span=TAU/count,half=deg*Math.PI/360;const a=((angle-offset)%span+span)%span;return a<half||a>span-half;}

const STAR=starPolygon(0,-.02,.93,.43);
const PATTERNS:readonly Pattern[]=[
 {name:'初试身手',shape:'圆盘',cell:()=>Cell.Normal},
 {name:'渐入佳境',shape:'圆盘',cell:()=>Cell.Normal},
 // From level 3 on, every picture sits on a full bowl of normal bricks, so the levels keep their volume.
 {name:'星光',shape:'五角星',cell:(u,v)=>polygonEdgeDist(u,v,STAR)<.06?Cell.Hard2:Cell.Normal},
 {name:'微笑',shape:'笑脸',cell:(u,v)=>{const d=len(u,v+.05);if(d>=.73&&d<=.8)return Cell.Hard2;
  if(len(u-.29,v+.27)<.12||len(u+.29,v+.27)<.12)return Cell.Bomb;
  const m=len(u,v+.12);if(m>.38&&m<.5&&v>.1)return Cell.Bomb;return Cell.Normal;}},
 {name:'城堡',shape:'圆环',cell:(u,v)=>{const d=len(u,v),a=bearing(u,v);
  if(d>.58&&d<.67)return inGap(a,4,22,Math.PI/4)?Cell.Empty:Cell.Steel;
  return d<.26?Cell.Hard2:Cell.Normal;}},
 {name:'双子',shape:'双圆',cell:(u,v)=>{for(const cu of [-.45,.45]){const d=len(u-cu,v+.06);if(d<.43)return d>.35?Cell.Hard3:d<.14?Cell.Hard2:Cell.Normal;}
  // A narrow open channel between the twins; everything else is normal bricks.
  return Math.abs(u)<.035&&v>-.5&&v<.4?Cell.Empty:Cell.Normal;}},
 {name:'漩涡',shape:'螺旋',cell:(u,v)=>{const d=len(u,v);if(d<.12)return Cell.Hard2;
  // Archimedean spiral wall r = .14 + .26·θ/2π (about 2.9 turns out to the rim), drawn as a band.
  const a=bearing(u,v);let near=Infinity;for(let k=0;k<4;k++){const r=.14+.26*(a+k*TAU)/TAU;near=Math.min(near,Math.abs(d-r));}
  return near<.035?Cell.Steel:near<.07?Cell.Hard2:Cell.Normal;}},
 {name:'守门巨像',shape:'Boss',cell:(u,v)=>{const d=len(u,v+.08);if(d<.42)return Cell.Empty;return d<.6?Cell.Hard2:Cell.Normal;},
  boss:{name:'守门巨像',u:0,v:-.08,radius:.15,hp:40,shields:[{radius:.32,width:.07,gaps:1,gapDeg:70,speed:.6}]}},
 {name:'连环',shape:'棋盘',cell:(u,v)=>{const t=.2,i=Math.floor((u+1)/t),j=Math.floor((v+1)/t);
  const cu=-1+(i+.5)*t,cv=-1+(j+.5)*t;
  if((i+j)%2===0)return Math.max(Math.abs(u-cu),Math.abs(v-cv))<.07?Cell.Hard2:Cell.Normal;return len(u-cu,v-cv)<.045?Cell.Bomb:Cell.Normal;}},
 {name:'迷宫',shape:'迷宫',cell:(u,v)=>{const d=len(u,v),a=bearing(u,v);
  // Three steel rings, each with two openings that do not line up, plus short radial walls between them.
  const rings:[number,number][]=[[.3,0],[.55,Math.PI/2],[.8,Math.PI/4]];
  for(const [r,off] of rings)if(Math.abs(d-r)<.03)return inGap(a,2,26,off)?Cell.Normal:Cell.Steel;
  for(const [r0,r1,deg] of [[.3,.55,60],[.3,.55,240],[.55,.8,150],[.55,.8,330]] as const){const w=deg*Math.PI/180;if(d>r0&&d<r1&&Math.abs(Math.sin(a-w))*d<.03&&Math.cos(a-w)>0)return Cell.Steel;}
  return d<.55?Cell.Hard2:Cell.Normal;}},
 {name:'堡垒',shape:'三层城',cell:(u,v)=>{const d=len(u,v+.04);if(d>.9)return Cell.Empty;if(d>.78)return Cell.Hard3;if(d>.68)return Cell.Normal;
  if(d>.56){const a=bearing(u,v+.04);return Math.floor(a/(TAU/24))%2===0?Cell.Steel:Cell.Normal;}
  if(d<.2)return Cell.Bomb;return d<.38?Cell.Hard2:Cell.Normal;}},
 {name:'星核',shape:'最终Boss',cell:(u,v)=>{const d=len(u,v+.08);if(d>.9)return Cell.Empty;if(d<.56)return Cell.Empty;return d<.7?Cell.Hard3:Cell.Hard2;},
  refill:(u,v)=>{const d=len(u,v+.08);return d>=.56&&d<.66;},
  boss:{name:'星核',u:0,v:-.08,radius:.17,hp:80,shields:[{radius:.3,width:.06,gaps:2,gapDeg:40,speed:.7},{radius:.45,width:.06,gaps:2,gapDeg:34,speed:-.5}]}},
];
export const CAMPAIGN_PATTERNS=PATTERNS;

/**
 * Campaign chapter 2 (levels 13–24, 2.33): twelve more pictures, built from the same brick kinds and boss rules.
 * Faster balls, shorter paddles, narrower exits and fewer drops than chapter 1; bosses on 18 and 24.
 */
const SQ3=Math.sqrt(3),HEX=.19;
/** Honeycomb centres covering the arena (pointy-top hexagons of size HEX). */
const HEX_CENTRES:[number,number,boolean][]=[];
for(let j=-8;j<=8;j++)for(let i=-8;i<=8;i++){const x=(i+(j&1)/2)*HEX*SQ3,y=j*HEX*1.5;if(Math.hypot(x,y)<1.25)HEX_CENTRES.push([x,y,((i%3)+3+j)%3===0]);}
const BOLT:readonly [number,number][]=[[-.18,-.86],[.22,-.34],[-.12,-.18],[.26,.36],[.02,.3],[.16,.72]];
function heart(u:number,v:number,s:number){const x=u/s,y=-(v+.02)/s+.15;const q=x*x+y*y-1;return q*q*q-x*x*y*y*y<0;}
const CHAPTER2:readonly Pattern[]=[
 {name:'月牙',shape:'新月',cell:(u,v)=>{
  if(len(u-.45,v+.38)<.075||len(u-.3,v+.12)<.06||len(u-.55,v+.05)<.05)return Cell.Bomb;
  const d=len(u+.08,v),inner=len(u-.2,v+.1);if(d<.74&&inner>.56)return Cell.Hard2;return Cell.Normal;}},
 {name:'风车',shape:'风车',cell:(u,v)=>{const d=len(u,v);if(d<.09)return Cell.Steel;if(d<.16)return Cell.Hard2;
  const a=bearing(u,v)-d*1.3;if(d<.84&&inGap(a,4,30)){return d>.7?Cell.Bomb:Cell.Hard2;}return Cell.Normal;}},
 {name:'蜂巢',shape:'六边形',cell:(u,v)=>{let n1=Infinity,n2=Infinity,bomb=false;
  for(const [x,y,b] of HEX_CENTRES){const e=len(u-x,v-y);if(e<n1){n2=n1;n1=e;bomb=b;}else if(e<n2)n2=e;}
  if(n2-n1<.045)return Cell.Hard2;if(bomb&&n1<.06)return Cell.Bomb;return Cell.Normal;}},
 {name:'钻石',shape:'菱形',cell:(u,v)=>{const m=Math.abs(u)+Math.abs(v+.02);
  if(Math.abs(m-.66)<.03)return Math.abs(u)<.08||Math.abs(v+.02)<.08?Cell.Normal:Cell.Steel;
  if(m<.62){if(m<.1)return Cell.Bomb;return Math.floor(m/.13)%2?Cell.Hard3:Cell.Hard2;}return Cell.Normal;}},
 {name:'心锁',shape:'爱心',cell:(u,v)=>{const outer=heart(u,v,.74),inner=heart(u,v,.64);
  if(outer&&!inner){if((v>.4&&Math.abs(u)<.1)||(v<-.2&&Math.abs(u)<.09))return Cell.Normal;return Cell.Steel;}
  if(inner){if(len(u,v+.08)<.14)return Cell.Bomb;return Cell.Hard2;}return Cell.Normal;}},
 {name:'深渊之眼',shape:'Boss',cell:(u,v)=>{const d=len(u,v+.08);if(d<.5)return Cell.Empty;if(d<.62)return Cell.Hard3;
  if(d>.76&&d<.84&&inGap(bearing(u,v+.08),10,10))return Cell.Bomb;return d<.74?Cell.Hard2:Cell.Normal;},
  boss:{name:'深渊之眼',u:0,v:-.08,radius:.15,hp:60,shields:[{radius:.29,width:.06,gaps:1,gapDeg:56,speed:.7},{radius:.41,width:.06,gaps:2,gapDeg:36,speed:-.55}]}},
 {name:'闪电',shape:'闪电',cell:(u,v)=>{let e=Infinity;for(let i=1;i<BOLT.length;i++)e=Math.min(e,segDist(u,v,BOLT[i-1][0],BOLT[i-1][1],BOLT[i][0],BOLT[i][1]));
  if(e<.035)return Cell.Steel;if(e<.095)return Cell.Hard3;
  if(len(u+.5,v+.25)<.07||len(u-.55,v-.05)<.07||len(u+.35,v-.4)<.06)return Cell.Bomb;
  // Storm clouds: the top of the bowl is 2-hit bricks.
  return v<-.2?Cell.Hard2:Cell.Normal;}},
 {name:'齿轮',shape:'齿轮',cell:(u,v)=>{const d=len(u,v),a=bearing(u,v);
  if(d>.55&&d<.62)return inGap(a,3,26,Math.PI/3)?Cell.Normal:Cell.Steel;
  if(d>=.62&&d<.75&&inGap(a,12,15))return Cell.Hard3;
  if(d<.55){if(d<.13)return Cell.Bomb;for(let k=0;k<6;k++){const w=k*Math.PI/3;if(Math.abs(Math.sin(a-w))*d<.035&&Math.cos(a-w)>0)return Cell.Hard3;}return Cell.Hard2;}
  return Cell.Normal;}},
 {name:'雪花',shape:'雪花',cell:(u,v)=>{const d=len(u,v),a=bearing(u,v),sector=Math.PI/3,a6=((a+sector/2)%sector+sector)%sector-sector/2;
  const perp=Math.abs(d*Math.sin(a6)),along=d*Math.cos(a6);
  if(d<.12)return Cell.Hard3;if(perp<.035&&along<.86)return Cell.Hard3;
  for(const [b0,l] of [[.42,.2],[.64,.15]] as const){const dx=along-b0;if(dx>0&&dx<l*.9&&Math.abs(perp-dx*SQ3)<.06)return Cell.Hard2;}
  if(Math.abs(Math.abs(a6)-sector/2)<.12&&Math.abs(d-.52)<.06)return Cell.Bomb;return d<.36?Cell.Hard2:Cell.Normal;}},
 {name:'黑洞',shape:'双螺旋',cell:(u,v)=>{const d=len(u,v);if(d<.13)return Cell.Bomb;
  const a=bearing(u,v);let near=Infinity;for(const off of [0,Math.PI])for(let k=0;k<4;k++){const r=.16+.32*(a+off+k*TAU)/TAU;near=Math.min(near,Math.abs(d-r));}
  return near<.03?Cell.Steel:near<.075?Cell.Hard3:d<.3?Cell.Hard2:Cell.Normal;}},
 {name:'王座',shape:'五层城',cell:(u,v)=>{const d=len(u,v+.04),a=bearing(u,v+.04);if(d>.92)return Cell.Empty;if(d>.82)return Cell.Hard3;
  if(d>.72)return Math.floor(a/(TAU/20))%2===0?Cell.Steel:Cell.Hard3;if(d>.6)return Cell.Normal;
  if(d>.48)return inGap(a,3,22)?Cell.Normal:Cell.Hard3;
  if(d>.32)return Math.floor(a/(TAU/16))%2===0?Cell.Bomb:Cell.Hard2;return Cell.Hard3;}},
 {name:'深空之主',shape:'最终Boss',cell:(u,v)=>{const d=len(u,v+.08);if(d>.92)return Cell.Empty;if(d<.62)return Cell.Empty;
  if(d>.78&&d<.86&&inGap(bearing(u,v+.08),12,9))return Cell.Bomb;return d<.74?Cell.Hard3:Cell.Hard2;},
  refill:(u,v)=>{const d=len(u,v+.08);return d>=.62&&d<.72;},
  boss:{name:'深空之主',u:0,v:-.08,radius:.16,hp:120,shields:[{radius:.27,width:.055,gaps:2,gapDeg:42,speed:.75},{radius:.39,width:.055,gaps:2,gapDeg:36,speed:-.6},{radius:.51,width:.05,gaps:3,gapDeg:30,speed:.45}]}},
];
export const CHAPTER2_PATTERNS=CHAPTER2;
export const CELL_HP:Record<Cell,number>={[Cell.Empty]:0,[Cell.Normal]:1,[Cell.Hard2]:2,[Cell.Hard3]:3,[Cell.Steel]:Infinity,[Cell.Bomb]:1};
