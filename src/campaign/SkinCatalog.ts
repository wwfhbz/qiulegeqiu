import type {TrailSkin,PaddleSkin} from '../Renderer';
/**
 * WeChat skin collection (2.22): every skin, its rarity, star gate and shard price in one place.
 * Cosmetic only: skins never change physics, hit boxes, scoring or difficulty.
 * To add a skin, paint it in src/SkinPaint.ts, then add one row here (the shop, prices and tests follow).
 */
export type SkinKind='paddle'|'trail';
export type Rarity='rare'|'epic'|'legendary';
/** Rarity tiers: display name, accent colour and the shard price to own a skin for good. */
export const RARITY:Readonly<Record<Rarity,{name:string;price:number;color:string;glow:string}>>={
 rare:{name:'稀有',price:30,color:'#4FC3FF',glow:'rgba(79,195,255,.35)'},
 epic:{name:'史诗',price:60,color:'#B07CFF',glow:'rgba(176,124,255,.38)'},
 legendary:{name:'传说',price:100,color:'#FFC93A',glow:'rgba(255,201,58,.42)'},
};
export interface SkinEntry {
 readonly kind:SkinKind;readonly id:Exclude<TrailSkin,'none'>|Exclude<PaddleSkin,'default'>;
 readonly name:string;readonly desc:string;readonly rarity:Rarity;
 /** Lifetime stars that open the skin for redemption (never spent). Kept exactly as in 2.17 for the first six. */
 readonly stars:number;
}
/** The first six skins keep their 2.17 star gates (3/6/9/12/15/18); the 2.25 wave continues at 20–30 (of 36). */
export const SKIN_CATALOG:readonly SkinEntry[]=[
 {kind:'trail',id:'comet',name:'流星',desc:'流星相随，接球时洒下流星雨',rarity:'rare',stars:3},
 {kind:'paddle',id:'neon',name:'霓虹光剑',desc:'粉紫到青色的能量光刃',rarity:'rare',stars:6},
 {kind:'trail',id:'heart',name:'爱心',desc:'爱心相随，接球时落下爱心雨',rarity:'epic',stars:9},
 {kind:'paddle',id:'flame',name:'烈焰燃烧',desc:'熊熊火焰，火星飞溅',rarity:'epic',stars:12},
 {kind:'trail',id:'rainbow',name:'花瓣',desc:'小花相随，接球时飘下花瓣雨',rarity:'legendary',stars:15},
 {kind:'paddle',id:'gold',name:'黄金荣耀',desc:'金色宝石，扫光闪耀',rarity:'legendary',stars:18},
 // 2.25 second wave: one of each tier per kind; star gates continue from ★20.
 {kind:'trail',id:'prism',name:'七彩流光',desc:'七彩光带随球飘舞，接球洒下彩色星光',rarity:'rare',stars:20},
 {kind:'paddle',id:'frost',name:'冰晶之刃',desc:'寒冰利刃，冰晶迸裂，霜花飘散',rarity:'rare',stars:22},
 {kind:'trail',id:'phoenix',name:'火凤凰',desc:'凤羽燃烧，火焰振翅相随',rarity:'epic',stars:24},
 {kind:'paddle',id:'thunder',name:'雷霆之力',desc:'紫电青雷，电光在刃上奔涌',rarity:'epic',stars:26},
 {kind:'trail',id:'galaxy',name:'银河星辰',desc:'星云彗尾，满天星辰随球闪烁',rarity:'legendary',stars:28},
 {kind:'paddle',id:'dragon',name:'神龙之刃',desc:'金鳞神龙盘踞刃身，龙首昂扬',rarity:'legendary',stars:30},
];
export function skinKey(kind:SkinKind,id:string){return `${kind}:${id}`;}
export function findSkin(kind:SkinKind,id:string){return SKIN_CATALOG.find(s=>s.kind===kind&&s.id===id);}
export function skinPrice(skin:SkinEntry){return RARITY[skin.rarity].price;}
export function skinsOf(kind:SkinKind){return SKIN_CATALOG.filter(s=>s.kind===kind);}
