import {it,expect,vi,beforeEach,afterEach} from 'vitest';
import {createOpenDataRuntime,type OpenWx} from '../wechat-game/open-data/Runtime';
import {wxFixture} from './helpers/WxFixture';
import type {FriendRecord} from '../wechat-game/src/social/Protocol';

beforeEach(()=>{vi.useFakeTimers();});afterEach(()=>{vi.useRealTimers();});
const rec=(score:number)=>JSON.stringify({schema:1,score,stage:5,rulesVersion:'endless-1.3.0-3l-sink-v4',marker:'f'.repeat(24)});
function fixture(){const f=wxFixture(),canvas=f.wx.createCanvas(),store=new Map<string,string>();let message:(m:Record<string,unknown>)=>void=()=>{};
 let limit=false;const reads:string[][]=[];const friends:FriendRecord[]=[{openid:'a',nickname:'好友甲',avatarUrl:'',KVDataList:[{key:'qqcj_endless_best_v1',value:rec(9000)},{key:'qqcj_progress_v1',value:JSON.stringify({schema:1,level:6,cleared:5,stars:12,marker:'f'.repeat(24)})}]}];
 const wx:OpenWx={getSharedCanvas:()=>canvas,onMessage:h=>{message=h;},
  getUserCloudStorage:o=>o.success({KVDataList:o.keyList.flatMap(key=>store.has(key)?[{key,value:store.get(key)!}]:[])}),
  setUserCloudStorage:o=>{for(const k of o.KVDataList)store.set(k.key,k.value);o.success();},
  getFriendCloudStorage:o=>{reads.push(o.keyList);if(limit)return o.fail({errCode:0,errMsg:'getFriendCloudStorage:fail meet frequency limit, please slowdown and try again later'});o.success({data:friends});}};
 createOpenDataRuntime(wx);
 return {f,reads,send:(m:Record<string,unknown>)=>message(m),limit:(b:boolean)=>{limit=b;}};}
const show=(mode:string,extra:Record<string,unknown>={})=>({type:'show',mode,width:340,height:400,ratio:2,scale:.28,...extra});

it('2.45 一次读取同时拿到无尽和闯关；切换页签、重新打开、同步成绩都不立刻再读微信',()=>{
 const t=fixture();t.send(show('endless'));expect(t.reads).toHaveLength(1);expect(t.reads[0]).toContain('qqcj_progress_v1');expect(t.f.texts).toContain('好友甲');
 t.send({type:'hide'});t.send(show('campaign'));expect(t.reads).toHaveLength(1);expect(t.f.texts.some(x=>x.includes('第 6 关')||x.includes('6')))
  .toBe(true);
 t.send({type:'sync-best',mode:'endless',score:5000,stage:4,rulesVersion:'endless-1.3.0-3l-sink-v4'});expect(t.reads).toHaveLength(1);
 vi.advanceTimersByTime(15000);expect(t.reads).toHaveLength(2);// the write is picked up once, after the gap
 t.send({type:'hide'});t.send(show('endless'));expect(t.reads).toHaveLength(2);
});
it('2.45 「刷新」强制重读，但 15 秒内连点只会在间隔后读一次',()=>{
 const t=fixture();t.send(show('endless'));t.send(show('endless',{force:true}));t.send({type:'refresh'});t.send({type:'refresh'});expect(t.reads).toHaveLength(1);
 vi.advanceTimersByTime(15000);expect(t.reads).toHaveLength(2);vi.advanceTimersByTime(60000);expect(t.reads).toHaveLength(2);
});
it('2.45 微信报「meet frequency limit」：不连续重试，提示稍等，30 秒后自动刷新成功',()=>{
 const t=fixture();t.limit(true);t.send(show('endless'));expect(t.reads).toHaveLength(1);
 expect(t.f.texts.some(x=>x.includes('读取太频繁'))).toBe(true);
 t.send({type:'refresh'});vi.advanceTimersByTime(29000);expect(t.reads).toHaveLength(1);
 t.limit(false);vi.advanceTimersByTime(1000);expect(t.reads).toHaveLength(2);expect(t.f.texts).toContain('好友甲');
});
it('2.45 已有结果后再遇到频率限制：保留上次的榜单，只在底部提示',()=>{
 const t=fixture();t.send(show('endless'));t.limit(true);vi.advanceTimersByTime(15000);t.send({type:'refresh'});expect(t.reads).toHaveLength(2);
 const n=t.f.texts.length;t.send({type:'scroll',dy:0});expect(t.f.texts.slice(n)).toContain('好友甲');expect(t.f.texts.some(x=>x.includes('限制了读取频率'))).toBe(true);
});
it('2.49.2 微信一直不返回好友数据：8 秒后自动重试一次（同样的键），再没有返回才提示点刷新',()=>{
 const f=wxFixture(),canvas=f.wx.createCanvas();let message:(m:Record<string,unknown>)=>void=()=>{};const reads:number[]=[];
 const wx:OpenWx={getSharedCanvas:()=>canvas,onMessage:h=>{message=h;},getUserCloudStorage:o=>o.success({KVDataList:[]}),setUserCloudStorage:o=>o.success(),getFriendCloudStorage:o=>{reads.push(o.keyList.length);}};
 createOpenDataRuntime(wx);message(show('endless'));expect(f.texts).toContain('正在读取同玩好友…');
 vi.advanceTimersByTime(8000);expect(reads).toEqual([3,3]);expect(f.texts.some(x=>x.includes('正在自动重试'))).toBe(true);
 vi.advanceTimersByTime(8000);expect(reads).toEqual([3,3]);expect(f.texts.some(x=>x.includes('两次都没有返回好友数据'))).toBe(true);
});
