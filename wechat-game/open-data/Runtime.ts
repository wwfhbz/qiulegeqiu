import {socialCall,socialErrorText} from '../src/social/Diagnostics';
import {context} from '../src/CanvasAdapter';
import {OCEAN} from '../../shared/VisualTheme';
import {paintRow,label,face} from '../../src/online/ranking/RowPaint';
import {referenceRowHeight,playTime} from '../../src/online/ranking/ReferenceLayout';
import {cloudKey,cloudScore,cloudReadKeys,friendReadKeys,cloudBest,cloudEnvelope,friendRows,stageOf,PROGRESS_KEY,cloudProgress,progressRows,progressText,progressAhead,FRIEND_COLUMNS,PROGRESS_LEVELS,type SocialMode,type KV,type FriendRecord,type CloudScore,type CloudProgress} from '../src/social/Protocol';
interface Image {src:string;onload?:()=>void;onerror?:()=>void}
export interface OpenWx {
 onMessage(fn:(message:Record<string,unknown>)=>void):void;
 getSharedCanvas():{width:number;height:number;getContext(kind:'2d'):CanvasRenderingContext2D};
 getFriendCloudStorage(options:{keyList:string[];success:(r:{data:FriendRecord[]})=>void;fail:(error?:unknown)=>void}):void;
 getUserCloudStorage(options:{keyList:string[];success:(r:{KVDataList:KV[]})=>void;fail:(error?:unknown)=>void}):void;
 setUserCloudStorage(options:{KVDataList:KV[];success:()=>void;fail:(error?:unknown)=>void}):void;
 createImage?():Image;
 /** Open-data only: the player's own nickname + avatar (`selfOpenId`), no authorization needed. */
 getUserInfo?(options:{openIdList:string[];lang?:string;success:(r:{data?:{nickName?:string;avatarUrl?:string}[]})=>void;fail?:(error?:unknown)=>void}):void;
}
interface Row {friend:FriendRecord;name:string;marker:string;cells:{text:string;main?:boolean}[]}
const randomMarker=()=>Array.from({length:24},()=>Math.floor(Math.random()*36).toString(36)).join('');
/**
 * No application HTTP requests, main-domain callback or friend identity export exists here.
 * 2.40: rows are painted with the global board's art (RowPaint) at the scale the main canvas uses, in two tabs:
 * 无尽 (`endless`: best verified score and stage) and 闯关 (`campaign`: how far each friend has come).
 */
