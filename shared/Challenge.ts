export type ChallengeEvent = {type:'launch';tick:number;level:number;tripleRuleVersion?:2;brickPowerVersion?:2;trajectoryVersion?:1} | { type: 'ballLost' | 'lost' | 'clear' | 'next' | 'finish'; tick: number; level: number } | { type: 'hit'; tick: number; level: number; index: number; crush?: true } | { type: 'boss'; tick: number; level: number } | { type: 'power'; tick: number; level: number; kind: 'halve'|'triple'|'wide'|'life'|'bomb'|'plus3'|'pierce'|'fire'|'lightning'; dropId?:number } | { type:'bomb'; tick:number; level:number; target:string|null } | { type:'crushed'; tick:number; level:number } | { type:'bonus'; tick:number; level:number; kind:'plus3'|'pierce'|'fire'|'lightning'|'triple' } | { type:'revive'; tick:number; level:number } | { type:'boost'; tick:number; level:number } | { type:'skip'; tick:number; level:number } | { type:'supply'; tick:number; level:number } | { type:'rescue'; tick:number; level:number };
export interface ChallengeSummary { score: number; reachedLevel: number; bricksDestroyed: number; durationMs: number; completedAllLevels: boolean }
export const LEGACY_RULES_VERSION = '0.8.0-arcade-5l-10lv-v1';
export const PREVIOUS_RULES_VERSION = '1.2.0-arcade-5l-12lv-v1';
/** Frozen V1.3 season: tutorial quotas 80%/50%, ~4100-brick later levels. Kept for verification and history. */
export const V13_RULES_VERSION = '1.3.0-arcade-5l-12lv-drops-v2';
/** Frozen V1.5 season: level-1 X3 share 35%, levels 3–12 a 1500→2500-brick disc on the 9px grid. */
export const V15_RULES_VERSION = '1.5.0-arcade-5l-12lv-short-v3';
/** Frozen V1.6 season: tutorials 20%/12% drops, levels 3–12 fill the arena (1320→2560 bricks). */
export const V16_RULES_VERSION = '1.6.0-arcade-5l-12lv-full-v4';
/** Frozen V1.7 season: same layouts; random drops thin out per level (1/14 → 1/50), +1 life and bomb 0.3% each. */
export const V17_RULES_VERSION = '1.7.0-arcade-5l-12lv-scarce-v5';
/** V1.8: same levels and drops as 1.7; every power-up caught is worth +100 points. Only this season ranks as current. */
export const V18_RULES_VERSION = '1.8.0-arcade-5l-12lv-powerpts-v6';
/** Frozen campaign 1.9: levels 2–12 fill the whole bowl, lightning/pierce/fire at 1% of random drops on levels 3–12 (5 lives). */
export const V19_RULES_VERSION = '1.9.0-arcade-5l-12lv-fullskills-v7';
/** Frozen campaign 1.10: the 1.9 levels with 3 lives (same as endless). */
export const V110_RULES_VERSION = '1.10.0-arcade-3l-12lv-fullskills-v8';
/** Campaign 1.11: picture levels with hard, steel and bomb bricks and two bosses (3 lives). */
export const RULES_VERSION = '1.11.0-arcade-3l-12lv-patterns-v9';
/** Seasons played with 3 lives, rewarded skips and the revive effect ball. */
export function isThreeLifeCampaign(rules:string){return rules===RULES_VERSION||rules===V110_RULES_VERSION;}
/** Endless mode ("压迫下沉"): its own ruleset and its own board; never mixed into the campaign board. */
/** Frozen endless 1.0: drops every 8 → 30 bricks, wall stopped 80% down the bowl. */
export const ENDLESS_V1_RULES_VERSION = 'endless-1.0.0-3l-sink-v1';
/** Frozen endless 1.1: half the drops; the wall could sink right to the bowl bottom and seal the exit. */
export const ENDLESS_V2_RULES_VERSION = 'endless-1.1.0-3l-sink-v2';
/** Frozen endless 1.2: floor raised 64px above the bowl bottom; the wall only paused on the line. */
export const ENDLESS_V3_RULES_VERSION = 'endless-1.2.0-3l-sink-v3';
/** Frozen endless 1.3: 10s on the death line costs a life (then 5-row relief plus an effect ball); +100 per power caught. */
export const ENDLESS_V4_RULES_VERSION = 'endless-1.3.0-3l-sink-v4';
/** V1.4 changes verification rules only; every endless version shares one permanent board. */
export const ENDLESS_V5_RULES_VERSION = 'endless-1.4.0-3l-sink-v5';
/** Frozen V1.5: balance and initial rows only; ranking remains permanently mode-wide. */
export const ENDLESS_V6_RULES_VERSION = 'endless-1.5.0-3l-sink-v6';
/** Frozen V1.6: V1.5 balance; a lost life restarts the 10s pressure timer, and the relief lightning bonus scores its bricks. */
export const ENDLESS_V7_RULES_VERSION = 'endless-1.6.0-3l-sink-v7';
/** Frozen V1.7: a rewarded-video revive clears the bottom 20 rows (pressure deaths still clear 5). */
export const ENDLESS_V8_RULES_VERSION = 'endless-1.7.0-3l-sink-v8';
/** Frozen V1.8: hard/bomb/steel bricks join the wall by stage, a thin wall sinks faster, drops are spaced apart. */
export const ENDLESS_V9_RULES_VERSION = 'endless-1.8.0-3l-sink-v9';
/** Frozen V1.9: one life at the start, +1 life drops raise it to at most two. */
export const ENDLESS_V10_RULES_VERSION = 'endless-1.9.0-1l-sink-v10';
/** V1.10: the bowl's bottom opening widens step by step with the stage, at most up to the endless death line. Every endless version shares one permanent board. */
export const ENDLESS_RULES_VERSION = 'endless-1.10.0-1l-exit-v11';
/** Verification compatibility list only. Ranking must never use this version list. */
export const ENDLESS_BOARD_RULES_VERSIONS=[ENDLESS_V1_RULES_VERSION,ENDLESS_V2_RULES_VERSION,ENDLESS_V3_RULES_VERSION,ENDLESS_V4_RULES_VERSION,ENDLESS_V5_RULES_VERSION,ENDLESS_V6_RULES_VERSION,ENDLESS_V7_RULES_VERSION,ENDLESS_V8_RULES_VERSION,ENDLESS_V9_RULES_VERSION,ENDLESS_V10_RULES_VERSION,ENDLESS_RULES_VERSION] as const;
/** Most events one challenge may record (long endless runs log about one event per brick). Client and server share it. */
export const MAX_CHALLENGE_EVENTS=200000;
export const ENDLESS_BOARD='endless';
export const ENDLESS_RANKING_SCOPE='all-endless-versions';
/** Classification for supported challenge versions, not a leaderboard season filter. */
export function isEndlessRules(rules:string){return rules.startsWith('endless-');}
export function assertEndlessBoard(data:LeaderboardMetadata){if(data.board!==ENDLESS_BOARD||data.rankingScope!==ENDLESS_RANKING_SCOPE)throw Error('排行榜后端需更新为永久统一无尽榜；历史成绩仍保留');}
export const SUPPORTED_RULES_VERSIONS=[LEGACY_RULES_VERSION,PREVIOUS_RULES_VERSION,V13_RULES_VERSION,V15_RULES_VERSION,V16_RULES_VERSION,V17_RULES_VERSION,V18_RULES_VERSION,V19_RULES_VERSION,V110_RULES_VERSION,RULES_VERSION,ENDLESS_V1_RULES_VERSION,ENDLESS_V2_RULES_VERSION,ENDLESS_V3_RULES_VERSION,ENDLESS_V4_RULES_VERSION,ENDLESS_V5_RULES_VERSION,ENDLESS_V6_RULES_VERSION,ENDLESS_V7_RULES_VERSION,ENDLESS_V8_RULES_VERSION,ENDLESS_V9_RULES_VERSION,ENDLESS_V10_RULES_VERSION,ENDLESS_RULES_VERSION] as const;
/** Compatibility/audit inventory only. Live ranking uses mode, never a version whitelist. */
export const GLOBAL_BOARD_RULES_VERSIONS=[LEGACY_RULES_VERSION,PREVIOUS_RULES_VERSION,V13_RULES_VERSION,V15_RULES_VERSION,V16_RULES_VERSION,V17_RULES_VERSION,V18_RULES_VERSION,V19_RULES_VERSION,V110_RULES_VERSION,RULES_VERSION] as const;
/** Seasons whose first launch must declare preassigned tutorial powers and the X3 threshold rule. */
export function usesBrickPowers(rules:string){return rules===RULES_VERSION||rules===V110_RULES_VERSION||rules===V19_RULES_VERSION||rules===V18_RULES_VERSION||rules===V17_RULES_VERSION||rules===V16_RULES_VERSION||rules===V15_RULES_VERSION||rules===V13_RULES_VERSION;}

