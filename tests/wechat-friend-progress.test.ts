import {it,expect,vi} from 'vitest';
import {createOpenDataRuntime,type OpenWx} from '../wechat-game/open-data/Runtime';
import {PROGRESS_KEY,cloudProgress,progressText,progressRows,FRIEND_LABELS,type FriendRecord} from '../wechat-game/src/social/Protocol';
import {MiniGameApp} from '../wechat-game/src/App';
import {wxFixture} from './helpers/WxFixture';
const M='m'.repeat(24);
function open(){const f=wxFixture(),canvas=f.wx.createCanvas(),store=new Map<string,string>();let message:(r:Record<string,unknown>)=>void=()=>{},rows:FriendRecord[]=[];
 const wx:OpenWx={getSharedCanvas:()=>canvas,onMessage:h=>{message=h;},getUserCloudStorage:o=>o.success({KVDataList:o.keyList.flatMap(key=>store.has(key)?[{key,value:store.get(key)!}]:[])}),setUserCloudStorage:o=>{for(const k of o.KVDataList)store.set(k.key,k.value);o.success();},getFriendCloudStorage:o=>o.success({data:rows})};createOpenDataRuntime(wx);
 return {f,store,send:(r:Record<string,unknown>)=>message(r),setRows:(r:FriendRecord[])=>{rows=r;}};}
