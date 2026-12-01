import type {TrailSkin,PaddleSkin} from '../src/Renderer';
/** Ball trail skins (cosmetic only). Web: free to pick. WeChat: each unlocked once by a rewarded video. */
export const TRAIL_SKINS:readonly {id:Exclude<TrailSkin,'none'>;name:string;desc:string}[]=[
 {id:'comet',name:'流星',desc:'流星相随·接球流星雨'},
 {id:'heart',name:'爱心',desc:'爱心相随·接球爱心雨'},
 {id:'rainbow',name:'花瓣',desc:'小花相随·接球花瓣雨'},
 {id:'prism',name:'七彩流光',desc:'七彩光带·接球彩色星光'},
 {id:'phoenix',name:'火凤凰',desc:'凤羽燃烧·火焰振翅'},
 {id:'galaxy',name:'银河星辰',desc:'星云彗尾·满天星辰'},
];
export function isTrailSkin(value:unknown):value is TrailSkin{return value==='none'||TRAIL_SKINS.some(s=>s.id===value);}
/** Permanent paddle skins (cosmetic only, same hit box). Web: free. WeChat: each unlocked once by a rewarded video. */
export const PADDLE_SKINS:readonly {id:Exclude<PaddleSkin,'default'>;name:string;desc:string}[]=[
 {id:'neon',name:'霓虹光剑',desc:'粉紫到青色的能量光刃'},
 {id:'flame',name:'烈焰燃烧',desc:'熊熊火焰，火星飞溅'},
 {id:'gold',name:'黄金荣耀',desc:'金色宝石，扫光闪耀'},
 {id:'frost',name:'冰晶之刃',desc:'寒冰利刃，冰晶迸裂'},
 {id:'thunder',name:'雷霆之力',desc:'紫电青雷，电光奔涌'},
 {id:'dragon',name:'神龙之刃',desc:'金鳞神龙，龙首昂扬'},
];
export function isPaddleSkin(value:unknown):value is PaddleSkin{return value==='default'||PADDLE_SKINS.some(s=>s.id===value);}
/** V2.9 shipped an ice-crystal paddle that became the flame paddle: keep anyone's unlock and choice. */
export function migratePaddle(value:unknown){return value==='crystal'?'flame':value;}