export const GLOBAL_BOARD='global';
export const CAMPAIGN_RANKING_SCOPE='all-campaign-versions';
/** Deprecated metadata retained for older clients; never identifies a ranking pool. */
export const GLOBAL_BOARD_COMPAT_VERSION='1.8.0-arcade-5l-12lv-powerpts-v6';
export const GLOBAL_BOARD_PATH='/leaderboard?board=global';
export interface LeaderboardMetadata {rankingScope?:string;board?:string;rankingRulesVersion?:string;rulesVersion?:string}
export function assertGlobalBoard(data:LeaderboardMetadata){
 if(data.board!==GLOBAL_BOARD||data.rankingScope!==CAMPAIGN_RANKING_SCOPE)throw Error('排行榜后端需要更新，暂时无法读取统一榜单；历史成绩仍保留，单机游戏不受影响');
}
export function assertChallengeSupport(data:{ok?:boolean;rulesVersion?:string;supportedRulesVersions?:readonly string[]}){
 if(data.ok!==true)throw Error('排行榜健康检查响应无效，请检查API代理配置');
 if(data.supportedRulesVersions!==undefined&&(!Array.isArray(data.supportedRulesVersions)||!data.supportedRulesVersions.every(value=>typeof value==='string')))throw Error('排行榜规则能力响应无效，请检查API代理配置');
 const supported=data.supportedRulesVersions??(data.rulesVersion?[data.rulesVersion]:[]);
 if(!supported.includes(RULES_VERSION))throw Error('服务器尚不支持十二关挑战，请更新排行榜后端；本轮仍可单机游玩');
}