const friend=(name:string,value:object)=>({openid:name,nickname:name,avatarUrl:'',KVDataList:[{key:PROGRESS_KEY,value:JSON.stringify({schema:1,marker:M+name.length+name.charCodeAt(0),...value})}]});
it('闯关进度：只前进不后退，保留原标记；非法值不写入',()=>{const f=open();
 f.send({type:'sync-progress',level:5,cleared:4,stars:10});const first=cloudProgress(f.store.get(PROGRESS_KEY))!;expect(first).toMatchObject({level:5,cleared:4,stars:10});
 f.send({type:'sync-progress',level:3,cleared:2,stars:5});expect(cloudProgress(f.store.get(PROGRESS_KEY))).toEqual(first);
 f.send({type:'sync-progress',level:9,cleared:8,stars:20});const next=cloudProgress(f.store.get(PROGRESS_KEY))!;expect(next).toMatchObject({level:9,cleared:8,stars:20,marker:first.marker});
 for(const bad of [{level:0,cleared:0,stars:0},{level:3,cleared:2,stars:999},{level:1.5,cleared:0,stars:0}])f.send({type:'sync-progress',...bad});expect(cloudProgress(f.store.get(PROGRESS_KEY))).toEqual(next);
});
it('好友·闯关：按通关数、星星排序，显示第N关/全部通关和星星',()=>{
 const data=[friend('慢慢',{level:3,cleared:2,stars:6}),friend('满星',{level:24,cleared:24,stars:72}),friend('中间',{level:10,cleared:9,stars:20}),{openid:'x',nickname:'坏',avatarUrl:'',KVDataList:[{key:PROGRESS_KEY,value:'{}'}]}];
 expect(progressRows(data).map(r=>r.friend.nickname)).toEqual(['满星','中间','慢慢']);
 expect(progressText({level:24,cleared:24})).toBe('全部通关');expect(progressText({level:10,cleared:9})).toBe('第 10 关');
 const f=open();f.setRows(data);f.send({type:'show',mode:'campaign',width:340,height:400,ratio:2,scale:.28});
 for(const t of ['满星','全部通关','★ 72','中间','第 10 关','★ 20','慢慢','第 3 关'])expect(f.f.texts).toContain(t);expect(f.f.texts).not.toContain('坏');
});
it('好友榜：全球榜同款外框，三个标签切换无尽/闯关，没有授权设置；通关后同步闯关进度',()=>{
 const f=wxFixture(375,812,3),post=vi.fn();f.wx.getSetting=o=>o.success({authSetting:{'scope.WxFriendInteraction':true}});f.wx.getOpenDataContext=()=>({canvas:f.wx.createCanvas(),postMessage:post});
 const app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});
 try{app.frame(16);const a=app as unknown as {friends(m?:string):void;game:{onLevelCleared?:(l:number,s:number)=>void}};
  a.friends();f.texts.length=0;app.frame(32);
  for(const t of ['好友排行榜','全球榜','好友·无尽','好友·闯关','邀请好友','刷新','×',...FRIEND_LABELS.endless,'我的无尽'])expect(f.texts).toContain(t);expect(f.texts).not.toContain('授权设置');
  const board=app.panel.friend as unknown as {hits:{rect:{x:number;y:number;width:number;height:number}}[];labels:string[];mode:string};expect(board.labels).not.toContain('授权设置');
  const tab=board.hits.filter(h=>h.rect.y<300&&h.rect.width>60).sort((p,q)=>q.rect.x-p.rect.x)[0].rect;app.panel.friend!.tap(tab.x+tab.width/2,tab.y+tab.height/2);expect((app.panel.friend as unknown as {mode:string}).mode).toBe('campaign');
  f.texts.length=0;app.frame(48);for(const t of FRIEND_LABELS.campaign)expect(f.texts).toContain(t);expect(f.texts).toContain('我的闯关');expect(f.texts).toContain('第 1 关');
  return Promise.resolve().then(()=>new Promise(r=>setTimeout(r,0))).then(()=>{post.mockClear();a.game.onLevelCleared!(1,3);
   return new Promise(r=>setTimeout(r,0));}).then(()=>{expect(post).toHaveBeenCalledWith(expect.objectContaining({type:'sync-progress',level:2,cleared:1,stars:3}));});
 }finally{setTimeout(()=>app.dispose(),5);}
});
it('2.42 好友·无尽：微信拒绝旧的带点版本键时自动改用新键重读，好友照常显示；同步把历史最佳写进新键',()=>{
 const f=wxFixture(),canvas=f.wx.createCanvas(),store=new Map<string,string>(),calls:string[][]=[];let message:(r:Record<string,unknown>)=>void=()=>{};
 const bad=(keys:string[])=>keys.some(k=>k.includes('.'));// friend reads: a device that rejects the dotted keys; own reads: long key lists
 const fail={errCode:0,errMsg:'getFriendCloudStorage:fail invalid keyList'};
 store.set('qqcj_endless_endless-1.3.0-3l-sink-v4',JSON.stringify({schema:1,score:572775,stage:47,rulesVersion:'endless-1.3.0-3l-sink-v4',marker:'m'.repeat(24)}));
 const friends=[{openid:'x',nickname:'好友甲',avatarUrl:'',KVDataList:[{key:'qqcj_endless_best_v1',value:JSON.stringify({schema:1,score:9000,stage:12,rulesVersion:'endless-1.3.0-3l-sink-v4',marker:'f'.repeat(24)})}]}];
 const wx:OpenWx={getSharedCanvas:()=>canvas,onMessage:h=>{message=h;},
  getUserCloudStorage:o=>{calls.push(['user',...o.keyList]);if(o.keyList.length>2)return o.fail(fail);o.success({KVDataList:o.keyList.flatMap(key=>store.has(key)?[{key,value:store.get(key)!}]:[])});},
  setUserCloudStorage:o=>{for(const k of o.KVDataList)store.set(k.key,k.value);o.success();},
  getFriendCloudStorage:o=>{calls.push(['friend',...o.keyList]);if(bad(o.keyList))return o.fail(fail);o.success({data:friends});}};
 createOpenDataRuntime(wx);
 message({type:'show',mode:'endless',width:340,height:400,ratio:2,scale:.28});
 expect(calls.filter(c=>c[0]==='friend').map(c=>c.length-1)).toEqual([3,2]);// 2.45: one read for both tabs (3 keys), then the plain key + progress
 expect(f.texts).toContain('好友甲');expect(f.texts).toContain('9,000');expect(f.texts.some(t=>t.includes('微信接口失败'))).toBe(false);
 // The sync keeps the higher legacy best and writes it to the plain key (never lower).
 message({type:'sync-best',mode:'endless',score:1000,stage:3,rulesVersion:'endless-1.3.0-3l-sink-v4'});
 const saved=JSON.parse(store.get('qqcj_endless_best_v1')!);expect(saved.score).toBe(572775);expect(saved.stage).toBe(47);
});
it('2.42 无法识别的微信错误：提示里带上微信原始错误信息（已去掉标识和链接），方便定位',async()=>{
 const {socialErrorText}=await import('../wechat-game/src/social/Diagnostics');
 const t=socialErrorText('getFriendCloudStorage',{errCode:0,errMsg:'getFriendCloudStorage:fail some reason openid=abc https://x.test/y'});
 expect(t).toContain('错误码：0，some reason');expect(t).not.toContain('abc');expect(t).not.toContain('https://');
});