export function createOpenDataRuntime(wx:OpenWx){
 const canvas=wx.getSharedCanvas(),c=context(canvas);let mode:SocialMode='endless',width=320,height=400,ratio=1,scale=.3,scroll=0,visible=false,revision=0,state='loading',rows:Row[]=[],ownMarker='';
 let readError='',ownError='',stripWidth=0,stripHeight=0,selfName='',selfAsked=false;let self:{name:string;avatar:string}|undefined;const syncStatus=new Map<string,string>();
 const avatars=new Map<string,Image|null>(),pending=new Map<SocialMode,CloudScore>(),working=new Set<string>();let pendingProgress:CloudProgress|undefined;
 const u=()=>1/scale,rowHeight=(rank:number)=>Math.max(referenceRowHeight(rank),Math.max(30,Math.min(40,(height-6*9)/10))/scale),gap=()=>6/scale;
 const contentHeight=()=>rows.reduce((n,_,i)=>n+(rowHeight(i+1)+gap())*scale,0);
 function avatar(url:string){const image=avatars.get(url);if(image)return image as unknown as CanvasImageSource;
  if(url.startsWith('https://')&&!avatars.has(url)&&wx.createImage){if(avatars.size>=64)avatars.delete(avatars.keys().next().value!);const img=wx.createImage();avatars.set(url,null);img.onload=()=>{if(avatars.has(url)){avatars.set(url,img);draw();}};img.onerror=()=>{};img.src=url;}
  return undefined;}
 function statusLine(){const value=notice||ownError||(mode==='campaign'?syncStatus.get('progress')||syncStatus.get('campaign'):syncStatus.get(mode));if(value){c.setTransform(ratio,0,0,ratio,0,0);c.font=`600 10px ${OCEAN.fonts.body}`;c.fillStyle=OCEAN.colors.warning;c.textAlign='left';c.textBaseline='middle';c.fillText(value,8,height-8,width-16);}}
 /** 2.44: the personal card's avatar + nickname, painted below the list area (the main canvas copies it onto the card). */
 function strip(){if(stripWidth<=0||stripHeight<=0)return;const k=ratio*scale;c.setTransform(k,0,0,k,0,height*ratio);
  const own=rows.find(r=>ownMarker&&r.marker===ownMarker)?.friend,name=self?.name||own?.nickname||selfName||'我',url=self?.avatar||own?.avatarUrl||'';
  face(c,url?avatar(url):undefined,18*u(),24*u(),12*u());label(c,name,40*u(),33*u(),stripWidth/scale-50*u(),11*u(),'#d8c5ef','left',true);}
 function askSelf(){if(selfAsked||!wx.getUserInfo)return;selfAsked=true;
  try{wx.getUserInfo({openIdList:['selfOpenId'],lang:'zh_CN',success:r=>{const d=r?.data?.[0];if(d&&(d.nickName||d.avatarUrl)){self={name:d.nickName||'',avatar:typeof d.avatarUrl==='string'&&d.avatarUrl.startsWith('https://')?d.avatarUrl:''};draw();}},fail:()=>{selfAsked=false;}});}catch{selfAsked=false;}}
 function draw(){if(!visible)return;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);
  c.save();c.beginPath();c.rect(0,0,width*ratio,height*ratio);c.clip();drawList();c.restore();strip();}
 function drawList(){const k=ratio*scale,W=width/scale;c.setTransform(k,0,0,k,0,0);
  if(state!=='ready'||!rows.length){const title=state==='loading'?'正在读取同玩好友…':state==='error'?readError:'还没有同玩好友的有效记录';
   label(c,title,12*u(),30*u(),W-24*u(),14*u(),'#fff0ac','left');label(c,mode==='campaign'?'好友玩过闯关并打开过好友榜后，会显示他闯到第几关':'好友在无尽模式上过全球榜后才会出现在这里',12*u(),58*u(),W-24*u(),11*u(),'#c6c5ed','left');
   label(c,'邀请好友一起玩，看看谁更厉害',12*u(),82*u(),W-24*u(),11*u(),'#c6c5ed','left');statusLine();return;}
  let y=-scroll/scale;
  rows.forEach((row,i)=>{const h=rowHeight(i+1);if(y+h>=0&&y<=height/scale)paintRow(c,{x:0,y,width:W,height:h},{rank:i+1,name:row.name,avatar:avatar(row.friend.avatarUrl),cells:row.cells,mine:!!ownMarker&&row.marker===ownMarker},FRIEND_COLUMNS[mode],u());y+=h+gap();});
  statusLine();
 }
 /**
  * 2.49.2: one WeChat cloud-storage call at a time. On phones, the friend read that runs at the same moment as the
  * best-score sync (getUserCloudStorage + setUserCloudStorage) could stay unanswered, so the board only appeared after
  * 刷新. Friend-board reads go to the front of the queue; writes wait behind them.
  */
 const queue:{front:boolean;run:(release:()=>void)=>void}[]=[];let busy=false;
 function next(){if(busy)return;const job=queue.shift();if(!job)return;busy=true;let released=false;job.run(()=>{if(released)return;released=true;busy=false;next();});}
 function cloud<T>(api:string,invoke:(success:(value:T)=>void,fail:(error?:unknown)=>void)=>void,ok:(value:T)=>void,fail:(error:unknown)=>void,m?:string,front=false,timeout=15000){
  const job={front,run:(release:()=>void)=>socialCall<T>(api,invoke,v=>{release();ok(v);},e=>{release();fail(e);},m,timeout)};
  if(front){const i=queue.findIndex(j=>!j.front);if(i<0)queue.push(job);else queue.splice(i,0,job);}else queue.push(job);next();}
 /** 2.45: WeChat answers "meet frequency limit" when the friend data is read too often; never retry that at once. */
 const limited=(e:unknown)=>/frequency|too\s*many|频率|频繁/i.test(String((e as {errMsg?:unknown})?.errMsg??e??''));
 /** 2.46.1: WeChat never answered (seen when the friend chain is unavailable): fewer keys would only wait again. */
 const timedOut=(e:unknown)=>(e as {errCode?:unknown})?.errCode==='CLIENT_TIMEOUT';
 /**
  * Read with a fallback: when WeChat rejects the full key list, ask again for the first two keys (the 2.42 plain key
  * and campaign progress), then for the plain key alone, so one bad or unknown key can never hide the whole board.
  * A frequency limit is not a bad key: it fails straight away (asking again would only extend the limit).
  */
 function readKV<T>(api:string,keys:string[],call:(keyList:string[],success:(v:T)=>void,fail:(e?:unknown)=>void)=>void,ok:(v:T)=>void,fail:(e:unknown)=>void,m:SocialMode,front=false,timeout=15000){
  const tries=[keys,...[keys.slice(0,2),keys.slice(0,1)].filter(k=>k.length<keys.length)].filter((k,i,all)=>all.findIndex(x=>x.length===k.length)===i);
  const attempt=(i:number)=>cloud<T>(api,(success,f)=>call(tries[i],success,f),ok,e=>{if(i+1<tries.length&&!limited(e)&&!timedOut(e))attempt(i+1);else fail(e);},m,front,timeout);attempt(0);}
 /**
  * 2.45 friend data throttle. One read fetches both tabs (endless + campaign keys) and is kept for FRIEND_FRESH_MS, so
  * switching tabs, reopening the board or a finished cloud write no longer reads again. Real reads are at least
  * FRIEND_GAP_MS apart (a later request waits and runs once), and after a frequency limit nothing is asked for
  * FRIEND_BACKOFF_MS, then the board retries by itself.
  */
 /** 2.49.2: a friend read that WeChat leaves unanswered is given up after 8 s and tried once more by itself. */
 const FRIEND_TIMEOUT_MS=8000,FRIEND_GAP_MS=15000,FRIEND_FRESH_MS=60000,FRIEND_BACKOFF_MS=30000;
 let autoRetry=0,friendCache:{at:number;data:FriendRecord[]}|undefined,ownCache:KV[]|undefined,lastRead=-1e12,reading=false,stale=false,blockedUntil=0,notice='';let wait:ReturnType<typeof setTimeout>|undefined;
 const allKeys=()=>{const e=friendReadKeys('endless');return [e[0],PROGRESS_KEY,...e.slice(1)];};
 function render(){const data=friendCache?.data;if(!data)return;const name=(f:FriendRecord)=>f.nickname||'微信玩家';
  ownMarker=(mode==='campaign'?cloudProgress(ownCache?.find(k=>k.key===PROGRESS_KEY)?.value)?.marker:ownCache?cloudBest(ownCache,'endless')?.marker:undefined)??'';
  rows=mode==='campaign'?progressRows(data).map(({friend,record})=>({friend,name:name(friend),marker:record.marker,cells:[{text:progressText(record),main:true},{text:`★ ${record.stars}`}]}))
   :friendRows(data,'endless').map(({friend,record})=>({friend,name:name(friend),marker:record.marker,cells:[{text:record.score.toLocaleString('en-US'),main:true},{text:stageOf(record)?`第${stageOf(record)}阶段`:'—'},{text:playTime(record.durationMs)}]}));
  state='ready';draw();}
 function load(force=false){revision++;scroll=0;readError='';
  if(friendCache){render();if(!force&&!stale&&Date.now()-friendCache.at<FRIEND_FRESH_MS)return;}else{state='loading';rows=[];ownMarker='';draw();}
  fetchFriends();}
 function fetchFriends(){if(reading)return;const now=Date.now(),delay=Math.max(blockedUntil,lastRead+FRIEND_GAP_MS)-now;
  if(delay>0){if(!wait)wait=setTimeout(()=>{wait=undefined;if(visible)fetchFriends();},delay);return;}
  reading=true;lastRead=now;stale=false;ownError='';const keys=allKeys();
  readKV<{data:FriendRecord[]}>('getFriendCloudStorage',keys,(keyList,success,fail)=>wx.getFriendCloudStorage({keyList,success,fail}),r=>{reading=false;
   if(!Array.isArray(r.data)){if(!friendCache){state='error';readError='微信好友数据格式异常，请刷新';}draw();return;}
   friendCache={at:Date.now(),data:r.data};notice='';autoRetry=0;render();if(stale&&visible)fetchFriends();
  },e=>{reading=false;
   if(limited(e)){blockedUntil=Date.now()+FRIEND_BACKOFF_MS;notice='微信限制了读取频率，约 30 秒后自动刷新';if(visible&&!wait)wait=setTimeout(()=>{wait=undefined;if(visible)fetchFriends();},FRIEND_BACKOFF_MS);
    if(!friendCache){state='error';readError='好友榜读取太频繁，微信暂时限制，约 30 秒后自动刷新';}draw();return;}
   if(!friendCache&&timedOut(e)&&visible&&autoRetry<1){autoRetry++;notice='微信暂未返回好友数据，正在自动重试…';lastRead=-1e12;draw();fetchFriends();return;}
   if(!friendCache){state='error';readError=timedOut(e)?'微信两次都没有返回好友数据，请点「刷新」重试（开发者工具里好友关系链可能不可用，请用真机测试）':socialErrorText('getFriendCloudStorage',e);}else notice=socialErrorText('getFriendCloudStorage',e)+'（显示上次结果）';draw();},mode,true,FRIEND_TIMEOUT_MS);
  readKV<{KVDataList:KV[]}>('getUserCloudStorage',keys,(keyList,success,fail)=>wx.getUserCloudStorage({keyList,success,fail}),r=>{if(Array.isArray(r.KVDataList)){ownCache=r.KVDataList;if(friendCache)render();}},e=>{ownError=socialErrorText('读取本人云记录',e);draw();},mode,true);
 }
 /** A finished cloud write changed the player's own record: read again later (throttled), never straight away. */
 function changed(){stale=true;if(visible)fetchFriends();}
 /** Never lowers a record: keeps the higher of the stored and the new value (endless score; campaign progress). */
 function sync(m:SocialMode){if(working.has(m)||!pending.has(m))return;working.add(m);const candidate=pending.get(m)!;
  syncStatus.set(m,'正在确认微信历史最佳成绩…');draw();
  const done=(success:boolean,message:string,wrote=false)=>{syncStatus.set(m,message);working.delete(m);if(success&&pending.get(m)===candidate)pending.delete(m);draw();if(wrote)changed();if(success&&pending.has(m))sync(m);};
  readKV<{KVDataList:KV[]}>('getUserCloudStorage',cloudReadKeys(m),(keyList,success,fail)=>wx.getUserCloudStorage({keyList,success,fail}),r=>{
   if(!Array.isArray(r.KVDataList)){done(false,'云记录格式异常，未写入；请刷新重试');return;}
   const old=cloudBest(r.KVDataList,m),canonical=cloudScore(r.KVDataList.find(k=>k.key===cloudKey(m))?.value,m),best=old&&old.score>candidate.score?old:old&&old.score===candidate.score?{...old,stage:candidate.stage??old.stage,durationMs:candidate.durationMs??old.durationMs}:candidate;
   if(canonical&&canonical.score>=best.score&&(stageOf(canonical)!==undefined||best.stage===undefined)&&(canonical.durationMs!==undefined||best.durationMs===undefined)){done(true,'微信已保存历史最佳成绩');return;}
   syncStatus.set(m,'正在写入微信最佳成绩…');draw();
   cloud<void>('setUserCloudStorage',(success,fail)=>wx.setUserCloudStorage({KVDataList:[{key:cloudKey(m),value:JSON.stringify(cloudEnvelope(best,m))}],success,fail}),()=>done(true,'微信已确认保存最佳成绩',true),e=>done(false,socialErrorText('setUserCloudStorage',e)+'；刷新可重试'),m);
  },e=>done(false,socialErrorText('读取云记录',e)+'；未覆盖历史成绩'),m);
 }
 function syncProgress(){if(working.has('progress')||!pendingProgress)return;working.add('progress');const candidate=pendingProgress;
  const done=(success:boolean,message:string,wrote=false)=>{syncStatus.set('progress',message);working.delete('progress');if(success&&pendingProgress===candidate)pendingProgress=undefined;draw();if(wrote)changed();if(success&&pendingProgress)syncProgress();};
  cloud<{KVDataList:KV[]}>('getUserCloudStorage',(success,fail)=>wx.getUserCloudStorage({keyList:[PROGRESS_KEY],success,fail}),r=>{
   if(!Array.isArray(r.KVDataList)){done(false,'云记录格式异常，未写入；请刷新重试');return;}
   const old=cloudProgress(r.KVDataList.find(k=>k.key===PROGRESS_KEY)?.value);
   if(old&&progressAhead(old,candidate)>=0&&old.level>=candidate.level){done(true,'');return;}
   const next=old?{...candidate,marker:old.marker,cleared:Math.max(old.cleared,candidate.cleared),stars:Math.max(old.stars,candidate.stars),level:Math.max(old.level,candidate.level)}:candidate;
   cloud<void>('setUserCloudStorage',(success,fail)=>wx.setUserCloudStorage({KVDataList:[{key:PROGRESS_KEY,value:JSON.stringify(next)}],success,fail}),()=>done(true,'',true),e=>done(false,socialErrorText('setUserCloudStorage',e)+'；刷新可重试'),'campaign');
  },e=>done(false,socialErrorText('读取云记录',e)),'campaign');
 }
 wx.onMessage(msg=>{const m:SocialMode=msg.mode==='campaign'?'campaign':'endless';
  if((msg.type==='sync-best'||msg.type==='show')&&msg.mode!=='campaign'&&msg.mode!=='endless')return;
  if(msg.type==='sync-best'){if(!cloudScore(JSON.stringify({schema:1,score:msg.score,rulesVersion:msg.rulesVersion,marker:'a'.repeat(24)}),m)||!Number.isSafeInteger(msg.score)||(msg.score as number)<0)return;
   const stage=Number.isSafeInteger(msg.stage)&&(msg.stage as number)>0&&(msg.stage as number)<10000?msg.stage as number:undefined;
   const durationMs=Number.isSafeInteger(msg.durationMs)&&(msg.durationMs as number)>0&&(msg.durationMs as number)<864e5?msg.durationMs as number:undefined;
   const next:CloudScore={schema:1,score:msg.score as number,rulesVersion:msg.rulesVersion as string,marker:randomMarker(),...(stage?{stage}:{}),...(durationMs?{durationMs}:{})};if(!pending.has(m)||pending.get(m)!.score<next.score)pending.set(m,next);sync(m);return;}
  if(msg.type==='sync-progress'){const p=cloudProgress(JSON.stringify({schema:1,level:msg.level,cleared:msg.cleared,stars:msg.stars,marker:'a'.repeat(24)}));if(!p)return;
   const next={...p,level:Math.min(PROGRESS_LEVELS,p.level),marker:randomMarker()};if(!pendingProgress||progressAhead(next,pendingProgress)>0||next.level>pendingProgress.level)pendingProgress=next;syncProgress();return;}
  if(msg.type==='hide'){visible=false;revision++;return;}
  if(msg.type==='show'){if(!Number.isFinite(msg.width)||!Number.isFinite(msg.height))return;mode=m;width=Math.max(1,Math.min(2048,Number(msg.width)));height=Math.max(1,Math.min(2048,Number(msg.height)));ratio=Math.max(1,Math.min(2,Number(msg.ratio)||1));
   scale=Number.isFinite(msg.scale)&&(msg.scale as number)>.05&&(msg.scale as number)<4?msg.scale as number:Math.max(.1,width/1150);
   stripWidth=Number.isFinite(msg.stripWidth)?Math.max(0,Math.min(2048,Number(msg.stripWidth))):0;stripHeight=Number.isFinite(msg.stripHeight)?Math.max(0,Math.min(512,Number(msg.stripHeight))):0;selfName=typeof msg.selfName==='string'?msg.selfName.slice(0,24):'';
   canvas.width=Math.ceil(Math.max(width,stripWidth)*ratio);canvas.height=Math.ceil((height+stripHeight)*ratio);const again=msg.repeat===true&&visible;visible=true;askSelf();if(again){if(state==='loading'&&!friendCache&&!reading&&!wait)fetchFriends();else draw();return;}load(msg.force===true);for(const key of pending.keys())sync(key);syncProgress();}
  if(msg.type==='scroll'&&visible){scroll=Math.max(0,Math.min(Math.max(0,contentHeight()-height),scroll-Number(msg.dy||0)));draw();}
  if(msg.type==='refresh'&&visible){load(true);for(const key of pending.keys())sync(key);syncProgress();}
 });
}
