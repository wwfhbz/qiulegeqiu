import {WechatTransportError,logTransport,explicitPrivacyDenial,WX_LOGIN_BUDGET_MS} from './TransportDiagnostics';
import {drawGem} from '../../shared/CanvasUI';
import {RelativeSteer} from '../../src/Steer';
import {ENDLESS_BEST_KEY} from '../../src/endless/EndlessBest';
import {CloudSync} from './social/CloudSync';
import {FriendAccess,friendPermission} from './social/FriendAccess';
import {socialLog} from './social/Diagnostics';
import {progressText,PROGRESS_LEVELS,type SocialMode} from './social/Protocol';
import {FriendBoard} from './social/FriendBoard';
import {Profile} from './social/Profile';
import {drawShareCard,SHARE_CARD,type ShareScene} from './social/ShareCard';
import {scoreShare,shareTitle} from './social/Share';
import {ball as defaultAvatar} from '../../src/online/ranking/Artwork';
import {touchPoint} from './TouchPoint';
import {drawHud} from './GameChrome';
import {HapticTracker} from '../../src/Haptics';
import {VIEW,viewX,viewFraction} from '../../src/Viewport';
const MODE_KEY='qiulegeqiu:wechat-mode:v1';
/** 2.30.1: v2 key. A stored v1 'off' is ignored: 2.29.x could store it when WeChat's dialog failed (not a real choice). */
/** 2.30.2: the global leaderboard shows 8 rows per page. */
export const RANKING_PAGE_SIZE=8;
const NET_KEY='qiulegeqiu:wechat-online:v2',NET_KEY_V1='qiulegeqiu:wechat-online:v1',LOGIN_TIMEOUT_MS=WX_LOGIN_BUDGET_MS;
/** WeChat's privacy popup may stay open while the player reads it: wait longer than for a plain login. */
const CONSENT_TIMEOUT_MS=30000,CUSTOM_CONSENT_TIMEOUT_MS=180000;
const BOARD_OFFER_TITLE='用微信头像昵称上榜';
const QLOGO=/^https:\/\/([a-z0-9-]+\.)*qlogo\.cn\//,BOARD_NAME_SYNC_KEY='qiulegeqiu:wechat-board-name-sync:v1';
/** 2.39: background retry of stored offline runs (hourly while open), at most one attempt per minute. */
const OFFLINE_RETRY_MS=3600000,OFFLINE_MIN_GAP_MS=60000;
const randomKey=()=>{try{if(typeof crypto!=='undefined'&&crypto.randomUUID)return crypto.randomUUID();}catch{/* WeChat has no crypto */}const h=()=>Math.floor(Math.random()*0x10000).toString(16).padStart(4,'0');return `${h()}${h()}-${h()}-4${h().slice(1)}-${(8+Math.floor(Math.random()*4)).toString(16)}${h().slice(1)}-${h()}${h()}${h()}`;};
const BOARD_ASK_KEY='qiulegeqiu:wechat-board-ask:v1',STARS_KEY='qiulegeqiu:wechat-stars:v1',SHARDS_KEY='qiulegeqiu:wechat-shards:v1',SHARDS_MIGRATED_KEY='qiulegeqiu:wechat-shards-migrated:v1',TRAIL_GRANDFATHER_KEY='qiulegeqiu:wechat-trail-stars-kept:v1';
const SETTING={music:'qiulegeqiu:wechat-music:v1',sfx:'qiulegeqiu:wechat-sfx:v1',vibrate:'qiulegeqiu:wechat-vibrate:v1',trail:'qiulegeqiu:wechat-trail:v1',trails:'qiulegeqiu:wechat-trails:v1',paddle:'qiulegeqiu:wechat-paddle:v1',paddles:'qiulegeqiu:wechat-paddles:v1',runs:'qiulegeqiu:wechat-runs:v1',guide:'qiulegeqiu:wechat-mp-guide:v1'};
const REVIVE_TITLE='生命耗尽';
import {OCEAN,brickColor} from '../../shared/VisualTheme';
import {drawIcon,type IconName} from '../../shared/Icons';
import {canvasText,neonButton,candyButton,iconKey,isPressed,setPressPoint,NEON,type NeonAccent} from '../../shared/CanvasUI';
import {scoreHistoryLines} from '../../shared/ScoreHistory';
import {nicknameQuotaText} from '../../shared/NicknamePolicy';
import {assertGlobalBoard,assertEndlessBoard,type LeaderboardMetadata} from '../../shared/Challenge';
import type {GameMode} from '../../src/Game';
import {GAME_NAME} from '../../shared/Brand';
import {Game} from '../../src/Game';
import {startFromPlayfield} from '../../src/PlayfieldStart';
import {C} from '../../src/GameConfig';
import {Renderer} from '../../src/Renderer';
import {WechatPlatform} from './WechatPlatform';
import {centralActionFor,activateCentralAction} from '../../src/CentralAction';
import {ChallengeSync} from '../../src/online/ChallengeSync';
import {OfflineRuns} from '../../src/online/OfflineRuns';
import type {Me,BestScore} from '../../src/online/ApiClient';
import {WechatApi} from './Api';
import {layout,inside,type Rect} from './Layout';
import {context} from './CanvasAdapter';
import {rankingCard,type RankingScore} from '../../src/online/ranking/Presentation';
import {Panel,type Action} from './Panel';
import {WechatAds} from './Ads';
import {AD_UNITS} from './AdConfig';
import {MAX_REVIVES,MAX_SKIPS} from '../../shared/Challenge';
import {isTrailSkin} from '../../shared/Skins';
import type {TrailSkin,PaddleSkin} from '../../src/Renderer';
import {privacy,agreement} from './Policies';
import {CampaignProgress,MAX_STARS,LEGACY_PADDLE_STAR_UNLOCKS,LEGACY_TRAIL_STAR_UNLOCKS} from '../../src/campaign/Progress';
import {ShardWallet,SHARD_RULES,dayKey} from '../../src/campaign/Shards';
import {SKIN_CATALOG,findSkin,skinKey,skinsOf,type SkinKind} from '../../src/campaign/SkinCatalog';
import {Wardrobe} from './Wardrobe';
import {Analytics} from './Analytics';
import {RewardGate} from './RewardGate';
import {CloudSave,type SaveSummary} from './CloudSave';
import {AvatarCache} from './social/AvatarCache';
import {Tutorial,spotlight,finger,card,MOVE_GOAL,type Spot,type TipKind} from './Tutorial';
import type {WechatInfo} from './social/Profile';
import {loadSkinArt} from '../../src/SkinPaint';
import {Inventory,DailyBonus,WELFARE,ITEMS,ITEM_KINDS,rewardText,type ItemKind,type Reward,type TaskId} from '../../src/campaign/Welfare';
import type {WelfareView,WelfareTab} from './WelfareView';
import type {CollectionView} from './Collection';
import {LEVELS,CHAPTER_SIZE,CHAPTERS} from '../../src/Levels';
import type {Wx,Canvas,Config,TouchEvent} from './Platform';
import {GameClub} from './GameClub';
import {PrivacyPrompt} from './PrivacyPrompt';
interface Region {code:string;prefix:string;name:string;hasChildren:boolean;path:string}
// This ID is only an idempotency key, never an authentication credential.
function clientId(){return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const n=Math.floor(Math.random()*16);return (c==='x'?n:(n&3)|8).toString(16);});}
/** Candy key in custom colours (top, bottom, drop edge): the dark gear key and the pink skins key. */
export class MiniGameApp {
 readonly game:Game;readonly progress:CampaignProgress;readonly shards!:ShardWallet;readonly wardrobe!:Wardrobe;readonly cloudSave!:CloudSave;readonly tutorial!:Tutorial;readonly inventory!:Inventory;readonly daily!:DailyBonus;readonly analytics:Analytics;private readonly rewardGate=new RewardGate();readonly api:WechatApi;readonly panel=new Panel();readonly canvas:Canvas;
 readonly platform:WechatPlatform;readonly profile:Profile;private cloud:CloudSync;private scoreShareImage?:string;private sharing=false;
 private rankingArt?:CanvasImageSource;
 private backgroundFill?:CanvasGradient|string;
 private arena:Canvas;private renderer:Renderer;private ctx:CanvasRenderingContext2D;private sync:ChallengeSync;
 private view=layout(375,667);private dpr=1;private previous=0;private active=true;private online=false;private offlinePreference=false;private busy=false;private lastEnd=-1;
 private touch?:{id:number;x:number;y:number;moved:boolean;drag:boolean;lastY:number;mode?:GameMode};private actions:{rect:Rect;run:()=>void}[]=[];
 private lowDevice=false;private boardLoading=false;private boardRevision=0;private me?:Me;private nicknameDraft='';private region:Region={code:'ISO:CN',prefix:'中国',name:'中国',hasChildren:true,path:''};private shareImage?:string;
 constructor(private wx:Wx,config:Config){
  try{this.lowDevice=(wx.getDeviceInfo?.().benchmarkLevel??30)<20;}catch{/* Old runtimes use viewport/frame-time fallback. */}
  this.platform=new WechatPlatform(wx);this.canvas=this.platform.createCanvas();this.arena=this.platform.createCanvas();const cache=this.platform.createCanvas();
  this.panel.configureRankingCache(()=>this.platform.createCanvas());

  const rankingImage=wx.createImage?.();if(rankingImage){rankingImage.onload=()=>{this.rankingArt=rankingImage as unknown as CanvasImageSource;};rankingImage.src="assets/ranking-scene.jpg";}
  // 2.25 artwork skins (painted fallback until each image has loaded).
  loadSkinArt('assets/skins/',()=>wx.createImage?.());
  this.ctx=context(this.canvas);context(this.arena);context(cache);
  this.api=new WechatApi(wx,config);this.profile=new Profile(wx);
  // 2.46: opened from a 朋友圈 share (scene 1155) the game runs in WeChat's single-page preview: no login, ranking or 游戏圈.
  try{this.timelinePreview=wx.getLaunchOptionsSync?.().scene===1155;}catch{/* optional API */}
  this.privacy=new PrivacyPrompt(wx);
  this.club=new GameClub(wx);this.panel.club=this.club.supported&&!this.timelinePreview;this.panel.avatars=new AvatarCache(()=>wx.createImage?.());
  // 2.32 新手引导: players who already finished a run skip the hands-on first-run steps.
  this.cloud=new CloudSync(wx,this.api);
  this.game=new Game(undefined,()=>{},undefined,this.platform.createAudio());
  // Level map stars (this phone only; never part of scoring).
  this.progress=new CampaignProgress({read:()=>{const v=this.platform.read(STARS_KEY);return typeof v==='string'?v:null;},write:v=>this.platform.write(STARS_KEY,v)});
  this.game.onLevelCleared=(level,stars)=>{this.progress.record(level,stars);this.postFriendProgress();if(stars===3){this.daily.record('stars3',1);const got=this.shards.earnThreeStars(level);this.addRunShards(got);if(got)this.shardGain(got,`第${level}关首次三星`);}this.panel.mapStars=`${this.progress.total}/${MAX_STARS}`;};this.game.onLevelEntered=level=>this.progress.reach(level);
  this.shards=new ShardWallet({read:()=>this.platform.read(SHARDS_KEY),write:v=>this.platform.write(SHARDS_KEY,v)});
  // 2.22: skins owned / worn / on trial (same storage keys as every earlier version) and anonymous shop stats.
  this.wardrobe=new Wardrobe({read:key=>this.platform.read(key),write:(key,value)=>this.platform.write(key,value)},this.shards,()=>this.progress.total,(kind,id)=>{if(!this.renderer)return;if(kind==='trail')this.renderer.trail=id as TrailSkin;else this.renderer.paddleSkin=id as PaddleSkin;},()=>this.game?.endlessBest.stage??0);
  this.analytics=new Analytics(wx);
  // 2.23 福利中心: stocked items, 7-day sign-in and daily tasks (local, like shards).
  const welfareStore={read:(key:string)=>this.platform.read(key),write:(key:string,value:unknown)=>this.platform.write(key,value)};
  this.inventory=new Inventory(welfareStore);this.daily=new DailyBonus(welfareStore,reward=>this.payReward(reward));this.panel.mapStars=`${this.progress.total}/${MAX_STARS}`;
  // V2.15 unlocked trails by stars alone: keep those for good, once (new unlocks follow the 12-star + video rule).
  if(this.platform.read(TRAIL_GRANDFATHER_KEY)!==true){const own=this.platform.read(SETTING.trails),list:string[]=Array.isArray(own)?own.filter((v):v is string=>typeof v==='string'&&isTrailSkin(v)):[];for(const [id,need] of Object.entries(LEGACY_TRAIL_STAR_UNLOCKS))if(this.progress.total>=need&&!list.includes(id))list.push(id);this.platform.write(SETTING.trails,list);this.platform.write(TRAIL_GRANDFATHER_KEY,true);}
  // 2.17: paddles that 2.15/2.16 unlocked by lifetime stars become owned for good (new skins are bought with shards).
  if(this.platform.read(SHARDS_MIGRATED_KEY)!==true){const own=this.platform.read(SETTING.paddles),list:string[]=Array.isArray(own)?own.filter((v):v is string=>typeof v==='string'):[];for(const [id,need] of Object.entries(LEGACY_PADDLE_STAR_UNLOCKS))if(this.progress.total>=need&&!list.includes(id))list.push(id);this.platform.write(SETTING.paddles,list);this.platform.write(SHARDS_MIGRATED_KEY,true);}
  // 2.9: the top-bar speaker is gone; an old master mute becomes "effects off + music off" in the menu switches.
  if(this.platform.read('qiulegeqiu:wechat-muted:v1')===true){this.platform.write(SETTING.sfx,false);this.platform.write(SETTING.music,false);this.platform.write('qiulegeqiu:wechat-muted:v1',false);}
  // Settings (each remembered): background music, sound effects, vibration, and the comet-tail skin.
  this.game.audio.setMusic(this.platform.read(SETTING.music)!==false);this.game.audio.setSfx(this.platform.read(SETTING.sfx)!==false);
  this.vibrationOn=this.platform.read(SETTING.vibrate)!==false;
  this.ads=new WechatAds(wx,config.ads??AD_UNITS);
  // A revive is only offered when a rewarded video can play and (online) the server verifies revives for ranking.
  // A revive card in stock counts as a way to revive, even without an ad (same verified revive event and cap).
  this.game.canOfferRevive=()=>(this.ads.rewardedAvailable||this.inventory.count('revive')>0)&&(!this.online||this.sync.rewardsSupported);
  // A shared score card opens straight into the same mode.
  try{const mode=wx.getLaunchOptionsSync?.().query?.mode;if(mode==='endless'||mode==='campaign'){this.game.setMode(mode);this.platform.write(MODE_KEY,mode);}}catch{/* Optional API. */}
  if(this.platform.read(MODE_KEY)==='endless')this.game.setMode('endless');
  this.game.endlessBest.attach({read:()=>{const v=this.platform.read(ENDLESS_BEST_KEY);return typeof v==='string'?v:null;},write:value=>this.platform.write(ENDLESS_BEST_KEY,value)});this.tutorial=new Tutorial({read:k=>this.platform.read(k),write:(k,v)=>this.platform.write(k,v)},()=>({runs:Number(this.platform.read(SETTING.runs))||0,cleared:this.progress.stars.filter(n=>n>0).length,endless:this.game.endlessBest.score>0||this.game.endlessBest.stage>0}));
  const renderHost=this.platform.rendererHost(cache,()=>({width:this.view.arena.width,height:this.view.arena.height}),()=>this.dpr);renderHost.lowPerformance=()=>this.lowDevice||this.view.width<360;this.renderer=new Renderer(this.arena,renderHost);this.renderer.trail=this.selectedTrail();this.renderer.paddleSkin=this.selectedPaddle();
  this.sync=new ChallengeSync(this.api,this.game,()=>Date.now(),clientId);this.resize();
  // Learn once whether the server verifies the endless start supply, so it can be offered before the first launch.
  // Only for players who already chose online play: nothing touches the network before that consent.
  if(this.api.authenticated&&!this.offlinePreference)void this.sync.probe();
  // 2.27 cloud save: back up / restore progress once the player has logged in (same consent as online play).
  this.offlineRuns=new OfflineRuns({read:k=>this.platform.read(k),write:(k,v)=>this.platform.write(k,v),remove:k=>{try{wx.removeStorageSync(k);}catch{/* best effort */}}},this.api);
  this.cloudSave=new CloudSave({read:k=>this.platform.read(k),write:(k,v)=>this.platform.write(k,v),remove:k=>{try{wx.removeStorageSync(k);}catch{/* best effort */}}},this.api,{
   reload:s=>this.cloudReload(s),choose:async(local,cloud)=>(await this.modal('选择要保留的进度',`本机：${this.saveLine(local)}\n云端：${this.saveLine(cloud)}\n另一台设备也玩过。选「用云端」会替换本机进度。`,'用云端','保留本机')).confirm?'cloud':'local'});
  // 2.29: remember the network choice; players who already logged in before count as having agreed.
  // 2.30.1: online is the default — nothing stored yet still means on (WeChat's privacy popup confirms it on the first run).
  {const v=this.platform.read(NET_KEY),old=this.platform.read(NET_KEY_V1);this.netConsent=v==='on'?v:old==='on'||this.api.authenticated?'on':undefined;if(v==='off')this.platform.write(NET_KEY,'');if(this.netConsent&&v!==this.netConsent)this.platform.write(NET_KEY,this.netConsent);this.offlinePreference=false;}
  if(this.api.authenticated)void this.cloudSave.sync();
  else if(this.netConsent==='on'&&!this.timelinePreview)void this.loginWithPrivacy().catch(e=>{this.loginError=(e as Error).message||'未知原因';/* the next run or launch tries again */});
  wx.onTouchStart(e=>this.down(e));wx.onTouchMove(e=>this.move(e));wx.onTouchEnd(e=>this.up(e));wx.onTouchCancel(()=>{this.touch=undefined;this.steer.end();});
  wx.onHide(()=>this.hide());wx.onShow(()=>{this.active=true;this.previous=0;this.resize();this.platform.resume();this.panel.friend?.resume();this.cloud.resume();void this.flushOffline();});wx.onWindowResize?.(()=>this.resize());
  this.watchUpdates();
  wx.showShareMenu({menus:['shareAppMessage','shareTimeline']});wx.onShareAppMessage(()=>this.shareData());
  wx.onShareTimeline?.(()=>{const d=this.shareData();return {title:d.title,imageUrl:d.imageUrl,query:d.query};});if(typeof setTimeout==='function')setTimeout(()=>this.makeShareImage(),1500);else this.makeShareImage();// after the arena has been drawn once
 }
 resize(){this.profile?.clearButton();const w=this.wx.getWindowInfo();const menu=this.wx.getMenuButtonBoundingClientRect?.();this.view=layout(w.windowWidth,w.windowHeight,w.safeArea?.top,w.safeArea?.bottom,menu?.bottom,menu?.top,menu?.left);this.dpr=Math.min(w.pixelRatio||1,2);
  this.canvas.width=Math.round(w.windowWidth*this.dpr);this.canvas.height=Math.round(w.windowHeight*this.dpr);this.backgroundFill=undefined;this.renderer.resize();}
 run(){this.platform.start(now=>this.frame(now));}
 dispose(){this.club?.dispose();this.profile.clearButton();this.panel.close();this.platform.dispose();this.renderer.dispose();this.game.dispose();}
 hide(){this.club?.place();void this.cloudSave?.push(true);this.profile.clearButton();this.panel.friend?.hide();this.platform.suspend();this.game.audio.suspend();this.active=false;this.previous=0;this.touch=undefined;this.steer.end();this.game.pause();if(this.online)void this.sync.flush().catch(()=>{});}
 frame(now:number){if(!this.active)return;void this.cloudSave.push();if(this.updateReady&&!this.updatePrompted)this.promptUpdate();if(this.panel.title!=='我的资料'&&this.panel.title!==BOARD_OFFER_TITLE)this.profile.clearButton();if(Date.now()-this.offlineTried>OFFLINE_RETRY_MS)void this.flushOffline();const t0=this.touch;setPressPoint(t0&&!t0.moved&&!t0.drag&&!this.tipTouch?{x:t0.x,y:t0.y}:undefined);const dt=this.previous?Math.min(.1,Math.max(0,(now-this.previous)/1000)):0;this.previous=now;
  // Before the first choice the picker stays up; if another panel closes over it, show it again.
  if(this.picking&&!this.panel.open)this.modePicker();
  else if(this.game.awaitingRevive&&this.panel.title!==REVIVE_TITLE&&!this.busy)this.revivePanel();
  else if(this.game.practice&&!this.panel.open&&!this.busy&&(this.game.state==='levelComplete'||this.game.state==='gameOver')){if(this.game.state==='gameOver'&&!this.game.awaitingRevive&&this.lastEnd!==this.game.journal.generation){this.lastEnd=this.game.journal.generation;this.countRun();this.trackRunEnd(Number(this.platform.read(SETTING.runs))||0);void this.cloudSave.push(true);}if(!this.guide)this.practicePanel();}
  else if(!this.game.practice&&!this.panel.open&&!this.busy&&(this.game.state==='gameOver'||this.game.state==='victory')&&this.lastEnd===this.game.journal.generation)this.resultPage();
  this.game.update(dt);this.tutorialTick();this.haptics();this.checkTrialExpiry(now);this.earnPlayShards();if(this.online)this.sync.observe();if(!this.panel.ranking&&!this.panel.friend&&!this.titleOpen)this.renderer.draw(this.game.physics,this.game.state==='ready',now);this.panel.shards=this.shards.balance;this.panel.welfareDot=this.daily.pending();this.panel.netStatus=this.netStatus;this.draw(now);if(this.privacy.visible){if(this.game.state==='running'){this.game.pause();this.privacyPaused=true;}this.drawPrivacy(this.ctx);}this.placeClub();this.drawShardPop();
  if(!this.game.practice&&(this.game.state==='gameOver'||this.game.state==='victory')&&!this.game.awaitingRevive&&this.lastEnd!==this.game.journal.generation){this.lastEnd=this.game.journal.generation;this.result();}
  // The banner lives only at the bottom of the result page, never during play.
  if(this.panel.resultView&&!this.guide)this.ads.showBanner(this.view.width,this.view.height,this.view.bottom);else this.ads.hideBanner();
 }
 private draw(now:number){const c=this.ctx,v=this.view;c.setTransform(this.dpr,0,0,this.dpr,0,0);
  // The mode picker is a page of its own: it covers the whole screen (game, HUD and top bar).
  if(this.titleOpen){this.actions=[];this.panel.screen={height:v.height,top:v.titleY,resultTop:v.top+8,muted:this.game.audio.muted};this.panel.draw(c,v.width,v.titleY,v.bottom-(this.panel.resultView?this.ads.bannerHeight:0),now);if(this.guide)this.drawGuide(c,now);return;}
  // Candy-night sky with two soft glows, like the web version.
  // Deep-space backdrop: one cached linear gradient (cheap). Radial glows or a full-screen image blit every frame
  // cost up to half the frame rate on tablets, so the WeChat build keeps the plain gradient.
  if(!this.backgroundFill){const gradient=c.createLinearGradient(0,0,0,v.height);gradient?.addColorStop(0,'#081028');gradient?.addColorStop(.45,'#050816');gradient?.addColorStop(1,'#03050C');this.backgroundFill=gradient||OCEAN.colors.background;
}
  c.fillStyle=this.backgroundFill;c.fillRect(0,0,v.width,v.height);
  const g=this.game;drawHud(c,g,{x:6,y:v.hudY,width:v.width-12,height:v.hudHeight});
  if(!this.panel.ranking&&!this.panel.friend)c.drawImage(this.arena as CanvasImageSource,v.arena.x,v.arena.y,v.arena.width,v.arena.height);this.actions=[];
  // 2.34: the central action ("继续游戏", "选择模式", …) is a gold candy button with a play arrow.
  const button=(rect:Rect,label:string,run:()=>void)=>{const down=isPressed(rect);candyButton(c,rect,'gold',rect.height/2,down);const dy=down?3:0;c.font='900 16px '+OCEAN.fonts.body;const tw=Math.min(c.measureText(label).width,rect.width-50),left=rect.x+rect.width/2-(tw+24)/2;
   drawIcon(c,'play',left+8,rect.y+(rect.height-4)/2+dy,16,'#6A3A00');c.textAlign='left';c.textBaseline='middle';c.fillStyle='#5A2C00';c.fillText(label,left+24,rect.y+(rect.height-4)/2+dy+1,tw);this.actions.push({rect,run});};
  // 2.34: glossy candy keys with a bigger, shadowed icon; each key has its own colour and sinks while pressed.
  const iconButton=(rect:Rect,icon:IconName,run:()=>void,accent:NeonAccent|'gear'|'pink'|'sky'='sky')=>{const size=22;
   {const style=accent==='gold'?'gold':accent==='pink'?'pink':accent==='gear'?'violet':'sky';iconKey(c,rect,style,(x,y,color)=>drawIcon(c,icon,x,y,size,color),style==='gold'?'#6A3A00':style==='violet'?'#FFD24D':'#FFFFFF');}
   this.actions.push({rect:{x:rect.x-2,y:rect.y-4,width:44,height:44},run});};
  const shield=g.physics.endless?.shieldSeconds??0;
  if(g.physics.wideRemaining>0||g.score.multiplier>1||shield>0)canvasText(c,`${shield>0?'护盾 '+Math.ceil(shield)+' 秒 ':''}${g.physics.wideRemaining>0?'加宽 '+g.physics.wideRemaining.toFixed(1)+' 秒 ':''}${g.score.multiplier>1?'连击 ×'+g.score.multiplier:''}`,v.width/2,v.buttonsY-6,v.width-16,10,OCEAN.colors.positive,'center');
  // Long endless runs: warn before the record limit makes the run impossible to submit.
  if(g.journal.truncated||g.journal.nearLimit)canvasText(c,g.journal.truncated?'记录已满，本局无法上榜':'记录即将满额，请尽快结束本局',v.width/2,v.buttonsY-22,v.width-16,11,OCEAN.colors.warning,'center');
  const action=centralActionFor(g);
  if(g.state==='levelComplete'&&g.result){c.fillStyle=OCEAN.colors.text;c.font='14px sans-serif';c.fillText(`第${g.levels.current.number}关突破！本关 ${g.result.levelTotal} 分${g.lastStars?'  '+'★'.repeat(g.lastStars)+` ${g.lastStars}星`:''}`,v.width/2,v.arena.y+(C.arena.y-VIEW.y)*v.scale-38);}
  if(g.state==='paused'){c.fillStyle=OCEAN.alpha.veil;c.fillRect(v.arena.x,v.arena.y,v.arena.width,v.arena.height);}
  // After a finished run the central button reopens the mode picker instead of retrying the same mode.
  const ended=(g.state==='gameOver'||g.state==='victory')&&!g.practice;
  if(ended&&!this.busy&&!this.panel.open){const centerY=v.arena.y+(C.arena.y-VIEW.y)*v.scale;button({x:v.width/2-70,y:centerY-22,width:140,height:44},'选择模式',()=>this.modePicker());}
  else if(action&&g.state!=='ready'&&!this.busy){const centerY=v.arena.y+(C.arena.y-VIEW.y)*v.scale;button({x:v.width/2-70,y:centerY-22,width:140,height:44},action.label.replace('▶ ',''),()=>void this.activate());}
  // After a lost life (never at a level start): an optional rewarded video for +3 balls on the next launch.
  if(!this.panel.open&&!this.busy&&g.state==='ready'){const r={x:v.width/2-96,y:v.arena.y+v.arena.height-60,width:192,height:38};
   const mint=(rect:Rect,label:string,run:()=>void)=>{c.fillStyle='rgba(20,110,85,.9)';c.beginPath();c.roundRect(rect.x,rect.y+3,rect.width,rect.height,19);c.fill();const mg=c.createLinearGradient(0,rect.y,0,rect.y+rect.height);mg?.addColorStop(0,'#9FF7DF');mg?.addColorStop(1,'#2FC79A');c.fillStyle=mg||'#2FC79A';c.beginPath();c.roundRect(rect.x,rect.y,rect.width,rect.height,19);c.fill();c.font=`900 14px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#063A2C';c.fillText(label,rect.x+rect.width/2,rect.y+rect.height/2,rect.width-24);this.actions.push({rect,run});};
   const film=(rect:Rect,label:string,run:()=>void)=>{candyButton(c,rect,'gold',19);drawIcon(c,'film',rect.x+26,rect.y+rect.height/2,18,'#6A3A00');c.font=`800 14px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#5A2C00';c.fillText(label,rect.x+rect.width/2+12,rect.y+rect.height/2,rect.width-56);this.actions.push({rect,run});};
   if(g.boostArmed)canvasText(c,'下一球 +3 已就绪，点击球场发射',v.width/2,r.y+r.height/2,v.width-24,12,NEON.gold,'center');
   else if(g.supplyArmed)canvasText(c,'开局补给已就绪：+3 球 · 30 秒护盾，点击球场发射',v.width/2,r.y+r.height/2,v.width-24,12,NEON.gold,'center');
   else if(g.canBoost&&this.ads.rewardedAvailable&&(!this.online||this.sync.rewardsSupported))film(r,'看视频：下一球 +3',()=>void this.watchReward('boost'));
   // Endless start supply: offered before the first launch when the server (or an offline run) can verify it.
   // Endless start supply: a stocked item first (no video), otherwise the video; both only where the run can verify it.
   else if(g.canSupply&&this.inventory.count('supply')>0&&this.supplyVerifiable)mint({x:v.width/2-120,y:r.y,width:240,height:r.height},`使用开局补给（剩 ${this.inventory.count('supply')}）`,()=>this.useItem('supply'));
   else if(g.canSupply&&this.supplyOffered)film({x:v.width/2-120,y:r.y,width:240,height:r.height},'看视频开局：+3 球 · 30 秒护盾',()=>void this.watchReward('supply'));}
  // Endless rescue: while the wall presses the line, a one-off button clears the bottom 5 rows (the video pauses the game).
  if(!this.panel.open&&!this.busy&&g.state==='running'&&g.canRescue&&(!this.online||this.sync.supplySupported)&&this.inventory.count('rescue')>0){
   // A stocked rescue: used at once, no video.
   const r={x:v.width/2-100,y:v.arena.y+v.arena.height*.58,width:200,height:38};c.fillStyle='rgba(20,110,85,.9)';c.beginPath();c.roundRect(r.x,r.y+3,r.width,r.height,19);c.fill();const mg=c.createLinearGradient(0,r.y,0,r.y+r.height);mg?.addColorStop(0,'#9FF7DF');mg?.addColorStop(1,'#2FC79A');c.fillStyle=mg||'#2FC79A';c.beginPath();c.roundRect(r.x,r.y,r.width,r.height,19);c.fill();
   c.font=`900 14px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#063A2C';c.fillText(`救命！使用压线救援（剩 ${this.inventory.count('rescue')}）`,r.x+r.width/2,r.y+r.height/2,r.width-16);this.actions.push({rect:r,run:()=>this.useItem('rescue')});}
  else if(!this.panel.open&&!this.busy&&g.state==='running'&&g.canRescue&&this.ads.rewardedAvailable&&(!this.online||this.sync.supplySupported)){
   const r={x:v.width/2-100,y:v.arena.y+v.arena.height*.58,width:200,height:38};candyButton(c,r,'gold',19);drawIcon(c,'film',r.x+26,r.y+r.height/2,18,'#6A3A00');c.font=`800 14px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#5A2C00';c.fillText('救命！看视频清底部 5 行',r.x+r.width/2+12,r.y+r.height/2,r.width-56);this.actions.push({rect:r,run:()=>void this.watchReward('rescue')});}
  // Touch strip under the arena: a quiet hint; dragging here steers the paddle (see down/move).
  // Joined to the arena's bottom edge: same width, rounded bottom corners, and a swipe hint (the real paddle is the only paddle).
  if((!this.panel.open||this.picking)&&v.pad.height>=30){const p={x:v.arena.x,y:v.pad.y,width:v.arena.width,height:v.pad.height};// Fills to the screen bottom: the whole strip steers.
   // Borderless: no frame around the arena; the strip is a plain dark band from the arena's bottom edge to the screen bottom.
   c.save();c.fillStyle='rgba(6,10,24,.95)';c.fillRect(p.x,p.y,p.width,p.height);
   // A quiet swipe hint (no duplicate paddle): ‹‹‹ 左右滑动控制挡板 ››› with arrows drifting outward.
   const cy=p.y+Math.min(p.height/2,p.height*.45);
   c.restore();
   c.font=`500 12px ${OCEAN.fonts.body}`;const label='左右滑动控制挡板',half=Math.min(c.measureText(label).width,v.width-120)/2+16;
   canvasText(c,label,v.width/2,cy,v.width-120,12,'#8FA6C8','center');
   const pressed=this.touch?.drag&&inside(v.pad,this.touch.x,this.touch.y);
   c.save();c.lineWidth=2;c.lineCap='round';c.lineJoin='round';
   for(const side of [-1,1])for(let i=0;i<3;i++){
    // Outermost arrow lights last, so the wave reads as "slide outward".
    const phase=((now/1600-i*.125)%1+1)%1,alpha=.2+.75*Math.max(0,Math.sin(Math.min(1,phase/.8)*Math.PI));
    const x=v.width/2+side*(half+i*11);c.strokeStyle=pressed?`rgba(255,226,122,${alpha})`:`rgba(79,227,255,${alpha})`;
    c.beginPath();c.moveTo(x-side*3.5,cy-5);c.lineTo(x+side*1.5,cy);c.lineTo(x-side*3.5,cy+5);c.stroke();}
   c.restore();}
  // Top bar like the web: ⚙ settings at the top-left (capsule row, beside the title); mode switch, then pause · skins · trophy.
  iconButton({x:6,y:v.top-2,width:40,height:36},'gear',()=>this.settings(),'gear');
  iconButton({x:v.width-50,y:v.titleY,width:40,height:36},'trophy',()=>this.openBoard(),'gold');
  iconButton({x:v.width-98,y:v.titleY,width:40,height:36},'hanger',()=>this.skins(),'pink');
  c.font=`900 23px ${OCEAN.fonts.body}`;c.textAlign='left';c.textBaseline='middle';const titleGold=c.createLinearGradient(0,v.top,0,v.top+32);titleGold?.addColorStop(0,'#FFFFFF');titleGold?.addColorStop(.6,'#FFE27A');titleGold?.addColorStop(1,'#FFB31F');c.fillStyle=titleGold||'#FFE27A';c.fillText(GAME_NAME,54,v.top+v.barHeight/2,Math.max(60,v.barRight-62));
  neonButton(c,{x:4,y:v.titleY+4,width:118,height:40},'dim',20);
  for(const tab of v.modeTabs){const selected=tab.mode===g.mode,visual={x:tab.x,y:v.titleY+6,width:tab.width,height:36};if(selected)candyButton(c,visual,'gold',18);c.font=`800 14px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=selected?'#5A2C00':OCEAN.colors.secondary;c.fillText(tab.mode==='campaign'?'闯关':'无尽',tab.x+tab.width/2,v.titleY+24,tab.width-8);this.actions.push({rect:tab,run:()=>void this.requestMode(tab.mode)});}
  // Pause opens the menu; like the web key it shows ▶ while the game is paused, and tapping it again resumes.
  iconButton(this.pauseKey,g.state==='paused'||this.menuOpen?'play':'pause',()=>this.menu());
  this.panel.screen={height:v.height,top:v.titleY,resultTop:v.top+8,muted:this.game.audio.muted};
  // Boards start below the WeChat capsule (its row stays clear), so their close keys never sit under it.
  this.panel.draw(c,v.width,(this.panel.ranking||this.panel.friend)?v.titleY:v.hudY,v.bottom,now,g.state!=='paused',this.lowDevice||v.width<360,this.rankingArt,this.dpr);
  // The guide also shows after a lost campaign level (no full-screen result page there).
  if(this.tutorial.active&&!this.panel.open&&!this.titleOpen)this.drawTutorial(c,now);
  if(this.guide)this.drawGuide(c,now);
 }
 private down(e:TouchEvent){
  if(this.touch)return;const t=e.changedTouches[0],point=t&&touchPoint(t);if(!point)return;this.game.audio.unlock();const {x,y}=point;
  // 2.47: the privacy popup takes every touch (no paddle drag or panel tap under it).
  if(this.privacy.visible){this.touch={id:t.identifier,x,y,mode:undefined,moved:false,lastY:y,drag:false};return;}
  // 2.32: a tip takes the whole tap; the skip link ends the guide.
  if(this.tutorial.tip&&!this.panel.open){this.touch={id:t.identifier,x,y,mode:undefined,moved:false,lastY:y,drag:false};this.tipTouch=true;return;}
  if(this.tutorial.step&&this.tutorialSkip&&inside(this.tutorialSkip,x,y)&&!this.panel.open){this.tutorial.skip();this.toast('已跳过新手引导，可在设置中重看');return;}
  this.touch={id:t.identifier,x,y,mode:!this.panel.ranking&&!this.panel.friend&&!this.titleOpen?this.view.modeTabs.find(tab=>inside(tab,x,y))?.mode:undefined,moved:false,lastY:y,drag:!this.guide&&!this.panel.open&&(inside(this.view.arena,x,y)||inside(this.view.pad,x,y))&&!this.actions.some(a=>inside(a.rect,x,y))};
  // Relative steering: touching never moves the paddle; sliding moves it by the same distance.
  if(this.touch.drag){this.steer.start(this.worldX(x));if(!this.busy&&!this.boardLoading&&!this.tutorial.holdsLaunch)startFromPlayfield(this.game,()=>void this.activate());}
 }
 private move(e:TouchEvent){if(this.privacy.visible)return;
  const active=this.touch;if(!active)return;const t=e.touches.find(t=>t.identifier===active.id),point=t&&touchPoint(t);if(!point)return;
  if(Math.hypot(point.x-active.x,point.y-active.y)>(this.panel.title==='选择游戏模式'?18:8))active.moved=true;
  if(this.panel.open)this.panel.scroll(point.y-active.lastY,active.x,active.y);else if(active.drag)this.steer.move(this.worldX(point.x));active.lastY=point.y;
 }
 private up(e:TouchEvent){
  const active=this.touch;if(!active)return;const t=e.changedTouches.find(t=>t.identifier===active.id);if(!t)return;this.touch=undefined;this.steer.end();
  if(this.tipTouch){this.tipTouch=false;this.closeTip();return;}
  const point=touchPoint(t);if(!point||active.moved||active.drag)return;
  if(this.privacy.visible){const hit=this.privacyHits.find(h=>inside(h.rect,active.x,active.y)&&inside(h.rect,point.x,point.y));hit?.run();return;}
  if(this.guide){this.guide=false;return;}
  if(active.mode){const tab=this.view.modeTabs.find(tab=>tab.mode===active.mode);if(tab&&inside(tab,point.x,point.y))void this.requestMode(active.mode);return;}
  // The pause key stays live over the menu: tapping it again closes the menu and resumes, like the web key.
  if(this.menuOpen&&inside(this.pauseKey,active.x,active.y)&&inside(this.pauseKey,point.x,point.y)){this.panel.close();if(this.game.state==='paused')this.game.start();this.previous=0;return;}
  if(this.panel.open){this.panel.tap(active.x,active.y,point.x,point.y);return;}
  this.actions.find(a=>inside(a.rect,active.x,active.y)&&inside(a.rect,point.x,point.y))?.run();
 }
 /**
  * Restart and home confirm inside the candy panel, not with wx.showModal: the native dialog refuses button texts
  * over 4 characters (so "回到主界面" silently failed) and can be dismissed by the host. 继续本局 returns to the menu.
  */
 private confirmSheet(title:string,line:string,confirm:string,icon:IconName,run:()=>void){
  this.panel.show(title,[line],[{label:confirm,icon,primary:true,run},{label:'继续本局',icon:'play',run:()=>this.menu(false)}]);
 }
 private get pauseKey():Rect{const v=this.view;return {x:v.width-146,y:v.titleY,width:40,height:36};}
 private get menuOpen(){return this.panel.open&&(this.panel.title==='游戏暂停'||this.panel.title==='菜单');}
 private inRun(){const g=this.game;return g.journal.events.length>0&&g.state!=='gameOver'&&g.state!=='victory'&&!(g.practice&&g.state==='levelComplete');}
 private confirmRestart(){const g=this.game;if(this.busy)return;
  const restart=()=>{this.panel.close();if(g.practice){g.startPractice(g.levels.current.number);this.renderer.resize();}else g.reset();this.previous=0;};
  if(!this.inRun()){restart();return;}
  g.pause();const generation=g.journal.generation;
  this.confirmSheet('重新开始','确定放弃本局，重新开始吗？当前分数不会保留。','重新开始','restart',()=>{if(g.journal.generation===generation)restart();else this.panel.close();});
 }
 readonly ads:WechatAds;private vibrationOn=true;private guide=false;private lastInterstitial=0;
 /** Lives ran out and a rewarded video can bring the run back (up to MAX_REVIVES per run, still ranked). */
 private revivePanel(){const g=this.game,endless=g.mode==='endless',cards=this.inventory.count('revive'),ads=this.ads.rewardedAvailable;
  const actions:Action[]=[];if(ads)actions.push({label:'▶ 看视频复活',run:()=>void this.watchReward('revive')});
  actions.push({label:'放弃，查看结算',run:()=>{this.panel.close();g.endRun();}});
  if(cards>0)actions.push({label:`使用复活卡（剩 ${cards}）`,run:()=>this.useItem('revive')});
  this.panel.showRevive(REVIVE_TITLE,[`本局得分 ${g.score.total}`,`${ads?'看完一段视频':'使用复活卡'}即可复活：+1 条命继续本局${endless?'，并一次清掉最底部 20 行砖':'，下一球随机送一种特效（×3球 / 闪电 / 火球 / 穿透）'}`,`本局还可复活 ${g.revivesLeft} 次（共 ${MAX_REVIVES} 次）· 复活后成绩照常上榜`],actions,{score:g.score.total,left:g.revivesLeft,max:MAX_REVIVES,endless,cards,ads});}
 /** Every rewarded video goes through here: the reward is only granted when the video was watched to the end. */
 private async watchReward(kind:'revive'|'boost'|'skip'|'shards'|'shards-here'|'shards-shop'|'double'|'supply'|'rescue'|'sign2'|'chest2'|`task2:${string}`|`item:${ItemKind}`|`trial:${'trail'|'paddle'}:${string}`){
  // One video at a time (busy + RewardGate), one reward per fully watched video, nothing ever deducted.
  if(this.busy||this.rewardGate.busy)return;this.busy=true;const g=this.game,generation=g.journal.generation;
  // The rescue is bought mid-run: hold the game still while the video plays, resume afterwards either way.
  const hold=kind==='rescue'&&g.state==='running';if(hold)g.pause();
  const source=kind.startsWith('trial:')?'trial':kind.startsWith('task2:')?'task2':kind.startsWith('item:')?'item':kind;this.analytics.track('ad_click',{source});
  try{let watched=false;const result=await this.rewardGate.run(()=>this.ads.showRewarded(),()=>{watched=true;});this.previous=0;
   if(result==='busy')return;
   if(!watched){this.toast(result==='closed'?'完整看完视频才能领取奖励':'暂时没有可播放的视频，请稍后再试');return;}
   this.analytics.track('ad_complete',{source});
   const granted=(reward:string,amount=1)=>this.analytics.track('reward_grant',{source,reward,amount});
   if(kind==='shards'||kind==='shards-here'||kind==='shards-shop'){const got=this.shards.earnVideo(dayKey());if(got){this.shardGain(got,'看视频奖励');granted('shards',got);}else this.toast('今日视频碎片已领完');if(kind==='shards-here')this.refreshEndCard();else this.refreshCollection();return;}
   // 福利中心: double a sign-in / task / chest claim, or one bag item.
   if(kind==='sign2'){const r=this.daily.claimSign(2);if(r){granted('signin',2);this.analytics.track('signin_claim',{day:this.daily.signState().count,times:2});}this.refreshWelfare();return;}
   if(kind==='chest2'){if(this.daily.claimChest(2)){granted('chest',2);this.analytics.track('task_claim',{task:'chest',times:2});}this.refreshWelfare();return;}
   if(kind.startsWith('task2:')){const task=kind.slice(6) as TaskId;if(this.daily.claimTask(task,2)){granted('task',2);this.analytics.track('task_claim',{task,times:2});}this.refreshWelfare();return;}
   if(kind.startsWith('item:')){const item=kind.slice(5) as ItemKind;const got=this.inventory.earnVideo(item);if(got){granted('item',got);this.analytics.track('item_video',{item});this.toast(`${ITEMS[item].name} +1（库存 ${this.inventory.count(item)}）`);}else this.toast('今天这件道具的视频已领完，或背包已满');this.refreshWelfare();return;}
   if(kind==='double'){const n=this.doubleOffer;if(n){this.runShards.doubled=true;this.shards.earnBonus(n);this.shardGain(n,'本局碎片翻倍');granted('shards',n);}this.refreshEndCard();return;}
   if(kind.startsWith('trial:')){const [,k,id]=kind.split(':') as [string,SkinKind,string];if(this.wardrobe.startTrial(k,id)){granted('trial');this.toast('可免费试用 2 小时（明天可再试用 1 次）');}else this.toast('今天的试用已用完，明天再来或攒碎片兑换吧');this.refreshCollection();return;}
   if(g.journal.generation!==generation)return;
   if(kind==='revive'){if(g.revive()){granted('revive');this.panel.close();this.toast('复活成功，继续加油！');}}
   else if(kind==='skip'){if(g.skipLevel()){granted('skip');this.panel.close();this.toast(`已跳过，进入第${g.levels.current.number}关`);}}
   else if(kind==='supply'){if(g.armSupply()){granted('supply');this.toast('开局补给已就绪：+3 球 · 30 秒护盾');}}
   else if(kind==='rescue'){if(g.rescue()){granted('rescue');this.toast('已清掉底部 5 行！');}}
   else if(g.armBoost()){granted('boost');this.toast('下一球出发时多 3 个分身');}
  }finally{this.busy=false;if(hold&&g.journal.generation===generation&&g.state==='paused')g.start();}
 }
 /** Start supply can be offered: an ad is ready and the run will either stay offline or the server verifies it. */
 private get supplyOffered(){return this.ads.rewardedAvailable&&this.supplyVerifiable;}
 /** The run can carry a start supply: offline, server not yet known (checked at the online choice), or a server that verifies it. */
 private get supplyVerifiable(){return this.offlinePreference||!this.sync.featuresKnown||this.sync.supplySupported;}
 /** Shards this run (or this campaign clear) earned from play, for the result page's "×2" video. */
 private runShards={key:'',amount:0,doubled:false};
 private get runKey(){const g=this.game;return g.mode==='endless'?`e${g.journal.generation}`:`c${g.journal.generation}:${g.levels.current.number}`;}
 private addRunShards(n:number){if(n<=0)return;if(this.runShards.key!==this.runKey)this.runShards={key:this.runKey,amount:0,doubled:false};this.runShards.amount+=n;}
 /** Shards the "×2" video would add right now (0 when nothing was earned or it was already doubled). */
 private get doubleOffer(){return this.runShards.key===this.runKey&&!this.runShards.doubled?this.runShards.amount:0;}
 /** The end-of-run video: double this run's shards, otherwise a daily shard video. */
 private rewardAction():Action|undefined{
  if(!this.ads.rewardedAvailable)return undefined;const n=this.doubleOffer;
  if(n)return {label:`▶ 看视频 本局碎片×2（再得 ${n} 片）`,primary:true,run:()=>void this.watchReward('double')};
  const left=this.shards.videosLeft(dayKey());
  return left>0?{label:`▶ 看视频领 ${SHARD_RULES.video} 碎片（今日剩 ${left} 次）`,primary:true,run:()=>void this.watchReward('shards-here')}:undefined;
 }
 /** Redraw whichever end card is up after a reward changed what it offers. */
 private refreshEndCard(){const g=this.game;if(this.panel.resultView)this.resultPage();else if(g.practice&&(g.state==='levelComplete'||g.state==='gameOver'))this.practicePanel();}
 /** Music, effects, vibration and the comet tail; each switch is remembered. */
 /**
  * Settings (⚙, top-left): music / effects / vibration switches, then account and policy items. Nothing here repeats
  * the pause menu. Opening it pauses a running game; 完成 resumes it.
  */
 private overlayResume=false;
 private settings(){const a=this.game.audio,g=this.game;
  if(g.state==='running'){g.pause();this.overlayResume=true;}
  const flip=(key:string,on:boolean,apply:(on:boolean)=>void)=>()=>{apply(on);this.platform.write(key,on);this.settings();};
  const done=()=>{this.panel.close();if(this.overlayResume&&g.state==='paused')g.start();this.overlayResume=false;this.previous=0;};
  const inRun=this.inRun();
  const actions:Action[]=[
   {label:'音乐',icon:'music',toggle:a.musicOn,run:flip(SETTING.music,!a.musicOn,on=>{a.unlock();a.setMusic(on);})},
   {label:'音效',icon:a.sfxOn?'soundOn':'soundOff',toggle:a.sfxOn,run:flip(SETTING.sfx,!a.sfxOn,on=>a.setSfx(on))},
   {label:'震动',icon:'vibrate',toggle:this.vibrationOn,run:flip(SETTING.vibrate,!this.vibrationOn,on=>{this.vibrationOn=on;})},
   {label:'分享小游戏',run:()=>this.wx.shareAppMessage(this.shareData()),half:true},{label:'隐私与账号',run:()=>this.privacyPage(),half:true},
  ];
  // 2.42: always online (the 联网与云存档 switch is gone); WeChat's own privacy popup still asks first, and a refusal only means single player.
  const netOn=this.netConsent!=='off';
  if(netOn&&!this.api.authenticated)actions.splice(3,0,{label:this.loginError?'重新登录':'立即登录',icon:'restart',run:()=>{this.toast('正在登录…');this.loginWithPrivacy().then(()=>{this.toast('已联网，进度会自动云端备份');if(this.panel.title==='设置')this.settings();},e=>{this.loginError=(e as Error).message||'未知原因';this.wx.showModal({title:'登录没有成功',content:this.loginError,showCancel:false});if(this.panel.title==='设置')this.settings();});}});
  actions.push({label:'重看新手引导',run:()=>{this.tutorial.reset();this.toast('下一局开始时重新显示新手引导');done();}});
  actions.push({label:'完成',primary:true,run:done});
  const net=netOn?(this.api.authenticated?'联网：已登录':this.netConsent===undefined&&!this.loginError?'联网：已开启（开局时自动登录）':`联网：未登录${this.loginError?`（${this.loginError}）`:''}`):'联网：已关闭（单机模式）';
  this.panel.show('设置',[this.me?.best?`我的历史最高：${this.me.best.score}，排名 ${this.me.best.rank}`:net],actions);
 }
 /** One level down from settings: policies and the account appeal, so the settings card fits small phones. */
 private privacyPage(){this.panel.show('隐私与账号',['成绩与昵称仅用于排行榜；可随时申请更正、注销或删除。'],[
  {label:'隐私保护说明',run:()=>this.wx.showModal({title:'隐私保护说明',content:privacy,showCancel:false}),half:true},{label:'用户协议',run:()=>this.wx.showModal({title:'用户协议',content:agreement,showCancel:false}),half:true},
  {label:'账号及隐私申诉',run:()=>void this.appeal()},{label:'返回设置',run:()=>this.settings()}]);}
 /** 2.23 福利中心: sign-in, daily tasks and the item bag. */
 private welfareTab:WelfareTab='sign';
 private welfareView():WelfareView{const d=this.daily,sign=d.signState(),tasks=d.tasks(),chest=d.chestState();
  return {tab:this.welfareTab,ads:this.ads.rewardedAvailable,shards:this.shards.balance,sign:{...sign,rewards:WELFARE.signIn},
   tasks:tasks.map(t=>({id:t.id,text:t.text,value:t.value,goal:t.goal,done:t.done,claimed:t.claimed,reward:t.reward})),chest:{...chest,reward:WELFARE.chest},
   items:ITEM_KINDS.map(kind=>({kind,name:ITEMS[kind].name,desc:ITEMS[kind].desc,count:this.inventory.count(kind),cap:WELFARE.itemCap,videosLeft:this.inventory.videosLeft(kind),price:WELFARE.shardPrice[kind]})),
   dots:{sign:!sign.signed,tasks:tasks.some(t=>t.done&&!t.claimed)||chest.ready}};}
 private welfareCenter(tab?:WelfareTab){if(this.game.state==='running'){this.game.pause();this.overlayResume=true;}if(tab)this.welfareTab=tab;this.panel.showWelfare(this.welfareView(),id=>this.onWelfare(id));}
 private refreshWelfare(){if(this.panel.welfare)this.panel.showWelfare(this.welfareView(),id=>this.onWelfare(id));}
 private onWelfare(id:string){
  if(id==='close'){this.panel.close();if(this.overlayResume&&this.game.state==='paused')this.game.start();this.overlayResume=false;this.previous=0;return;}
  if(id.startsWith('tab:')){this.welfareTab=id.slice(4) as WelfareTab;this.refreshWelfare();return;}
  if(id==='sign:1'){const r=this.daily.claimSign(1);if(r)this.analytics.track('signin_claim',{day:this.daily.signState().count,times:1});this.refreshWelfare();return;}
  if(id==='sign:2'){void this.watchReward('sign2');return;}
  if(id.startsWith('task:')){const [,task,times]=id.split(':') as [string,TaskId,string];if(times==='2'){void this.watchReward(`task2:${task}`);return;}if(this.daily.claimTask(task,1))this.analytics.track('task_claim',{task,times:1});this.refreshWelfare();return;}
  if(id==='chest:1'){if(this.daily.claimChest(1))this.analytics.track('task_claim',{task:'chest',times:1});this.refreshWelfare();return;}
  if(id==='chest:2'){void this.watchReward('chest2');return;}
  if(id.startsWith('item:')){void this.watchReward(id as `item:${ItemKind}`);return;}
  if(id.startsWith('buy:')){const kind=id.slice(4) as ItemKind,price=WELFARE.shardPrice[kind];
   if(this.inventory.count(kind)>=WELFARE.itemCap)this.toast('背包已满');
   else if(!this.shards.spend(price))this.toast(`碎片不足，需要 ${price} 片`);
   else{this.inventory.add(kind,1);this.analytics.track('item_buy',{item:kind,price});this.toast(`${ITEMS[kind].name} +1（库存 ${this.inventory.count(kind)}）`);}
   this.refreshWelfare();return;}
 }
 /** Pay a sign-in / task / chest reward: shards go to the wallet (with the gem banner), items into the bag. */
 private payReward(r:Reward){if(r.shards){this.shards.earnBonus(r.shards);this.shardGain(r.shards,'福利奖励');}
  const items=ITEM_KINDS.filter(k=>r[k]);let lost=0;for(const k of items)lost+=(r[k]??0)-this.inventory.add(k,r[k]??0);
  if(items.length)this.toast(`获得 ${rewardText({supply:r.supply,rescue:r.rescue,revive:r.revive,paddleTrial:r.paddleTrial,trailTrial:r.trailTrial})}${lost?`（背包已满，${lost} 个未放入）`:''}`);}
 /** Use one stocked item: only when the effect applies right now; the item is spent only if it took effect. */
 private useItem(kind:ItemKind){const g=this.game;if(this.inventory.count(kind)<=0)return;
  const ok=kind==='supply'?g.armSupply():kind==='rescue'?g.rescue():g.revive();
  if(!ok)return;this.inventory.use(kind);this.analytics.track('item_use',{item:kind});
  if(kind==='revive'){this.panel.close();this.toast('复活成功，继续加油！');}else this.toast(kind==='supply'?'开局补给已就绪：+3 球 · 30 秒护盾':'已清掉底部 5 行！');}
 /** Daily task progress from play: bricks broken (batched) and the endless stage reached. */
 private taskMark={generation:-1,bricks:0,stage:0,pending:0,flushAt:0};
 private trackTasks(){const g=this.game,m=this.taskMark,now=Date.now();
  if(m.generation!==g.journal.generation){if(m.pending)this.daily.record('bricks',m.pending);this.taskMark={generation:g.journal.generation,bricks:g.journal.bricksDestroyed,stage:0,pending:0,flushAt:now+3000};return;}
  const bricks=g.journal.bricksDestroyed;m.pending+=Math.max(0,bricks-m.bricks);m.bricks=bricks;
  if(m.pending&&(now>=m.flushAt||m.pending>=200)){this.daily.record('bricks',m.pending);m.pending=0;m.flushAt=now+3000;}
  if(g.mode==='endless'&&g.reachedLevel>m.stage){m.stage=g.reachedLevel;this.daily.record('stage',m.stage);}}
 /** 2.22 皮肤收藏馆: opened from the mode picker, the top-bar ★ key and every older skins entry point. */
 private skins(){this.collection();}
 private collectionTab:SkinKind='paddle';private collectionDetail?:string;
 private collectionView():CollectionView{const tab=this.collectionTab;
  return {tab,cards:skinsOf(tab).map(s=>this.wardrobe.status(s)),shards:this.shards.balance,stars:this.progress.total,collected:this.wardrobe.collected,total:SKIN_CATALOG.length,
   ads:this.ads.rewardedAvailable,videoReward:SHARD_RULES.video,videosLeft:this.shards.videosLeft(dayKey()),trialsLeft:this.wardrobe.trialsLeft(),trialCards:{paddle:this.inventory.count('paddleTrial'),trail:this.inventory.count('trailTrial')},
   equippedTrail:this.wardrobe.selectedTrail(),equippedPaddle:this.wardrobe.selectedPaddle(),detail:this.collectionDetail};}
 private collection(){if(this.game.state==='running'){this.game.pause();this.overlayResume=true;}const opening=!this.panel.collection;if(opening)this.collectionDetail=undefined;
  this.panel.showCollection(this.collectionView(),id=>this.onCollection(id));if(opening)this.analytics.track('shop_open',{tab:this.collectionTab});}
 private refreshCollection(){if(this.panel.collection)this.panel.showCollection(this.collectionView(),id=>this.onCollection(id));}
 private onCollection(id:string){
  if(id==='close'){this.collectionDetail=undefined;this.panel.close();if(this.overlayResume&&this.game.state==='paused')this.game.start();this.overlayResume=false;this.previous=0;return;}
  if(id.startsWith('tab:')){this.collectionTab=id.slice(4) as SkinKind;this.collectionDetail=undefined;this.refreshCollection();return;}
  if(id==='video'||id==='detail:video'){void this.watchReward('shards-shop');return;}
  if(id.startsWith('card:')){const [,kind,skin]=id.split(':') as [string,SkinKind,string];
   if(skin==='default'||skin==='none'){this.wardrobe.equip(kind,skin);this.refreshCollection();return;}
   const entry=findSkin(kind,skin);if(!entry)return;this.collectionDetail=skinKey(kind,skin);this.analytics.track('skin_preview',{skin:this.collectionDetail,rarity:entry.rarity});this.refreshCollection();return;}
  const [kind,skin]=(this.collectionDetail??'').split(':') as [SkinKind,string],entry=findSkin(kind,skin);
  if(id==='detail:back'||!entry){this.collectionDetail=undefined;this.refreshCollection();return;}
  const status=this.wardrobe.status(entry);
  if(id==='detail:equip'){if(this.wardrobe.equip(kind,skin))this.toast(`已装备${entry.name}`);}
  else if(id==='detail:unequip')this.wardrobe.equip(kind,kind==='trail'?'none':'default');
  else if(id==='detail:redeem'){const r=this.wardrobe.redeem(kind,skin);if(r==='ok'){this.analytics.track('redeem_success',{skin:skinKey(kind,skin),rarity:entry.rarity,price:status.price});this.toast(`${entry.name}已永久拥有并装备`);}else this.toast(r==='short'?'碎片不足':r==='locked'?'星星不够，暂未开放':'已经拥有');}
  else if(id==='detail:trial'){void this.watchReward(`trial:${kind}:${skin}`);return;}
  else if(id==='detail:card'){const card=kind==='paddle'?'paddleTrial':'trailTrial';
   if(this.inventory.count(card)<=0)this.toast(`没有${ITEMS[card].name}：福利中心看视频或签到可以领`);
   else if(this.wardrobe.startCardTrial(kind,skin)){this.inventory.use(card);this.analytics.track('reward_grant',{source:'trial_card',reward:'trial',amount:1});this.toast(`已用${ITEMS[card].name}：${entry.name}免费试用 2 小时`);}
   else this.toast('这款已拥有或正在试用中');}
  else if(id==='detail:locked')this.toast(`再拿 ${status.starsNeeded} 星，或无尽打到第 ${entry.stars} 阶段，就能兑换${entry.name}`);
  else if(id==='detail:short')this.toast(`还差 ${status.missing} 片：三星通关、无尽阶段、每日首局都能得碎片`);
  this.refreshCollection();
 }
 /** One video trial per local day, across all skins. */
 get trialsLeft(){return this.wardrobe.trialsLeft();}
 /** Shards from play: the first run of each day, and every 10 stages of an endless run (paid once per run). */
 private endlessPaid={generation:-1,milestones:0};
 private earnPlayShards(){const g=this.game;if(g.state!=='running')return;this.trackTasks();
  const daily=this.shards.earnDaily(dayKey());if(daily){this.addRunShards(daily);this.shardGain(daily,'今日第一局');}
  if(g.mode!=='endless')return;if(this.endlessPaid.generation!==g.journal.generation)this.endlessPaid={generation:g.journal.generation,milestones:0};
  const reached=ShardWallet.endlessMilestones(g.reachedLevel);if(reached>this.endlessPaid.milestones){const got=this.shards.earnEndless(reached-this.endlessPaid.milestones);this.endlessPaid.milestones=reached;this.addRunShards(got);if(got)this.shardGain(got,`无尽第 ${g.reachedLevel} 阶段`);}
 }
 /** A trial ran out while in use: back to the default look. Checked every few seconds from the frame loop. */
 private trialCheckAt=0;
 private checkTrialExpiry(now:number){if(now<this.trialCheckAt)return;this.trialCheckAt=now+5000;for(const kind of this.wardrobe.expire({trail:this.renderer.trail,paddle:this.renderer.paddleSkin}))this.toast(kind==='trail'?'拖尾试用已到期':'挡板试用已到期');}
 private selectedPaddle(){return this.wardrobe.selectedPaddle();}
 private selectedTrail(){return this.wardrobe.selectedTrail();}
 /** Interstitials only at a natural pause (opening the menu), never in the first 3 runs and at most every 3 minutes. */
 /**
  * Forced update: when WeChat has downloaded a newer version, ask the player to restart (no cancel button).
  * The prompt waits until no run is in progress and no video is playing, so a live run is never cut off.
  */
 private updateReady=false;private updatePrompted=false;
 private watchUpdates(){try{const m=this.wx.getUpdateManager?.();if(!m)return;m.onUpdateReady(()=>{this.updateReady=true;this.promptUpdate();});m.onUpdateFailed?.(()=>{/* Retried by WeChat on the next cold start. */});}catch{/* Old base libraries have no update manager. */}}
 private promptUpdate(){if(!this.updateReady||this.updatePrompted||this.busy||this.game.state==='running'||this.game.awaitingRevive)return;this.updatePrompted=true;
  if(this.game.state==='paused')this.overlayResume=false;
  this.wx.showModal({title:'发现新版本',content:'新版本已经准备好，重启后即可使用。你的进度、碎片和皮肤都会保留。',showCancel:false,confirmText:'立即重启',success:()=>{try{this.wx.getUpdateManager?.()?.applyUpdate();}catch{/* Applied on the next cold start. */}}});}
 private maybeInterstitial(){const runs=Number(this.platform.read(SETTING.runs))||0,now=Date.now();if(runs<3||now-this.lastInterstitial<180000)return;this.lastInterstitial=now;this.ads.showInterstitial();}
 /** One-time card after the second finished run: how to find the game again from 我的小程序. */
 /** 2.32 新手引导 ------------------------------------------------------------------------------------------------- */
 private tipTouch=false;private tipPaused=false;private tutorialSkip?:Rect;private lastTargetX=0;
 /** World point → screen point (the play view is drawn into v.arena at v.scale). */
 private screen(wx:number,wy:number){const v=this.view;return {x:v.arena.x+(wx-VIEW.x)*v.scale,y:v.arena.y+(wy-VIEW.y)*v.scale};}
 /** Advance the guide from the game state; open a situational tip the first time it matters. */
 private tutorialTick(){const g=this.game,t=this.tutorial,v=this.view;if(this.panel.open||this.titleOpen||this.busy){this.lastTargetX=g.physics.targetX;return;}
  if(g.state==='ready'&&g.readyReason==='initial'&&!g.practice||g.state==='ready'&&g.practice&&g.journal.events.length===0)t.beginRun();
  if(t.step==='move')t.onSlide(g.physics.targetX-this.lastTargetX);this.lastTargetX=g.physics.targetX;
  if(t.step&&g.state==='running')t.onLaunch();
  if(t.tip||!t.wants('power')&&!t.wants('lost')&&!t.wants('sink'))return;
  const open=(kind:TipKind,spot:Spot,pause:boolean)=>{if(!t.show(kind,spot))return;if(pause&&g.state==='running'){g.pause();this.tipPaused=true;}};
  if(g.state==='running'&&t.wants('power')){const item=g.physics.powers.items.find(p=>p.alive&&p.y>VIEW.y+40);if(item){const p=this.screen(item.x,item.y),r=Math.max(26,C.power.radius*v.scale*2.2);open('power',{x:p.x-r,y:p.y-r,width:r*2,height:r*2,round:r},true);return;}}
  if(g.state==='ready'&&g.readyReason==='lifeLost'&&t.wants('lost')){const w=g.physics.wall,a=this.screen(w.leftX-26,w.endpointY-24),b=this.screen(w.rightX+26,C.paddle.y+30);open('lost',{x:a.x,y:a.y,width:b.x-a.x,height:b.y-a.y,round:16},false);return;}
  const field=g.physics.endless;if(field&&g.state==='running'&&field.descents>=1&&t.wants('sink')){const y=field.top+(field.floorRow+1)*field.step-1,a=this.screen(C.arena.x-C.arena.radius*.62,y-20),b=this.screen(C.arena.x+C.arena.radius*.62,y+20);open('sink',{x:a.x,y:a.y,width:b.x-a.x,height:b.y-a.y,round:14},true);}}
 private closeTip(){if(!this.tutorial.dismiss())return;if(this.tipPaused&&this.game.state==='paused')this.game.start();this.tipPaused=false;this.previous=0;}
 private drawTutorial(c:CanvasRenderingContext2D,now:number){const v=this.view,t=this.tutorial,g=this.game;c.save();this.tutorialSkip=undefined;
  if(t.tip){const s=t.tip.spot;spotlight(c,v.width,v.height,s,now);const above=s.y>v.height*.5;card(c,v.width,t.tip.title,t.tip.lines,above?s.y:s.y+s.height,above,'点击任意位置继续');c.restore();return;}
  if(t.step==='move'){const py=this.screen(0,C.paddle.y).y,s={x:v.arena.x+6,y:py-26,width:v.arena.width-12,height:Math.min(v.height-8,v.pad.y+v.pad.height)-(py-26),round:18};spotlight(c,v.width,v.height,s,now);
   const sway=Math.sin(now/520),fx=v.width/2+sway*Math.min(110,s.width*.32),fy=s.y+s.height*.62;finger(c,fx,fy,now,false);
   c.fillStyle='rgba(255,226,122,.85)';c.font=`900 18px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';c.fillText('‹',fx-34,fy);c.fillText('›',fx+34,fy);
   const prog=Math.min(1,t.moved/MOVE_GOAL);card(c,v.width,'第 1 步：移动挡板',['按住屏幕下方，左右滑动','挡板会跟着你的手指移动'],s.y,true,`滑动进度 ${Math.round(prog*100)}%`);}
  else if(t.step==='launch'&&g.state==='ready'){const r=Math.min(v.arena.width,v.arena.height)*.32,cx=v.width/2,cy=this.screen(C.arena.x,C.arena.y).y,s={x:cx-r,y:cy-r,width:r*2,height:r*2,round:r};spotlight(c,v.width,v.height,s,now);finger(c,cx,cy,now,true);
   card(c,v.width,'第 2 步：发射小球',['点一下场地，小球就会发射','接住弹回的小球，打碎所有砖块'],s.y+s.height,false);}
  // Skip link just under the score panel (clear of the top-bar keys), while the hands-on steps run.
  if(t.step){const r={x:v.width-96,y:v.hudY+v.hudHeight+8,width:84,height:30};c.fillStyle='rgba(255,255,255,.14)';c.beginPath();c.roundRect(r.x,r.y,r.width,r.height,15);c.fill();c.font=`700 12px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#EAF6FF';c.fillText('跳过引导',r.x+r.width/2,r.y+r.height/2);this.tutorialSkip=r;}
  c.restore();}
 /** 2.47 custom privacy popup (see PrivacyPrompt). The player reads the guide, then agrees or refuses; refusing keeps offline play. */
 private privacy!:PrivacyPrompt;private privacyHits:{rect:{x:number;y:number;width:number;height:number};run:()=>void}[]=[];
 /** While our own popup answers WeChat the player may read the guide for a while, so the consent wait is longer. */
 private get consentTimeout(){return this.privacy?.enabled?CUSTOM_CONSENT_TIMEOUT_MS:CONSENT_TIMEOUT_MS;}
 private drawPrivacy(c:CanvasRenderingContext2D){const v=this.view,p=this.privacy;c.save();c.setTransform(this.dpr,0,0,this.dpr,0,0);
  c.fillStyle='rgba(3,5,12,.78)';c.fillRect(0,0,v.width,v.height);
  const w=Math.min(330,v.width-32),h=268,x=(v.width-w)/2,y=Math.max(v.top+40,(v.height-h)/2);
  c.fillStyle='#3A2A8A';c.beginPath();c.roundRect(x,y+5,w,h,22);c.fill();const bg=c.createLinearGradient(0,y,0,y+h);bg?.addColorStop(0,'#1B2052');bg?.addColorStop(1,'#10143A');c.fillStyle=bg||'#141A44';c.beginPath();c.roundRect(x,y,w,h,22);c.fill();c.strokeStyle='rgba(169,193,222,.45)';c.lineWidth=1.2;c.stroke();
  c.font=`900 19px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#FFFFFF';c.fillText('用户隐私保护提示',v.width/2,y+32,w-32);
  ['感谢使用球球出击！','排行榜、好友榜和云存档需要使用你的','微信登录信息、头像昵称和朋友关系。','请阅读并同意'].forEach((line,i)=>canvasText(c,line,v.width/2,y+66+i*21,w-32,13,'#D6E2F5','center'));
  const link={x:x+24,y:y+142,width:w-48,height:30};c.font=`800 14px ${OCEAN.fonts.body}`;c.fillStyle='#4FD5FF';c.fillText(p.contract,v.width/2,link.y+link.height/2,w-48);
  canvasText(c,'拒绝也可以单机游玩，之后可随时在设置中开启',v.width/2,y+188,w-28,11,'#8E9BC0','center');
  const bw=(w-24*2-12)/2,by=y+h-60,no={x:x+24,y:by,width:bw,height:42},yes={x:x+24+bw+12,y:by,width:bw,height:42};
  c.fillStyle='#263C85';c.beginPath();c.roundRect(no.x,no.y,no.width,no.height,14);c.fill();c.font=`800 15px ${OCEAN.fonts.body}`;c.fillStyle='#E7F0FF';c.fillText('拒绝',no.x+no.width/2,no.y+21);
  c.fillStyle='#FFC93A';c.beginPath();c.roundRect(yes.x,yes.y,yes.width,yes.height,14);c.fill();c.fillStyle='#5A2C00';c.fillText('同意',yes.x+yes.width/2,yes.y+21);
  c.restore();
  this.privacyHits=[{rect:link,run:()=>p.openContract()},{rect:no,run:()=>{p.disagree();this.privacyResume();}},{rect:yes,run:()=>{p.agree();this.privacyResume();}}];p.shown();}
 /** The popup can open as a run starts (auto login): play waits under it and continues after the answer. */
 private privacyPaused=false;
 private privacyResume(){if(this.privacyPaused&&this.game.state==='paused'&&!this.panel.open)this.game.start();this.privacyPaused=false;this.previous=0;}
 private drawGuide(c:CanvasRenderingContext2D,now:number){
  const v=this.view,menu=this.wx.getMenuButtonBoundingClientRect?.(),tx=(menu?.left??v.width-95)+22,ty=(menu?.bottom??v.top+32)+6;
  c.save();c.fillStyle='rgba(3,5,12,.72)';c.fillRect(0,0,v.width,v.height);
  const w=Math.min(320,v.width-40),h=176,x=(v.width-w)/2,y=Math.max(ty+70,v.height*.32);
  c.fillStyle='#C9770A';c.beginPath();c.roundRect(x,y+5,w,h,22);c.fill();const bg=c.createLinearGradient(0,y,0,y+h);bg?.addColorStop(0,'#1B2052');bg?.addColorStop(1,'#10143A');c.fillStyle=bg||'#141A44';c.beginPath();c.roundRect(x,y,w,h,22);c.fill();c.strokeStyle='rgba(255,226,122,.55)';c.lineWidth=1.5;c.stroke();
  canvasText(c,'下次怎么找回来',v.width/2,y+26,w-32,12,'#A9C1DE','center');
  c.font=`900 22px ${OCEAN.fonts.body}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle='#FFE27A';c.fillText('添加到我的小程序',v.width/2,y+58,w-32);
  canvasText(c,'点右上角的 ···，选「添加到我的小程序」',v.width/2,y+92,w-28,13,'#EAF6FF','center');
  canvasText(c,'下次在微信首页下拉，就能直接回来接着玩',v.width/2,y+114,w-28,12,'#A9C1DE','center');
  const bw=110,bx=v.width/2-bw/2,by=y+134;c.fillStyle='#C9770A';c.beginPath();c.roundRect(bx,by+3,bw,30,15);c.fill();c.fillStyle='#FFD24D';c.beginPath();c.roundRect(bx,by,bw,30,15);c.fill();canvasText(c,'知道了',v.width/2,by+15,bw-10,13,'#5A2C00','center');
  // Bouncing arrow up to the capsule's ··· button, with a ring around it.
  const bob=Math.sin(now/220)*5,ax=tx,ay=ty+18+bob;c.strokeStyle='#FFD24D';c.fillStyle='#FFD24D';c.lineWidth=4;c.lineCap='round';
  c.beginPath();c.moveTo(ax,y-8);c.lineTo(ax,ay+10);c.stroke();c.beginPath();c.moveTo(ax-10,ay+12);c.lineTo(ax,ay);c.lineTo(ax+10,ay+12);c.closePath();c.fill();
  c.lineWidth=2.5;c.beginPath();c.ellipse(tx,ty-16,26,15,0,0,Math.PI*2);c.stroke();c.restore();
 }
 private hapticTracker=new HapticTracker();
 /** Short vibration on decisive moments only (shared policy with Web); silent when muted. */
 private haptics(){const type=this.hapticTracker.next(this.game.physics.effects,this.game.state!=='running',Date.now());if(type&&this.vibrationOn&&!this.game.audio.muted){try{this.wx.vibrateShort?.({type,fail:()=>{}});}catch{/* Optional device capability. */}}}
 /** Screen x → world x (the strip under the arena maps through the arena's width, so it steers 1:1). */
 private worldX(x:number){return viewX((x-this.view.arena.x)/this.view.arena.width);}
 private readonly steer=new RelativeSteer(()=>this.game.physics);
 private async activate(){if(this.busy)return;this.busy=true;const generation=this.game.journal.generation,state=this.game.state;
  try{if(this.game.state==='ready'&&this.game.readyReason==='initial'){
    this.online=false;
    // 2.29: online by default. The privacy consent is asked once (the first time a game starts); afterwards the game
    // logs in by itself. A refusal or a network failure only means this run is not uploaded — the game is always playable.
    let consent=this.netConsent;if(consent===undefined&&!this.api.authenticated)consent=await this.officialConsent();
    if(!this.offlinePreference&&consent!==undefined||this.api.authenticated&&!this.offlinePreference){try{if(!this.api.authenticated)await this.loginWithPrivacy();this.me=await this.api.me();this.online=true;}
     catch(error){this.online=false;this.loginError=(error as Error).message||'未知原因';this.wx.showModal({title:'本局按单机进行',content:`联网登录没有成功：${this.loginError}\n成绩不会上传，进度保存在本机。可在「设置 → 重新登录」重试。`,showCancel:false});}}
    // A start supply bought before the online choice: an old server could not verify it, so that run stays offline.
    if(this.online&&this.game.supplyArmed){await this.sync.probe();if(!this.sync.supplySupported){this.online=false;this.toast('服务器暂不支持开局补给，本局按单机进行');}}
    if(this.online)await this.sync.prepare();
   }
  }catch(error){this.online=false;this.loginError=(error as Error).message||'联网挑战未建立';this.toast(this.loginError);}finally{this.busy=false;if(this.game.journal.generation===generation&&this.game.state===state)activateCentralAction(this.game);if(!this.active)this.game.pause();this.previous=0;}
 }
 /** 2.29 network consent: 'on' (online + cloud save, logs in automatically) or 'off' (single player); undefined = not asked yet. */
 private netConsent:'on'|'off'|undefined;
 private setNetConsent(v:'on'|'off'){this.netConsent=v;this.platform.write(NET_KEY,v);this.offlinePreference=v==='off';if(v==='off')this.online=false;}
 /**
  * 2.30: the consent is WeChat's own privacy-authorization popup (it shows the 《用户隐私保护指引》), not a dialog of ours.
  * Agree → remembered and logged in; refuse → single player (remembered, the settings switch turns it back on);
  * no answer in time (seen in the dev tools) → this run is offline and nothing is remembered.
  */
 private async officialConsent():Promise<'on'|'off'|undefined>{
  if(!this.wx.requirePrivacyAuthorize){this.setNetConsent('on');return 'on';}
  try{await this.within(new Promise<void>((r,j)=>this.wx.requirePrivacyAuthorize!({success:r,fail:e=>j(new WechatTransportError('requirePrivacyAuthorize',e,'PRIVACY'))})),this.consentTimeout,'timeout');this.setNetConsent('on');return 'on';}
  catch(error){const e=error as WechatTransportError;this.loginError=e.message;if(e instanceof WechatTransportError)logTransport(e,'ball.gmgnclaw.com');if(explicitPrivacyDenial({errMsg:e.errMsg})){this.setNetConsent('off');this.toast('已进入单机模式，可在设置中开启联网');return 'off';}this.wx.showModal({title:'隐私授权未完成',content:this.loginError+'；未保存为永久单机设置，可在设置中重试。',showCancel:false});return undefined;}}
 /** Online status for the mode picker footer. */
 private get netStatus(){const waiting=this.offlineRuns?.count??0;return (waiting&&this.netConsent!=='off'?`待补传 ${waiting} 局 · `:'')+this.netStatusBase;}
 private get netStatusBase(){if(this.timelinePreview)return '朋友圈预览 · 点底部「前往小游戏」解锁排行榜与存档';return this.netConsent!=='off'?(this.api.authenticated?'已联网 · 进度云端备份':this.loginError?'联网未成功 · 可在设置中重新登录':this.netConsent===undefined?'联网已开启 · 开局时自动登录':'联网已开启 · 连接后自动备份'):'单机模式 · 进度只存本机';}
 /** A WeChat callback that never answers (seen in the dev tools and while a privacy guide is under review) must not lock the game. */
 private within<T>(work:Promise<T>,ms:number,message:string){return new Promise<T>((resolve,reject)=>{const t=setTimeout(()=>reject(Error(message)),ms);work.then(v=>{clearTimeout(t);resolve(v);},e=>{clearTimeout(t);reject(e);});});}
 /** 2.29.4: why the last login failed (shown in settings with a retry), cleared on success. */
 private loginError='';
 private async loginWithPrivacy(){if(this.wx.requirePrivacyAuthorize)await this.within(new Promise<void>((r,j)=>this.wx.requirePrivacyAuthorize!({success:r,fail:e=>{const error=new WechatTransportError('requirePrivacyAuthorize',e,'PRIVACY');logTransport(error,'ball.gmgnclaw.com');j(error);}})),this.consentTimeout,'隐私授权未完成，本局可继续单机');
  await this.within(this.api.login(),LOGIN_TIMEOUT_MS,'登录超时，本局可继续单机');this.loginError='';void this.cloudSave.sync();this.cloud.resume();void this.flushOffline();void this.ensureBoardProfile();}
 private modal(title:string,content:string,confirmText='确定',cancelText='取消',editable=false,initialValue=''){// wx.showModal fails outright on button texts over 4 characters.
  const four=(s:string)=>[...s].slice(0,4).join('');return new Promise<{confirm:boolean;content?:string}>(resolve=>this.wx.showModal({title,content:editable?initialValue:content,placeholderText:editable?content:undefined,confirmText:four(confirmText),cancelText:four(cancelText),editable,success:resolve,fail:()=>resolve({confirm:false})}));}
 /** 2.27 result-page goal: the closest skin the player does not own yet. */
 private skinGoal():string|undefined{const open=SKIN_CATALOG.map(s=>this.wardrobe.status(s)).filter(s=>!s.owned);if(!open.length)return undefined;
  const ready=open.find(s=>s.canRedeem);if(ready)return `可以兑换「${ready.skin.name}」了，去收藏馆看看`;
  const unlocked=open.filter(s=>s.starsNeeded===0).sort((a,b)=>a.missing-b.missing)[0];if(unlocked)return `再攒 ${unlocked.missing} 碎片就能兑换「${unlocked.skin.name}」`;
  const next=open.sort((a,b)=>a.skin.stars-b.skin.stars)[0];return `再拿 ${next.starsNeeded} 星或无尽到第 ${next.skin.stars} 阶段，开放「${next.skin.name}」`;}
 private saveLine(s:SaveSummary){return `碎片 ${s.shards} · 皮肤 ${s.skins} 款 · ★${s.stars} · 无尽第 ${s.best} 阶段`;}
 /** The cloud copy is in storage now; reload the game so every system reads it (the old in-memory state is frozen). */
 private cloudReload(s:SaveSummary){this.wx.showModal({title:'已找回云端进度',content:`${this.saveLine(s)}\n点击确定重新载入游戏。`,showCancel:false,confirmText:'重新载入',
  success:()=>{try{if(this.wx.restartMiniProgram){this.wx.restartMiniProgram({});return;}if(this.wx.exitMiniProgram){this.wx.exitMiniProgram({});return;}}catch{/* fall through */}
   // Old base library: stop the game loop so stale in-memory progress can never be written over the restored copy.
   this.active=false;this.toast('请关闭后重新打开游戏');}});}
 private toast(message:string){this.wx.showToast({title:message,icon:'none'});}
 /** Shard reward banner: a gold card with a gem slides in under the capsule for ~2.4s (replaces the plain toast). */
 private shardPop?:{amount:number;note:string;at:number};
 private shardGain(amount:number,note:string){if(amount>0)this.shardPop={amount,note,at:Date.now()};}
 private drawShardPop(){const p=this.shardPop;if(!p)return;const t=(Date.now()-p.at)/1000;if(t>2.4){this.shardPop=undefined;return;}
  const c=this.ctx,v=this.view;c.setTransform(this.dpr,0,0,this.dpr,0,0);c.save();
  const enter=Math.min(1,t/.22),alpha=t>2?Math.max(0,(2.4-t)/.4):1,w=Math.min(300,v.width-32),h=58,x=(v.width-w)/2,y=v.titleY+6-(1-enter)*24;
  c.globalAlpha=alpha;c.fillStyle='rgba(120,60,0,.55)';c.beginPath();c.roundRect(x,y+4,w,h,20);c.fill();
  const bg=c.createLinearGradient(0,y,0,y+h);bg?.addColorStop(0,'#3A2A7A');bg?.addColorStop(1,'#1B1A52');c.fillStyle=bg||'#2A2266';c.beginPath();c.roundRect(x,y,w,h,20);c.fill();c.lineWidth=2;c.strokeStyle='#FFD24D';c.stroke();
  const bounce=1+Math.sin(Math.min(1,t/.5)*Math.PI)*.18;drawGem(c,x+34,y+h/2,30*bounce);
  c.textAlign='left';c.textBaseline='middle';c.font=`900 22px ${OCEAN.fonts.numbers}`;const g=c.createLinearGradient(0,y+10,0,y+36);g?.addColorStop(0,'#FFFFFF');g?.addColorStop(1,'#FFC93A');c.fillStyle=g||'#FFE27A';c.fillText(`+${p.amount} 碎片`,x+60,y+22,w-150);
  c.font=`600 12px ${OCEAN.fonts.body}`;c.fillStyle='#C9D6EE';c.fillText(p.note,x+60,y+42,w-150);
  c.textAlign='right';c.font=`700 11px ${OCEAN.fonts.body}`;c.fillStyle='#A9C1DE';c.fillText('共有',x+w-16,y+20);c.font=`900 18px ${OCEAN.fonts.numbers}`;c.fillStyle='#7FD8FF';c.fillText(String(this.shards.balance),x+w-16,y+40);
  c.restore();}
 private async task(work:()=>Promise<void>){if(this.busy)return;this.busy=true;try{await work();}catch(error){this.wx.showModal({title:'操作未完成',content:(error as Error).message,showCancel:false});}finally{this.busy=false;}}
 /** Pause menu: resume, restart, home and the rewarded skip. Settings, skins and the leaderboard have their own top-bar keys. */
 private menu(fromUser=true){const g=this.game;g.pause();if(fromUser)this.maybeInterstitial();
  const a=g.audio,inRun=this.inRun();
  const where=g.mode==='endless'?`无尽模式 · 第${g.reachedLevel}阶段`:`闯关模式 · 第${g.levels.current.number}关`;
  const actions:Action[]=[{label:inRun?'继续游戏':'返回游戏',icon:'play',primary:true,run:()=>{this.panel.close();if(g.state==='paused')g.start();this.previous=0;}},
   {label:'重新开始',icon:'restart',half:true,run:()=>void this.confirmRestart()},{label:'回到主界面',icon:'menu',half:true,run:()=>void this.confirmHome()}];
  if(g.canSkip&&this.ads.rewardedAvailable&&(!this.online||this.sync.skipSupported))actions.push({label:`▶ 看视频跳过本关（还可 ${MAX_SKIPS-g.skipsUsed} 次）`,run:()=>void this.watchReward('skip')});
  this.panel.show(inRun?'游戏暂停':'菜单',[`${where} · 得分 ${g.score.total}`],actions);
 }
 /** Back to the mode picker; asks first if a run is in progress (the run is not submitted). */
 private confirmHome(){const g=this.game;if(this.busy)return;
  const home=()=>{this.panel.close();g.reset();this.previous=0;this.modePicker();};
  if(!this.inRun()){home();return;}
  g.pause();this.confirmSheet('回到主界面','确定放弃本局并回到主界面吗？当前分数不会保留。','回到主界面','menu',home);
 }
 /** Mode switch always starts a fresh run, so confirm if one is in progress; the choice is remembered. */
 /** True until the player picks a mode: on launch, and again after every finished run. */
 picking=true;
 /** Start a fresh run in the chosen mode (the only way to change modes). */
 chooseMode(mode:GameMode,confirmed=false){
  const g=this.game;if(this.busy||this.boardLoading)return;
  if(!confirmed&&this.inRun()){this.toast('本局结束后可切换模式');return;}
  // Campaign is a saved journey: continue from the furthest open level (unranked; only endless has a board).
  this.online=false;this.lastEnd=-1;this.picking=false;if(mode==='campaign')g.startPractice(this.progress.frontier);else if(mode===g.mode)g.reset();else g.setMode(mode);
  // Switching fields can reuse generation/revision numbers: invalidate the visual brick cache.
  this.renderer.resize();
  this.platform.write(MODE_KEY,mode);this.panel.close();
  this.toast(mode==='endless'?'无尽模式：砖墙会不断下沉，1条命，吃到♥最多2条':`闯关模式：第${g.levels.current.number}关，进度自动保存`);
 }
 /** The permanent tabs share the existing chooseMode reset path. No score submission is triggered. */
 private async requestMode(mode:GameMode){
  if(this.busy||this.boardLoading)return;const g=this.game;
  if(mode===g.mode){if(g.state==='gameOver'||g.state==='victory'){this.chooseMode(mode);return;}if(this.picking&&g.state==='ready'&&!g.journal.events.length){this.picking=false;this.panel.close();}return;}
  const generation=g.journal.generation,inProgress=this.inRun();
  if(!inProgress){this.chooseMode(mode);return;}
  const running=g.state==='running';if(running)g.pause();this.busy=true;let switched=false;
  try{const answer=await this.modal('切换游戏模式',g.practice?'切换将结束当前对局，本关从头再来（已获得的星级会保留）。是否切换？':'切换将结束当前对局，未提交的本局成绩不会自动上传。是否切换？','确认切换','继续本局');
   if(answer.confirm&&g.journal.generation===generation){this.busy=false;this.chooseMode(mode,true);switched=true;}
  }catch(error){this.toast((error as Error).message);}
  finally{this.busy=false;if(!switched&&running&&this.active&&g.journal.generation===generation&&g.state==='paused')g.start();this.previous=0;}
 }
 /** The mode picker panel; it has no close button, so a mode must be chosen to play. */
 /** Full-screen pages (mode picker and result page) cover the game, HUD and top bar. */
 /** 2.46 游戏圈: WeChat's native button only while the main screen is on top (no guide, dialog or other page over it). */
 private club!:GameClub;private timelinePreview=false;
 private placeClub(){this.club.place(this.panel.club&&this.active&&this.panel.title==='选择游戏模式'&&!this.guide&&!this.busy&&!this.privacy.visible?this.panel.pickerClub:undefined);}
 private get titleOpen(){return this.panel.title==='选择游戏模式'||!!this.panel.resultView||!!this.panel.mapView||!!this.panel.collection||!!this.panel.welfare;}
 private modePicker(){this.picking=true;const last=this.game.mode;this.panel.show('选择游戏模式',['闯关模式：两章 24 关逐关突破 · 失败了从本关接着打 · 攒星解锁皮肤','无尽模式：砖墙不断下沉 · 1 条命 · 无尽榜','每局结束后可重新选择模式'],[
  {label:(last==='campaign'?'▶ ':'')+'闯关模式',run:()=>this.chooseMode('campaign')},{label:(last==='endless'?'▶ ':'')+'无尽模式',run:()=>this.chooseMode('endless')},
  {label:'关卡地图',run:()=>this.levelMap()},{label:'设置',run:()=>this.settings()},{label:'收藏馆',run:()=>this.skins()},{label:'排行榜',run:()=>this.openBoard()},{label:'福利',run:()=>this.welfareCenter()}]);
  // 2.25.1: no automatic sign-in popup; the game always opens on the mode picker (the 福利 red dot shows what is waiting).
}
 /** Level map: any open level can be replayed (campaign is unranked since 2.16; progress and stars are saved). */
 private levelMap(){const p=this.progress;this.panel.mapStars=`${p.total}/${MAX_STARS}`;
  this.panel.showMap([{label:'关闭',run:()=>this.modePicker()},...LEVELS.map(l=>({label:`第${l.number}关`,run:()=>{if(!p.unlocked(l.number))return;this.picking=false;this.online=false;this.lastEnd=-1;this.panel.close();this.game.startPractice(l.number);this.renderer.resize();}}))],
   {names:LEVELS.map(l=>l.name),stars:p.stars,open:LEVELS.map(l=>p.unlocked(l.number)),boss:LEVELS.map(l=>!!l.pattern?.boss),total:p.total,max:MAX_STARS,chapters:CHAPTERS,page:Math.floor((p.frontier-1)/CHAPTER_SIZE)});}
 /** End of a practice level: stars, then next level / retry / back to the map. */
 private practicePanel(){const g=this.game,n=g.levels.current.number,cleared=g.state==='levelComplete',actions:Action[]=[];
  if(cleared&&!g.levels.isFinal)actions.push({label:'下一关',icon:'play',primary:true,run:()=>{this.panel.close();g.nextLevel();this.renderer.resize();}});
  actions.push({label:'再来一次',icon:'restart',primary:!cleared||g.levels.isFinal,run:()=>{this.panel.close();g.startPractice(n);this.renderer.resize();}},// 2.29.3: after a death the second choice goes home (a cleared level still offers the map for replays).
   cleared?{label:'关卡地图',icon:'flag',run:()=>{g.reset();this.levelMap();}}:{label:'回到主界面',icon:'menu',run:()=>{g.reset();this.modePicker();}});
  const reward=this.rewardAction();if(reward)actions.push({...reward,primary:false});
  this.panel.show(cleared?`第${n}关 · ${g.levels.current.name}  ${'★'.repeat(g.lastStars)}`:`第${n}关 · 生命耗尽`,[cleared?(g.lastStars===3?'完美！3 星，没有丢命':g.lastStars===2?'2 星：丢了 1 条命，不丢命可得 3 星':'1 星：少丢命可以拿更多星'):'从本关重新开始，进度不会丢',`${cleared&&g.levels.isFinal?'全部 24 关突破！':n===CHAPTER_SIZE&&cleared?'第一章通关！第二章「深空」已开启':'进度已自动保存'} · 总星数 ${this.progress.total}/${MAX_STARS}`],actions);}
 /** Every finished run (endless game over, or a campaign level lost) counts toward the guide and interstitial pacing. */
 private countRun(){const runs=(Number(this.platform.read(SETTING.runs))||0)+1;this.platform.write(SETTING.runs,runs);if(runs>=2&&this.platform.read(SETTING.guide)!==true){this.platform.write(SETTING.guide,true);this.guide=true;}}
 /** 2.26 anonymous play funnel: how far each finished run got, how long it lasted and whether it was revived. */
 private trackRunEnd(runs:number){const g=this.game,last=g.journal.events.at(-1),seconds=Math.round((last?.tick??0)*C.step),data={mode:g.mode,reached:g.reachedLevel,seconds,revives:g.revivesUsed,score:g.score.total};
  this.analytics.track('run_end',data);if(g.mode==='campaign')this.analytics.track('level_fail',{level:g.levels.current.number,seconds,revives:g.revivesUsed});
  if(runs===1)this.analytics.track('first_run',data);}
 private result(){this.countRun();this.trackRunEnd(Number(this.platform.read(SETTING.runs))||0);void this.cloudSave.push(true);if(this.game.mode==='endless')this.daily.record('endless',1);this.submitState='idle';this.submitError='';this.queuedRun=false;if(this.online)void this.autoSubmit();else this.queueRun();this.scoreShareImage=undefined;const g=this.game,generation=g.journal.generation;void scoreShare(this.wx,{mode:g.mode,score:g.score.total,detail:this.shareDetail()},this.shareScene()).then(r=>{if(g.journal.generation===generation&&(g.state==='gameOver'||g.state==='victory'))this.scoreShareImage=r.imageUrl;}).catch(()=>{});this.resultPage();}
 /** Full-screen result page; it stays up (also after the leaderboard or a dialog closes) until a mode is chosen. */
 private resultPage(){const g=this.game,endless=g.mode==='endless',field=g.physics.endless,s=g.journal.summary(g.score.total,g.reachedLevel,g.state==='victory'),reward=this.rewardAction();
  const view={mode:g.mode,title:g.state==='victory'?'全部关卡突破！':endless?'挑战结束':'生命耗尽',score:g.score.total,
   stats:[[endless?'到达阶段':'到达关卡',endless?`第${g.reachedLevel}阶段`:`第${g.levels.current.number}关`],['消除砖块',g.journal.bricksDestroyed.toLocaleString('zh-CN')],endless?['砖墙下沉',`${field?.descents??0} 行`]:['挑战用时',`${Math.round(s.durationMs/1000)} 秒`]] as [string,string][],
   goal:this.skinGoal(),submitLabel:this.queuedRun&&this.submitState!=='done'&&this.submitState!=='review'?'已保存 · 联网后自动上榜':this.submitState==='done'?'已上榜 · 查看排行榜':!this.online?'单机局 · 不上传':this.submitState==='review'?'已提交 · 待复核':this.submitState==='failed'?'提交失败 · 点此重试':'成绩提交中…',note:this.queuedRun&&this.submitState!=='done'&&this.submitState!=='review'?'这局成绩已存在本机，联网后自动补传到排行榜（最多保留最好的 5 局）':this.submitError?this.submitError:this.submitState==='done'&&!this.online?'离线成绩已补传，经服务端回放验证后上榜':!this.online?this.offlineRunReason:endless&&g.endlessBest.stage>0?`${g.newRecord?'🏆 新纪录！':''}个人最佳 第${g.endlessBest.stage}阶段 · ${g.endlessBest.score.toLocaleString('zh-CN')} 分`:this.online?'成绩经服务端回放验证后上榜':'本轮为单机挑战，下一局开始时可选择联网',canSubmit:this.online};
  this.panel.showResult(GAME_NAME+' · '+(g.state==='victory'?'全部关卡突破成功':'挑战结束'),[`本次总分 ${g.score.total}`,(endless?`无尽模式 · 第${g.reachedLevel}阶段`:`到达第${g.levels.current.number}关`)+` · 消除 ${g.journal.bricksDestroyed} 块`,view.note],[
  {label:'提交本次成绩',run:()=>{if(this.queuedRun&&this.submitState!=='done'&&this.submitState!=='review')void this.flushOffline(true);else if(this.submitState==='done')this.openBoard();else if(!this.online)void this.scoreEntry();else if(this.submitState==='failed')void this.autoSubmit();else if(this.submitState==='review')this.toast('成绩已提交复核，尚未进入排行榜；这不是断网');else this.toast('成绩提交中，请稍候');}}, {label:'回到主界面',half:true,run:()=>{this.game.reset();this.modePicker();}}, {label:'分享给好友',half:true,run:()=>void this.shareScore()},
  {label:'闯关模式',half:true,run:()=>this.chooseMode('campaign')},{label:'无尽模式',half:true,run:()=>this.chooseMode('endless')},
  ...(reward?[reward]:[])
 ],{...view,reward:reward?.label.replace('▶ ','')});}
 /**
  * 2.30: an online run is submitted by itself when it ends. A player without a leaderboard name gets 玩家 + 4 digits
  * (region: China) — no nickname or region form; the name can be changed later. Players who registered keep theirs.
  */
 private submitState:'idle'|'busy'|'done'|'failed'|'review'='idle';private submitError='';
 private async autoSubmit(){if(this.submitState==='busy'||!this.online)return;this.submitState='busy';this.submitError='';const generation=this.game.journal.generation;this.refreshResult();
  try{this.me=await this.api.me();if(this.game.journal.generation!==generation)return;if(!this.me.player){const who=this.profile.data.wechat?.nickname?this.profile.data.wechat:undefined;if(this.game.journal.generation!==generation)return;await this.autoRegister(who);if(this.game.journal.generation!==generation)return;this.me=await this.api.me();}if(this.game.journal.generation!==generation)return;
   const result=await this.sync.submit();if(result.verificationStatus==='verified')void this.cloud.retry();try{this.me=await this.api.me();}catch{/* best effort */}
   if(this.game.journal.generation!==generation)return;this.submitState=result.verificationStatus==='verified'?'done':'review';void this.ensureBoardProfile();{const key=this.sync.key;if(key)this.offlineRuns.remove(key);this.queuedRun=false;}const rank=this.me?.best?.rank;
   this.toast(result.verificationStatus==='verified'?(rank?`成绩已上榜 · 第 ${rank} 名`:'成绩已上榜'):'成绩待复核');}
  catch(error){if(this.game.journal.generation!==generation)return;this.submitState='failed';this.submitError=(error as Error).message||'成绩提交失败';this.queueRun(this.sync.key);this.toast(this.submitError+(this.queuedRun?'；已保存，联网后自动补传':''));}
  finally{if(this.game.journal.generation===generation)this.refreshResult();}}
 /**
  * 2.36: the first tap on 排行榜 (top bar, picker or result page) offers WeChat's avatar + nickname before the board
  * opens — at most once a day (2.44; it used to be once ever) until the player accepts, and it can always be refused.
  */
 private openBoard(){if(this.timelinePreview){this.toast('朋友圈预览中不能看排行榜，请点底部「前往小游戏」');return;}const known=this.profile.data.wechat?.nickname;let asked=false;try{asked=this.platform.read(BOARD_ASK_KEY)===dayKey();}catch{/* treat as not asked */}
  if(known||asked||!this.wx.createUserInfoButton){void this.board();return;}
  try{this.platform.write(BOARD_ASK_KEY,dayKey());}catch{/* the offer may then repeat; harmless */}
  this.game.pause();let settled=false;const title=BOARD_OFFER_TITLE;
  const go=()=>{if(settled)return;settled=true;this.profile.clearButton();void this.board();};
  // WeChat's native profile button sits on top of the gold button. If it is gone (it is destroyed when the app goes to the
  // background or the screen resizes), tapping the drawn button puts it back instead of doing nothing.
  const arm=()=>{if(settled||this.panel.title!==title)return;const target=this.panel.hits[0]?.rect;if(!target){go();return;}
   this.profile.authorize(target,(message,info)=>{if(!info?.nickname){this.toast(message);go();return;}
    this.toast('已使用微信头像昵称');
    const sync=async()=>{if(!this.api.authenticated)return;try{this.me=await this.api.me();}catch{return;}if(this.me?.player)await this.syncWechatToBoard(info);};// not logged in or not registered yet: ensureBoardProfile uploads it later
    void this.within(sync(),8000,'timeout').catch(()=>{}).finally(go);},'使用微信头像昵称','gold');};
  this.panel.show(title,['授权后，全球排行榜显示你的微信头像和昵称','好友榜始终显示你的微信资料','不授权也可以照常查看排行榜'],[{label:'使用微信头像昵称',primary:true,run:()=>{if(this.profile.hasButton)return;arm();if(!this.profile.hasButton)return;this.toast('请再点一次「使用微信头像昵称」');}},{label:'暂不授权，先看排行榜',run:go}]);
  setTimeout(arm,60);
 }
 /** WeChat nicknames may hold emoji or symbols the board does not allow: keep letters, digits, Chinese and safe marks. */
 private boardName(raw:string|undefined){const name=(raw??'').normalize('NFKC').replace(/[^\p{Script=Han}A-Za-z0-9 _·.\-]/gu,'').replace(/\s+/g,' ').trim();const cut=[...name].slice(0,12).join('').trim();return [...cut].length>=2?cut:undefined;}
 private async autoRegister(who?:WechatInfo){const base=this.boardName(who?.nickname),avatarUrl=who?.avatar&&/^https:\/\/([a-z0-9-]+\.)*qlogo\.cn\//.test(who.avatar)?who.avatar:undefined;
  const digits=(n:number)=>String(Math.floor(10**(n-1)+Math.random()*9*10**(n-1)));
  const names=[...(base?[base,...[0,1,2].map(()=>[...base].slice(0,10).join('')+digits(2))]:[]),...[0,1,2,3,4,5].map(()=>`玩家${digits(4)}`)];
  for(const nickname of names){try{const check=await this.api.request<{available:boolean}>('/players/availability?nickname='+encodeURIComponent(nickname)+'&region='+encodeURIComponent(this.region.code));
    if(!check.available)continue;await this.api.request('/players',{nickname,regionCode:this.region.code,...(avatarUrl?{avatarUrl}:{})});return;}catch(error){if((error as {status?:number}).status!==400&&(error as {status?:number}).status!==409)throw error;}}
  throw Error('自动登记排行榜名字失败，请稍后重试');}
 /**
  * 2.39.2: the WeChat avatar used to reach the board only when the player tapped authorize while already logged in and
  * registered; otherwise it never did. Now, whenever the game is logged in, a saved WeChat avatar that the board does
  * not show yet is uploaded (the avatar always follows WeChat). The WeChat nickname replaces only a default
  * 玩家+4位数字 name, once per WeChat nickname, so a nickname the player chose is never overwritten.
  */
 private boardProfileBusy=false;
 private async ensureBoardProfile(){const info=this.profile.data.wechat;if(!info||!this.api.authenticated||this.boardProfileBusy)return;this.boardProfileBusy=true;
  try{if(!this.me?.player)this.me=await this.api.me();const p=this.me?.player;if(!p)return;let changed=false;
   if(info.avatar&&QLOGO.test(info.avatar)&&p.avatar_url!==info.avatar){await this.api.request('/players/avatar',{avatarUrl:info.avatar});changed=true;}
   const name=this.boardName(info.nickname);let tried:unknown;try{tried=this.platform.read(BOARD_NAME_SYNC_KEY);}catch{/* not tried */}
   if(name&&/^玩家\d{4}$/.test(p.nickname)&&name!==p.nickname&&tried!==name){this.platform.write(BOARD_NAME_SYNC_KEY,name);try{await this.api.request('/players/nickname',{nickname:name});changed=true;}catch{/* quota or taken: the default name stays */}}
   if(changed){try{this.me=await this.api.me();}catch{/* best effort */}if(this.panel.ranking)void this.board(0,this.rankingBoard);}
  }catch{/* next login or board visit tries again */}finally{this.boardProfileBusy=false;}}
 /** 2.31: a registered player can move to their WeChat avatar + nickname on the global board later. */
 private async syncWechatToBoard(info:WechatInfo){if(!this.me?.player&&this.api.authenticated){try{this.me=await this.api.me();}catch{return;}}if(!this.me?.player)return;const notes:string[]=[];
  if(info.avatar&&/^https:\/\/([a-z0-9-]+\.)*qlogo\.cn\//.test(info.avatar)){try{await this.api.request('/players/avatar',{avatarUrl:info.avatar});notes.push('头像已同步到全球榜');}catch(e){notes.push((e as Error).message);}}
  const name=this.boardName(info.nickname);if(name&&name!==this.me.player.nickname){try{await this.api.request('/players/nickname',{nickname:name});notes.push('榜单昵称已改为微信昵称');}catch(e){notes.push('昵称未修改：'+(e as Error).message);}}
  try{this.me=await this.api.me();}catch{/* best effort */}if(notes.length)this.toast(notes.join('；'));}
 /** Redraw the result page in place (submit status) if it is the page on screen. */
 /**
  * 2.39 strategy 2: a finished endless run that did not reach the board (offline at the start, login failed, or the live
  * upload failed) is kept on this phone and uploaded later. Not when the player turned the network off on purpose.
  */
 private offlineRuns!:OfflineRuns;private queuedRun=false;private offlineTried=0;
 private queueRun(key?:string){const g=this.game;if(this.offlinePreference||g.mode!=='endless'||g.practice||g.journal.truncated||g.journal.unranked||!g.journal.events.length)return;
  const summary=g.journal.summary(g.score.total,g.reachedLevel,g.state==='victory');if(summary.score<=0)return;
  this.queuedRun=this.offlineRuns.add({key:key??randomKey(),rulesVersion:g.rulesVersion,seed:g.journal.seed,events:g.journal.events.slice(),summary,finishedAt:Date.now()});}
 /** Upload stored runs: at launch (after login), when the game returns to the foreground, hourly, or on the result button. */
 private async flushOffline(manual=false){if(!manual&&Date.now()-this.offlineTried<OFFLINE_MIN_GAP_MS)return;this.offlineTried=Date.now();
  if(this.netConsent==='off'||!this.offlineRuns.count||this.offlineBusy)return;this.offlineBusy=true;
  try{if(!this.api.authenticated){if(!manual&&this.netConsent!=='on')return;await this.loginWithPrivacyQuiet();}
   this.me=await this.api.me();if(!this.me.player){const who=this.profile.data.wechat?.nickname?this.profile.data.wechat:undefined;await this.autoRegister(who);}
   const r=await this.offlineRuns.upload();
   if(r.uploaded){try{this.me=await this.api.me();}catch{/* best effort */}this.toast(`离线成绩已补传 ${r.uploaded} 局，最高 ${r.best?.toLocaleString('zh-CN')} 分`);if(this.queuedRun&&!this.offlineRuns.count){this.queuedRun=false;this.submitState='done';}}
   else if(manual)this.toast(r.error?'暂时没有补传成功：'+r.error+'；稍后自动重试':'没有待补传的成绩');
   if(!this.offlineRuns.count&&this.queuedRun){this.queuedRun=false;}
  }catch(error){if(manual)this.toast('暂时没有补传成功：'+((error as Error).message||'网络异常')+'；稍后自动重试');}
  finally{this.offlineBusy=false;this.refreshResult();}}
 private offlineBusy=false;
 /** Login for the background upload: no dialogs, and never flushes again from inside. */
 private async loginWithPrivacyQuiet(){if(this.wx.requirePrivacyAuthorize)await this.within(new Promise<void>((r,j)=>this.wx.requirePrivacyAuthorize!({success:r,fail:e=>j(new WechatTransportError('requirePrivacyAuthorize',e,'PRIVACY'))})),this.consentTimeout,'隐私授权未完成');
  await this.within(this.api.login(),LOGIN_TIMEOUT_MS,'登录超时');this.loginError='';}
 private get offlineRunReason(){if(this.offlinePreference)return '本机联网开关已关闭，可在设置中开启；本局未建立联网挑战，不能补传';return this.loginError?'本局开局联网未成功：'+this.loginError+'；未建立联网挑战的单机局不能补传，记录和本机进度保留，下局可重试':'本局未建立联网挑战，不能补传；当前登录成功也只适用于下一局。可在设置中检查联网状态';}
 private refreshResult(){if(this.panel.resultView)this.resultPage();}
 private async scoreEntry(){return this.task(async()=>{
  if(!this.online)throw Error(this.offlineRunReason);
  this.me=await this.api.me();const p=this.me.player;
  this.panel.show('提交挑战成绩',[p?'当前昵称：'+p.nickname:'首次登记昵称不消耗修改额度',p&&this.me.nicknameChange?nicknameQuotaText(this.me.nicknameChange):'昵称额度由服务器统一记录；可直接提交成绩'],[
   {label:'提交成绩',run:()=>void this.submit()},...(p?[{label:'修改昵称',run:()=>void this.changeNickname()}]:[]),{label:'返回结算',run:()=>this.resultPage()}
  ]);
 });}
 private async changeNickname(){await this.task(async()=>{
  this.me=await this.api.me();if(!this.me.player)return;const r=await this.modal('修改排行榜昵称',this.me.nicknameChange?nicknameQuotaText(this.me.nicknameChange):'每周最多2次，每年最多6次（北京时间）','保存','取消',true,this.me.player.nickname);if(!r.confirm)return;
  try{await this.api.request('/players/nickname',{nickname:r.content||''});this.me=await this.api.me();this.toast('排行榜昵称已同步');}
  catch(e){this.toast((e as Error).message+'；仍可提交成绩');}
 });if(this.panel.title==='提交挑战成绩')await this.scoreEntry();}
 private async submit(){return this.task(async()=>{if(!this.online)throw Error(this.offlineRunReason);
  this.me=await this.api.me();if(!this.me.player){const name=await this.modal('登记玩家昵称','允许中文、英文、数字及安全字符，2～12个字符。','下一步','取消',true,this.nicknameDraft);if(!name.confirm)return;const nickname=name.content||'';this.nicknameDraft=nickname;
   const check=await this.api.request<{message:string;available:boolean}>('/players/availability?nickname='+encodeURIComponent(nickname)+'&region='+encodeURIComponent(this.region.code));
   if(!check.available){const change=await this.modal('昵称查重',check.message,'换地区','换昵称');if(change.confirm)await this.regions(undefined,()=>void this.submit());return;}
   const ok=await this.modal('确认登记',`昵称：${nickname}\n地区：${this.region.prefix}\n${check.message}\n点击取消可重新选择地区。`,'登记','选地区');
   if(!ok.confirm){await this.regions(undefined,()=>void this.submit());return;}
   await this.api.request('/players',{nickname,regionCode:this.region.code});this.me=await this.api.me();
  }
  const result=await this.sync.submit();if(result.verificationStatus==='verified')void this.cloud.retry();let refreshed=true;try{this.me=await this.api.me();}catch{this.me=undefined;refreshed=false;}this.toast((result.verificationStatus==='verified'?'成绩已登记':'成绩待复核')+(refreshed?'':'，个人记录暂无法刷新'));await this.board();
 });}
 /** Which board the ranking panel shows; follows the mode just played unless the player toggles it. */
 /** 2.16: the campaign board is retired; the leaderboard is the endless board only. */
 private rankingBoard:'global'|'endless'='endless';
 private async board(offset=0,board:'global'|'endless'=this.rankingBoard){this.rankingBoard=board;const endless=board==='endless';if(offset===0)void this.ensureBoardProfile();
  this.game.pause();const pageSize=RANKING_PAGE_SIZE,revision=++this.boardRevision;this.boardLoading=true;
  const show=(state:'loading'|'ready'|'error',items:RankingScore[]=[],nextOffset:number|null=null,best?:RankingScore|null,note='',personalAvailable=true,error?:string)=>{
   if(revision!==this.boardRevision)return;
   this.panel.showRanking({board,state,items,nextOffset,offset,best,note,personalAvailable,personalSignedOut:!this.api.authenticated,error},[
    {label:'全球榜',tab:true,disabled:true,run:()=>{}},{label:'好友榜',tab:true,run:()=>this.friends()},
    {label:'我的资料',run:()=>this.myProfile()},
    {label:'上一页',disabled:offset===0||state==='loading',run:()=>void this.board(Math.max(0,offset-pageSize))},
    {label:'刷新',run:()=>void this.board(offset)},
    {label:'下一页',disabled:nextOffset===null||state==='loading',run:()=>{if(nextOffset!==null)void this.board(nextOffset);}},
    {label:'关闭',run:()=>{this.boardRevision++;this.boardLoading=false;this.panel.close();}}
   ],row=>{const card=rankingCard(row,endless);this.wx.showModal({title:card.name,content:`${card.rankLabel}\n最高总分 ${card.score}\n${endless?'最高阶段':'最高关卡'} ${card.level}\n消除砖块 ${card.bricks}\n最佳时间 ${card.time}`,showCancel:false});});
  };
  show('loading',[],null,undefined,'正在连接星际榜单',false);
  try{const result=await this.api.request<{items:BestScore[];nextOffset:number|null}&LeaderboardMetadata>(`/leaderboard?offset=${offset}&limit=${pageSize}&board=${board}`);if(endless){assertEndlessBoard(result);}else assertGlobalBoard(result);
   let me:Me|undefined,identityError='';try{if(this.api.authenticated)me=await this.api.me();}catch{this.me=undefined;identityError='个人记录暂不可用，请重新登录；全球榜单仍可查看';}if(revision!==this.boardRevision)return;if(me)this.me=me;
   let best=me?.best;if(endless&&me){try{const personal=await this.api.request<{best:BestScore|null}&LeaderboardMetadata>('/me/best?board=endless');assertEndlessBoard(personal);best=personal.best;}catch{best=null;}if(revision!==this.boardRevision)return;}
   show('ready',result.items,result.nextOffset,best,identityError||'每一份荣耀，都来自真实挑战',!identityError&&me?.rankingAvailable!==false);
  }catch(error){if(revision===this.boardRevision){show('error',[],null,undefined,'全球 TOP100',false,(error as Error).message);this.toast((error as Error).message);}}
  finally{if(revision===this.boardRevision)this.boardLoading=false;}
 }
 private async regions(parent:Region|undefined,done:()=>void,query='',offset=0){
  try{const q=`q=${encodeURIComponent(query)}&offset=${offset}${parent?'&parent='+encodeURIComponent(parent.code):''}`;const result=await this.api.request<{items:Region[];nextOffset:number|null}>('/regions?'+q);this.regionPage(result.items,0,parent,done,query,offset,result.nextOffset);}catch(error){this.toast((error as Error).message);}
 }
 private regionPage(items:Region[],page:number,parent:Region|undefined,done:()=>void,query:string,offset:number,nextOffset:number|null){const count=2,part=items.slice(page*count,page*count+count);const actions:Action[]=part.map(item=>({label:item.name,run:()=>{this.region=item;if(item.hasChildren)void this.regions(item,done);else{this.panel.close();done();}}}));
  if(parent)actions.push({label:'选择当前地区：'+parent.prefix,run:()=>{this.region=parent;this.panel.close();done();}});
  actions.push({label:'搜索',half:true,run:()=>void this.modal('搜索地区','输入地区名称或标准代码','搜索','取消',true).then(r=>{if(r.confirm)void this.regions(parent,done,r.content||'');})},{label:'国家/地区',half:true,run:()=>void this.regions(undefined,done)});
  actions.push({label:'上一页',half:true,run:()=>this.regionPage(items,Math.max(0,page-1),parent,done,query,offset,nextOffset)},{label:'下一页',half:true,run:()=>{if((page+1)*count<items.length)this.regionPage(items,page+1,parent,done,query,offset,nextOffset);else if(nextOffset!==null)void this.regions(parent,done,query,nextOffset);}});
  actions.push({label:'取消选择',run:()=>this.panel.close()});this.panel.show('选择地区',[parent?parent.path+' / '+parent.name:'国家/地区 → 省级 → 地级 → 县级','可在任意一级确认，榜单只显示末级地区'],actions);
 }
 private async appeal(){return this.task(async()=>{if(!this.api.authenticated)throw Error('请先在开始挑战时选择联网登录');const r=await this.modal('账号与隐私申诉','请说明更正、注销或删除请求，不要填写密码。','提交','取消',true);if(r.confirm){await this.api.request('/appeals',{message:r.content||''});this.toast('申诉已提交');}});}
 private async shareScore(){if(this.sharing||(this.game.state!=='gameOver'&&this.game.state!=='victory'))return;this.sharing=true;try{const data=await scoreShare(this.wx,{mode:this.game.mode,score:this.game.score.total,detail:this.shareDetail()},this.shareScene());this.wx.shareAppMessage(data);}catch{this.toast('分享暂不可用，可继续游戏');}finally{this.sharing=false;}}
 private friendMode:SocialMode='endless';
 /** 2.40 friend board: the global board's look, tabs 好友·无尽 / 好友·闯关; no settings button (WeChat's own ··· → 设置 still works). */
 private friends(mode:SocialMode=this.friendMode){if(this.timelinePreview){this.toast('朋友圈预览中不能看好友榜，请点底部「前往小游戏」');return;}this.friendMode=mode;
  this.game.pause();this.boardRevision++;this.boardLoading=false;
  const access=new FriendAccess(this.wx);let accessRevision=0;
  const apply=(ok:boolean)=>{if(this.panel.friend!==friend||!this.active)return;if(ok){friend.allow();void this.cloud.retry();this.postFriendProgress(true);}else friend.block(access.message);};
  const refresh=(request=true)=>{const revision=++accessRevision;friend.block('正在检查朋友信息权限…');void access.ensure(request).then(ok=>{if(revision===accessRevision)apply(ok);});};
  const friend=new FriendBoard(this.wx,mode,{global:()=>void this.board(),tab:m=>this.friends(m),close:()=>this.panel.close(),invite:()=>this.wx.shareAppMessage(this.shareData()),retry:()=>refresh(),status:()=>this.cloud.status,personal:m=>this.friendPersonal(m)},this.panel.avatars,this.panel.rankingCache);
  this.panel.showFriends(friend);refresh();
 }
 /** The player's own values on the friend board's personal card. */
 private friendPersonal(mode:SocialMode){const wechat=this.profile.data.wechat,name=wechat?.nickname||this.profile.data.nickname,avatar=wechat?.avatar||null;
  if(mode==='campaign'){const p=this.friendProgress();return {title:'我的闯关',name,avatar,cells:[['闯关进度',progressText(p)],['星星',`${p.stars} / ${PROGRESS_LEVELS*3}`]] as [string,string][]};}
  const best=this.game.endlessBest;return {title:'我的无尽',name,avatar,cells:[['最高总分',best.score>0?best.score.toLocaleString('en-US'):'—'],['最高阶段',best.stage>0?`第 ${best.stage} 阶段`:'—']] as [string,string][]};}
 private friendProgress(){const p=this.progress,last=p.stars[PROGRESS_LEVELS-1]>0;return {level:p.frontier,cleared:Math.min(PROGRESS_LEVELS,p.frontier-1+(last?1:0)),stars:p.total};}
 /** Campaign progress for the 好友·闯关 tab (only once the player has granted the friend permission). */
 private postFriendProgress(known=false){if(!this.wx.getOpenDataContext)return;const post=()=>{try{this.wx.getOpenDataContext!().postMessage({type:'sync-progress',...this.friendProgress()});}catch(e){socialLog('sync-progress',e);}};
  if(known){post();return;}void friendPermission(this.wx).then(state=>{if(state===true)post();}).catch(()=>{});}
 /** 2.44: 我的资料 only changes the leaderboard nickname (plus a way back); local nickname/avatar/authorize buttons are gone. */
 private myProfile(){this.game.pause();this.boardRevision++;this.boardLoading=false;this.profile.clearButton();this.panel.show('我的资料',['榜单昵称：'+(this.me?.player?.display_name||'上榜后即可修改'),'好友榜始终显示微信资料'],[
  {label:'修改榜单昵称',run:()=>{if(!this.me?.player){this.toast('完成一局并上榜后即可修改');return;}void this.changeNickname().then(()=>{if(this.panel.title==='我的资料')this.myProfile();});}},
  {label:'返回',run:()=>void this.board()},
 ]);}
 private shareData(){if(this.game.state==='gameOver'||this.game.state==='victory')return {title:shareTitle({mode:this.game.mode,score:this.game.score.total}),imageUrl:this.scoreShareImage,query:'source=score&mode='+this.game.mode};return {title:this.me?.best?`${GAME_NAME}：我的最高纪录 ${this.me.best.score} 分，一起突破！`:`${GAME_NAME}：24 关弹球挑战，一起突破！`,imageUrl:this.shareImage,query:'source=friend'};}
 /** Stage or level shown on the share card. */
 private shareDetail(){const g=this.game;return g.mode==='endless'?`第 ${g.reachedLevel} 阶段`:`第 ${g.levels.current.number} 关`;}
 /**
  * 2.37: the arena canvas as drawn in the game (what the player sees) for the share card, with the fist landing
  * just under the lowest brick near the middle (campaign), or mid-field (endless / no bricks).
  */
 private shareScene():ShareScene|undefined{const a=this.arena as unknown as {width:number;height:number};if(!a.width||!a.height)return undefined;
  // Redraw the field once without the start card or aim line; the next game frame draws it normally again.
  try{this.renderer.clean=true;this.renderer.draw(this.game.physics,false,this.previous||0);}catch{/* keep the last frame */}finally{this.renderer.clean=false;}
  let hit={u:.42,v:.42};const g=this.game;
  if(!g.physics.endless){const b=g.physics.blocks;let best=-1;for(let i=0;i<b.alive.length;i++){if(!b.alive[i])continue;const x=b.left+i%b.cols*b.step+b.size/2,y=b.top+Math.floor(i/b.cols)*b.step+b.size;if(Math.abs(x-C.arena.x)<70&&y>best)best=y;}
   if(best>0)hit={u:(C.arena.x-60-VIEW.x)/VIEW.width,v:Math.min(.46,(best+6-VIEW.y)/VIEW.height)};}
  return {image:this.arena as unknown as CanvasImageSource,width:a.width,height:a.height,hit};}
 /** Plain (non-score) share card: the 2.37 superhero card with the invitation. */
 private makeShareImage(){const card=this.wx.createCanvas();card.width=SHARE_CARD.width;card.height=SHARE_CARD.height;drawShareCard(context(card),{},this.shareScene());card.toTempFilePath?.({success:r=>{this.shareImage=r.tempFilePath;}});}
}
