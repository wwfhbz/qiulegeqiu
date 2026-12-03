import {it,expect,vi} from 'vitest';
import {createOpenDataRuntime,type OpenWx} from '../wechat-game/open-data/Runtime';
import {FriendBoard} from '../wechat-game/src/social/FriendBoard';
import {wxFixture} from './helpers/WxFixture';
import {MiniGameApp} from '../wechat-game/src/App';
import {context} from '../wechat-game/src/CanvasAdapter';

function open(info?:{nickName:string;avatarUrl:string}){const f=wxFixture(),canvas=f.wx.createCanvas();let message:(r:Record<string,unknown>)=>void=()=>{};const asked:string[][]=[];
 const wx:OpenWx={getSharedCanvas:()=>canvas,onMessage:fn=>{message=fn;},getUserCloudStorage:o=>o.success({KVDataList:[]}),setUserCloudStorage:o=>o.success(),getFriendCloudStorage:o=>o.success({data:[]}),
  createImage:()=>({src:''}),...(info?{getUserInfo:(o:Parameters<NonNullable<OpenWx['getUserInfo']>>[0])=>{asked.push(o.openIdList);o.success({data:[info]});}}:{})};
 createOpenDataRuntime(wx);return {f,canvas,asked,send:(r:Record<string,unknown>)=>message(r)};}

it('2.44 好友榜「我的」卡：开放数据域用 selfOpenId 读自己的微信昵称（无需授权）并画在列表下方的资料条里',()=>{
 const o=open({nickName:'阿球',avatarUrl:'https://wx.qlogo.cn/mmhead/a/0'});
 o.send({type:'show',mode:'endless',width:300,height:240,ratio:2,scale:.3,stripWidth:280,stripHeight:44,selfName:'球球玩家'});
 expect(o.asked).toEqual([['selfOpenId']]);expect(o.canvas.height).toBe((240+44)*2);expect(o.canvas.width).toBe(600);
 expect(o.f.texts).toContain('阿球');expect(o.f.texts).not.toContain('球球玩家');
});
it('2.44 没有 getUserInfo 时，资料条退回本机昵称，不会空白',()=>{
 const o=open();o.send({type:'show',mode:'endless',width:300,height:240,ratio:1,scale:.3,stripWidth:280,stripHeight:44,selfName:'球球玩家'});
 expect(o.f.texts).toContain('球球玩家');
});
it('2.44 主画布：好友榜可用时个人卡不再自己画本机昵称，而是把开放数据域的资料条贴到卡片顶部',()=>{
 const f=wxFixture(390,844),post=vi.fn(),canvas=f.wx.createCanvas();f.wx.getOpenDataContext=()=>({canvas,postMessage:post});
 const board=new FriendBoard(f.wx,'endless',{global:()=>{},tab:()=>{},close:()=>{},invite:()=>{},retry:()=>{},status:()=>'',personal:()=>({title:'我的无尽',name:'本机名字',avatar:null,cells:[['最高总分','—']]})});
 board.allow();const calls:unknown[][]=[],base=f.wx.createCanvas().getContext('2d') as unknown as Record<string|symbol,unknown>,c=context({width:390,height:844,getContext:()=>base} as never);base.drawImage=(...a:unknown[])=>{calls.push(a);};
 f.texts.length=0;board.draw(c,390,0,844,2);
 const show=post.mock.calls.map(x=>x[0]).find(m=>m.type==='show');expect(show.stripHeight).toBe(44);expect(show.stripWidth).toBeGreaterThan(100);expect(show.selfName).toBe('本机名字');
 expect(f.texts).not.toContain('本机名字');expect(f.texts).toContain('我的无尽');
 expect(calls.filter(a=>a[0]===canvas)).toHaveLength(2);
});
it('2.44 我的资料只剩「修改榜单昵称」和返回',()=>{
 const f=wxFixture(390,844),app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false}),p=app as unknown as {myProfile():void;panel:{title:string;actions:{label:string}[]}};
 try{p.myProfile();expect(p.panel.title).toBe('我的资料');expect(p.panel.actions.map(a=>a.label)).toEqual(['修改榜单昵称','返回']);}finally{app.dispose();}
});