/** Wire format changes independently from gameplay/scoring rules. */
export const CHALLENGE_PROTOCOL_VERSION=2;
export function assertChallengeProtocol(data:{challengeProtocolVersion?:unknown}){if(data.challengeProtocolVersion!==CHALLENGE_PROTOCOL_VERSION)throw Error('排行榜后端日志协议需要更新（需要协议2，支持dropId）；规则版本相同不代表接口兼容，本轮仍可单机游玩');}

/** Additive capability keeps the protocol-2 handshake compatible with existing clients. */
export const TRIPLE_RULE_FEATURE='triple-threshold20-v1';
export const BRICK_POWER_FEATURE='tutorial-brick-powers-v1';
export const TRAJECTORY_FEATURE='deterministic-trajectory-v1';
/** Rewarded-video help: up to 2 revives per run (+1 life) and up to 3 launch boosts (+3 balls) after a lost life. */
export const REWARD_FEATURE='ad-revive-boost-v1';
export const MAX_REVIVES=2,MAX_BOOSTS=3,BOOST_BALLS=3;
/** Rewarded-video level skip (campaign 1.10+): up to 2 per run, never the final level, no clear bonus. */
export const SKIP_FEATURE='ad-skip-v1';
export const MAX_SKIPS=2;
/**
 * Endless 1.8 rewarded help, once each per run: a start supply on the first launch (+3 balls and a 30s shield during which
 * pressing the line never costs a life) and a rescue while the wall presses the line (clears the bottom 5 rows).
 */
export const SUPPLY_FEATURE='ad-supply-rescue-v1';
export const SUPPLY_BALLS=3,SUPPLY_SHIELD_TICKS=3600,RESCUE_ROWS=5,RESCUE_MIN_PRESSURE=600;
/** 2.39: a finished run played without a connection can be uploaded later (POST /offline-challenges) and replay-verified. */
export const OFFLINE_FEATURE='offline-upload-v1';
export const CHALLENGE_FEATURES=[TRIPLE_RULE_FEATURE,BRICK_POWER_FEATURE,TRAJECTORY_FEATURE,REWARD_FEATURE,SKIP_FEATURE,SUPPLY_FEATURE,OFFLINE_FEATURE] as const;
export function assertTripleRuleSupport(data:{challengeFeatures?:unknown}){if(!Array.isArray(data.challengeFeatures)||!data.challengeFeatures.includes(TRIPLE_RULE_FEATURE))throw Error('排行榜后端尚不支持新版X3规则，请先更新后端；本轮仍可单机游玩');}

export function assertBrickPowerSupport(data:{challengeFeatures?:unknown}){if(!Array.isArray(data.challengeFeatures)||!data.challengeFeatures.includes(BRICK_POWER_FEATURE))throw Error('排行榜后端尚不支持新手关预分配道具，请先更新后端；本轮仍可单机游玩');}

/** Trajectory version is orthogonal to scoring rules: missing means frozen legacy physics (0). */
export function trajectoryVersionFor(events:readonly ChallengeEvent[]):0|1{return events.find(e=>e.type==='launch')?.trajectoryVersion??0;}
export function assertTrajectorySupport(data:{challengeFeatures?:unknown}){if(!Array.isArray(data.challengeFeatures)||!data.challengeFeatures.includes(TRAJECTORY_FEATURE))throw Error('排行榜后端需要更新以支持弹球防卡住轨迹；本轮仍可单机游玩');}
export function validateTrajectoryMarkers(events:readonly ChallengeEvent[]){let launched=false;for(const e of events)if(e.type==='launch'){if(e.trajectoryVersion!==undefined&&(e.trajectoryVersion!==1||launched))throw Error('轨迹版本标记只能在首次发射声明为1');launched=true;}}
