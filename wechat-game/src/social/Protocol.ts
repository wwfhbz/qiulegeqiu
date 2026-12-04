import {RULES_VERSION,ENDLESS_RULES_VERSION,ENDLESS_V4_RULES_VERSION,ENDLESS_BOARD_RULES_VERSIONS,isEndlessRules} from '../../../shared/Challenge';
export type SocialMode='campaign'|'endless';
export const SOCIAL_VERSION='2.1.0-social';
export const rulesFor=(mode:SocialMode)=>mode==='campaign'?RULES_VERSION:ENDLESS_RULES_VERSION;
/**
 * 2.42: one permanent endless key with a plain name (letters, digits, underscores). The friend board asks WeChat for
 * this key first; the older versioned keys (with dots, eleven of them) made getFriendCloudStorage fail on devices.
 */
export const ENDLESS_FRIEND_KEY='qqcj_endless_best_v1';
/** The pre-2.42 endless key (kept for reading old records) and the campaign key. */
export const legacyKey=(mode:SocialMode)=>'qqcj_'+mode+'_'+(mode==='endless'?ENDLESS_V4_RULES_VERSION:rulesFor(mode));
export const cloudKey=(mode:SocialMode)=>mode==='endless'?ENDLESS_FRIEND_KEY:legacyKey(mode);
export const cloudReadKeys=(mode:SocialMode)=>mode==='endless'?[...new Set([ENDLESS_FRIEND_KEY,legacyKey(mode),...ENDLESS_BOARD_RULES_VERSIONS.map(v=>'qqcj_endless_'+v)])]:[cloudKey(mode)];
/** What the friend board asks WeChat for: the new key plus the last versioned one (friends on an older client). */
export const friendReadKeys=(mode:SocialMode)=>mode==='endless'?[ENDLESS_FRIEND_KEY,legacyKey('endless')]:[cloudKey(mode)];
export interface CloudScore {schema:1;score:number;rulesVersion:string;marker:string;sourceRulesVersion?:string;stage?:number;/** 2.49: the best run's length (ms), for 最佳时间 on the friend board. */durationMs?:number}
export function cloudScore(value:string|undefined,mode:SocialMode):CloudScore|undefined{try{const r=JSON.parse(value||'');if(r.schema===1&&Number.isSafeInteger(r.score)&&r.score>=0&&typeof r.rulesVersion==='string'&&r.rulesVersion.length<=100&&(mode==='endless'?isEndlessRules(r.rulesVersion):r.rulesVersion===rulesFor(mode))&&typeof r.marker==='string'&&/^[a-zA-Z0-9_-]{16,80}$/.test(r.marker))return r;}catch{/* Invalid or old records never become invented scores. */}}
export interface KV {key:string;value:string}
/** One logical best, merging pre-unification keys without deleting or downgrading any record. */
export function cloudBest(rows:KV[],mode:SocialMode){let best:CloudScore|undefined;for(const key of cloudReadKeys(mode)){const record=cloudScore(rows.find(k=>k.key===key)?.value,mode);if(record&&(!best||record.score>best.score))best=record;}return best;}
export function cloudEnvelope(record:CloudScore,mode:SocialMode):CloudScore{return mode==='endless'?{...record,sourceRulesVersion:record.sourceRulesVersion??record.rulesVersion,rulesVersion:ENDLESS_V4_RULES_VERSION}:record;}
export interface FriendRecord {openid:string;nickname:string;avatarUrl:string;KVDataList:KV[]}
export function friendRows(data:FriendRecord[],mode:SocialMode){return data.filter(friend=>friend&&typeof friend.openid==='string'&&typeof friend.nickname==='string'&&typeof friend.avatarUrl==='string'&&Array.isArray(friend.KVDataList)).map((friend,index)=>({friend,index,record:cloudBest(friend.KVDataList,mode)})).filter((r):r is typeof r&{record:CloudScore}=>!!r.record).sort((a,b)=>b.record.score-a.record.score||a.index-b.index);}
/**
 * 2.40 friend board, 闯关 tab: how far each friend has come in the campaign (the local save — the campaign is not on
 * the global board). One permanent key; `level` is the furthest open level, `cleared` the levels cleared or skipped.
 */
export const PROGRESS_KEY='qqcj_progress_v1';
export const PROGRESS_LEVELS=24;
export interface CloudProgress {schema:1;level:number;cleared:number;stars:number;marker:string}
const int=(v:unknown,min:number,max:number)=>Number.isSafeInteger(v)&&(v as number)>=min&&(v as number)<=max;
export function cloudProgress(value:string|undefined):CloudProgress|undefined{try{const r=JSON.parse(value||'');if(r.schema===1&&int(r.level,1,PROGRESS_LEVELS)&&int(r.cleared,0,PROGRESS_LEVELS)&&int(r.stars,0,PROGRESS_LEVELS*3)&&typeof r.marker==='string'&&/^[a-zA-Z0-9_-]{16,80}$/.test(r.marker))return {schema:1,level:r.level,cleared:r.cleared,stars:r.stars,marker:r.marker};}catch{/* invalid records are ignored */}}
export const progressText=(p:{level:number;cleared:number})=>p.cleared>=PROGRESS_LEVELS?'全部通关':`第 ${p.level} 关`;
/** Further first (cleared levels, then stars). */
export const progressAhead=(a:{cleared:number;stars:number},b:{cleared:number;stars:number})=>a.cleared-b.cleared||a.stars-b.stars;
export function progressRows(data:FriendRecord[]){return data.filter(friend=>friend&&typeof friend.openid==='string'&&typeof friend.nickname==='string'&&typeof friend.avatarUrl==='string'&&Array.isArray(friend.KVDataList)).map((friend,index)=>({friend,index,record:cloudProgress(friend.KVDataList.find(k=>k.key===PROGRESS_KEY)?.value)})).filter((r):r is typeof r&{record:CloudProgress}=>!!r.record).sort((a,b)=>progressAhead(b.record,a.record)||a.index-b.index);}
/** Endless stage stored next to the score (2.40; older records have none). */
export const stageOf=(r:CloudScore)=>{const s=(r as CloudScore&{stage?:unknown}).stage;return Number.isSafeInteger(s)&&(s as number)>0&&(s as number)<10000?s as number:undefined;};
/** Friend-board columns (rank, player, two values) and their headers per tab. */
/** 2.49: the endless friend board adds 最佳时间 (five columns); 闯关 keeps four. */
export const FRIEND_COLUMNS={endless:[.11,.33,.2,.18,.18],campaign:[.12,.40,.27,.21]} as const;
export const FRIEND_LABELS={endless:['排名','好友','最高分','最高阶段','最佳时间'],campaign:['排名','好友','闯关进度','星星']} as const;
