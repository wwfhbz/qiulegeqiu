import {it,expect,vi,afterEach} from 'vitest';
import {createOpenDataRuntime,type OpenWx} from '../wechat-game/open-data/Runtime';
import {FriendBoard} from '../wechat-game/src/social/FriendBoard';
import {wxFixture} from './helpers/WxFixture';
import {context} from '../wechat-game/src/CanvasAdapter';
afterEach(()=>{vi.useRealTimers();});
const rec=(i:number)=>JSON.stringify({schema:1,score:1000-i,stage:3,durationMs:60000,rulesVersion:'endless-1.3.0-3l-sink-v4',marker:'friendmarker'+String(i).padStart(8,'0')});
it('2.49.1 手机上开放数据域还没就绪时第一次 show 丢失：主域稍后自动重发，好友·无尽不再一直停在「正在读取」',()=>{
 vi.useFakeTimers();vi.setSystemTime(1_000_000);
 const f=wxFixture(390,844),shared=f.wx.createCanvas();let listener:((m:Record<string,unknown>)=>void)|undefined;const reads:string[]=[];
 const owx:OpenWx={getSharedCanvas:()=>shared,onMessage:fn=>{listener=fn;},getUserCloudStorage:o=>o.success({KVDataList:[]}),setUserCloudStorage:o=>o.success(),
  getFriendCloudStorage:o=>{reads.push('friend');o.success({data:[{openid:'a',nickname:'阿星',avatarUrl:'',KVDataList:[{key:o.keyList[0],value:rec(1)}]}]});},createImage:()=>({src:''})};
 const sent:Record<string,unknown>[]=[];let ready=false;
 f.wx.getOpenDataContext=()=>({canvas:shared,postMessage:(m:Record<string,unknown>)=>{sent.push(m);if(ready)listener?.(m);}});
 const board=new FriendBoard(f.wx,'endless',{global:()=>{},tab:()=>{},close:()=>{},invite:()=>{},retry:()=>{},status:()=>'',personal:()=>({title:'我的无尽',name:'我',avatar:null,cells:[['最高总分','—']]})});
 board.allow();const c=context({width:390,height:844,getContext:()=>f.wx.createCanvas().getContext('2d')} as never);
 board.draw(c,390,80,800,2);expect(sent.filter(m=>m.type==='show')).toHaveLength(1);
 // The open-data script only now registers its listener: the first show was lost.
 createOpenDataRuntime(owx);ready=true;expect(reads).toEqual([]);
 vi.advanceTimersByTime(300);f.texts.length=0;board.draw(c,390,80,800,2);
 expect(sent.filter(m=>m.type==='show')).toHaveLength(2);expect(reads).toEqual(['friend']);expect(f.texts).toContain('阿星');
 // Later repeats only redraw: no extra WeChat reads, and they stop after three.
 for(let i=0;i<5;i++){vi.advanceTimersByTime(1000);board.draw(c,390,80,800,2);}
 expect(sent.filter(m=>m.type==='show')).toHaveLength(4);expect(reads).toEqual(['friend']);
});
