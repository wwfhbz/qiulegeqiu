// 2.53.1 read-only funnel: where do WeChat players drop off between login and the leaderboard?
// Usage on the server:  cd /opt/qiulegeqiu-api/current && sudo /opt/qiulegeqiu-api/node/bin/node deploy/diagnose-uploads.mjs [hours=72]
// Prints counts only — no openid, nickname, IP or any per-player data. Opens the database read-only.
import {DatabaseSync} from 'node:sqlite';
const hours=Number(process.argv[2]||72),since=Date.now()-hours*3600000;
const db=new DatabaseSync(process.env.DB_PATH||'/var/lib/qiulegeqiu/leaderboard.sqlite',{readOnly:true});
const one=(sql,...a)=>Number(Object.values(db.prepare(sql).get(...a))[0]??0);
const out={
 '统计时间范围（小时）':hours,
 '1 微信登录成功的新玩家':one('SELECT COUNT(*) FROM wechat_identities WHERE created_at>=?',since),
 '2 其中已登记排行榜名字':one('SELECT COUNT(*) FROM wechat_identities WHERE created_at>=? AND player_id IS NOT NULL',since),
 '3 其中没登记上名字':one('SELECT COUNT(*) FROM wechat_identities WHERE created_at>=? AND player_id IS NULL',since),
 '4 开过联网局的微信玩家':one(`SELECT COUNT(DISTINCT ws.identity_id) FROM challenges c JOIN wechat_sessions ws ON ws.session_id=c.session_id WHERE c.created_at>=? AND c.id NOT IN (SELECT challenge_id FROM offline_challenges)`,since),
 '5 联网局总数':one('SELECT COUNT(*) FROM challenges WHERE created_at>=? AND id NOT IN (SELECT challenge_id FROM offline_challenges)',since),
 '6 联网局：打完并上传了结束记录':one('SELECT COUNT(*) FROM challenges WHERE created_at>=? AND finished_at IS NOT NULL AND id NOT IN (SELECT challenge_id FROM offline_challenges)',since),
 '7 联网局：已提交成绩':one(`SELECT COUNT(*) FROM challenges WHERE created_at>=? AND state='submitted' AND id NOT IN (SELECT challenge_id FROM offline_challenges)`,since),
 '8 联网局：打完但没提交成功':one(`SELECT COUNT(*) FROM challenges WHERE created_at>=? AND finished_at IS NOT NULL AND state<>'submitted' AND id NOT IN (SELECT challenge_id FROM offline_challenges)`,since),
 '9 离线补传尝试':one('SELECT COUNT(*) FROM offline_challenges WHERE created_at>=?',since),
 '10 成绩：验证通过':one(`SELECT COUNT(*) FROM scores WHERE submitted_at>=? AND verification_status='verified'`,since),
 '11 成绩：待复核':one(`SELECT COUNT(*) FROM scores WHERE submitted_at>=? AND verification_status='quarantined'`,since),
 '12 有成绩的玩家':one('SELECT COUNT(DISTINCT player_id) FROM scores WHERE submitted_at>=?',since),
};
for(const [k,v] of Object.entries(out))console.log(k+'：'+v);
