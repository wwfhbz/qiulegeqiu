import {it,expect,vi,afterEach} from 'vitest';
import {FriendAccess,FRIEND_SCOPE} from '../wechat-game/src/social/FriendAccess';
import {socialCall,socialErrorText,socialEnvironment} from '../wechat-game/src/social/Diagnostics';
import {CloudSync} from '../wechat-game/src/social/CloudSync';
import {createOpenDataRuntime,type OpenWx} from '../wechat-game/open-data/Runtime';
import {MiniGameApp} from '../wechat-game/src/App';
import {cloudKey,cloudReadKeys,rulesFor} from '../wechat-game/src/social/Protocol';
import type {WechatApi} from '../wechat-game/src/Api';
import {wxFixture} from './helpers/WxFixture';
afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();});
it('首次授权先读取设置和隐私流程，再申请朋友权限；重复点击只申请一次',async()=>{
 const f=wxFixture(),order:string[]=[];f.wx.getSetting=o=>{order.push('setting');o.success({authSetting:{}});};
 f.wx.requirePrivacyAuthorize=o=>{order.push('privacy');o.success();};f.wx.authorize=o=>{expect(o.scope).toBe(FRIEND_SCOPE);order.push('authorize');o.success();};
 const a=new FriendAccess(f.wx);expect(await Promise.all([a.ensure(),a.ensure()])).toEqual([true,true]);expect(order).toEqual(['setting','privacy','authorize']);
});
it('已授权不重复authorize；曾拒绝与初次拒绝不自动打开设置',async()=>{
 const f=wxFixture(),authorize=vi.fn(),settings=vi.fn();f.wx.authorize=authorize;f.wx.openSetting=settings;
 f.wx.getSetting=o=>o.success({authSetting:{[FRIEND_SCOPE]:true}});expect(await new FriendAccess(f.wx).ensure()).toBe(true);expect(authorize).not.toHaveBeenCalled();
 f.wx.getSetting=o=>o.success({authSetting:{[FRIEND_SCOPE]:false}});const a=new FriendAccess(f.wx);expect(await a.ensure()).toBe(false);expect(a.message).toContain('「设置」');expect(authorize).not.toHaveBeenCalled();expect(settings).not.toHaveBeenCalled();
 f.wx.getSetting=o=>o.success({authSetting:{}});f.wx.authorize=o=>o.fail({errCode:2001,errMsg:'authorize:fail auth deny'});
 expect(await a.ensure()).toBe(false);expect(a.message).toContain('未授权');expect(settings).not.toHaveBeenCalled();
});
it('设置由点击同步进入，读取返回authSetting；仍拒绝不误判为成功，重新授权可刷新',async()=>{
 const f=wxFixture(),a=new FriendAccess(f.wx);f.wx.openSetting=o=>o.success({authSetting:{[FRIEND_SCOPE]:false}});
 expect(await a.settings()).toBe(false);let entered=false;f.wx.openSetting=o=>{entered=true;o.success({authSetting:{[FRIEND_SCOPE]:true}});};
 const p=a.settings();expect(entered).toBe(true);expect(await p).toBe(true);
});
it('getSetting失败不当作拒绝、不自动申请；隐私拒绝不继续申请',async()=>{
 const f=wxFixture(),authorize=vi.fn();f.wx.authorize=authorize;f.wx.getSetting=o=>o.fail({errCode:5,errMsg:'getSetting:fail network unavailable'});
 const a=new FriendAccess(f.wx);expect(await a.ensure()).toBe(false);expect(a.message).toContain('网络');expect(authorize).not.toHaveBeenCalled();
 f.wx.getSetting=o=>o.success({authSetting:{}});f.wx.requirePrivacyAuthorize=o=>o.fail({errMsg:'privacy authorization denied'});
 expect(await a.ensure()).toBe(false);expect(a.message).toContain('隐私');expect(authorize).not.toHaveBeenCalled();
});
it('缺API与没有回调的超时明确失败；迟到/重复回调不改变结果',async()=>{
 const f=wxFixture();expect(await new FriendAccess(f.wx).ensure()).toBe(false);vi.useFakeTimers();
 const ok=vi.fn(),fail=vi.fn();let callback:()=>void=()=>{};socialCall<void>('getFriendCloudStorage',success=>{callback=()=>success();},ok,fail);
 await vi.advanceTimersByTimeAsync(15001);callback();expect(ok).not.toHaveBeenCalled();expect(fail).toHaveBeenCalledTimes(1);expect(fail.mock.calls[0][0].errCode).toBe('CLIENT_TIMEOUT');
});
it('日志保留阶段、真实错误码和errMsg，但不记录凭据或API响应；模拟器明确提示真机边界',()=>{
 const warn=vi.spyOn(console,'warn').mockImplementation(()=>{}),info=vi.spyOn(console,'info').mockImplementation(()=>{});
 const f=wxFixture();f.wx.getDeviceInfo=()=>({platform:'devtools'});socialEnvironment(f.wx);expect(JSON.stringify(info.mock.calls)).toContain('模拟器');
 socialCall('setUserCloudStorage',(_ok,fail)=>fail({errCode:23,errMsg:'network fail token=SECRET',openid:'PRIVATE',data:[{nickname:'PRIVATE'}]}),()=>{},()=>{});
 const log=JSON.stringify(warn.mock.calls);expect(log).toContain('setUserCloudStorage');expect(log).toContain('23');expect(log).not.toMatch(/SECRET|PRIVATE/);
 expect(socialErrorText('read',{errMsg:'network fail'})).not.toContain('未授权');
});
it('主域无朋友授权不发送sync-best、不提示同步成功，也不主动申请授权',async()=>{
 const f=wxFixture(),post=vi.fn();f.wx.getSetting=o=>o.success({authSetting:{[FRIEND_SCOPE]:false}});f.wx.authorize=vi.fn();f.wx.getOpenDataContext=()=>({canvas:f.wx.createCanvas(),postMessage:post});
 const api={authenticated:true,me:vi.fn(),request:vi.fn()} as unknown as WechatApi,cloud=new CloudSync(f.wx,api);await cloud.retry();expect(post).not.toHaveBeenCalled();expect(api.me).not.toHaveBeenCalled();expect(f.wx.authorize).not.toHaveBeenCalled();expect(cloud.status).toContain('未授权');
});
function openFixture(){
 const f=wxFixture(),canvas=f.wx.createCanvas(),store=new Map<string,string>();let message:(m:Record<string,unknown>)=>void=()=>{},error:unknown,writeError:unknown;
 const wx:OpenWx={onMessage:cb=>{message=cb;},getSharedCanvas:()=>canvas,getFriendCloudStorage:o=>error?o.fail(error):o.success({data:[]}),getUserCloudStorage:o=>o.success({KVDataList:o.keyList.flatMap(key=>store.has(key)?[{key,value:store.get(key)!}]:[])}),setUserCloudStorage:o=>{if(writeError){o.fail(writeError);return;}o.KVDataList.forEach(k=>store.set(k.key,k.value));o.success();}};
 createOpenDataRuntime(wx);return {...f,store,send:(m:Record<string,unknown>)=>message(m),error:(e:unknown)=>{error=e;},writeError:(e:unknown)=>{writeError=e;}};
}
it('空榜、网络失败、授权失败分别显示；授权重试后恢复空榜',()=>{vi.useFakeTimers();try{
 const f=openFixture(),show={type:'show',mode:'endless',width:350,height:400,ratio:2};f.send(show);expect(f.texts).toContain('还没有同玩好友的有效记录');
 f.error({errCode:10,errMsg:'network failure'});(vi.advanceTimersByTime(15000),f.send({type:'refresh'}));expect(f.texts.some(t=>t.includes('网络请求失败'))).toBe(true);
 f.error({errCode:11,errMsg:'getFriendCloudStorage:fail auth deny'});(vi.advanceTimersByTime(15000),f.send({type:'refresh'}));expect(f.texts.some(t=>t.includes('朋友信息未授权'))).toBe(true);
 f.error(undefined);(vi.advanceTimersByTime(15000),f.send({type:'refresh'}));expect(f.texts.at(-2)).not.toBe('好友榜暂不可用，请刷新或检查授权');
}finally{vi.useRealTimers();}});
it.each(['campaign','endless'] as const)('%s云存储失败保留候选；真实成功回调后才确认，重试不降低历史分',mode=>{
 const f=openFixture();f.send({type:'show',mode,width:350,height:400});f.writeError({errCode:12,errMsg:'network fail'});
 f.send({type:'sync-best',mode,score:100,rulesVersion:rulesFor(mode)});expect(f.store.has(cloudKey(mode))).toBe(false);expect(f.texts.some(t=>t.includes('网络请求失败'))).toBe(true);expect(f.texts).not.toContain('微信已确认保存最佳成绩');
 f.writeError(undefined);f.send({type:'refresh'});expect(JSON.parse(f.store.get(cloudKey(mode))!).score).toBe(100);expect(f.texts).toContain('微信已确认保存最佳成绩');
 f.send({type:'sync-best',mode,score:50,rulesVersion:rulesFor(mode)});expect(JSON.parse(f.store.get(cloudKey(mode))!).score).toBe(100);expect(cloudReadKeys(mode)).toContain(cloudKey(mode));
});
it('真实App触摸入口：授权完成前不发show；授权后才发；日志和玩法不受影响',async()=>{
 const f=wxFixture(),post=vi.fn();let grant:(()=>void)|undefined;
 f.wx.getSetting=o=>o.success({authSetting:{}});f.wx.authorize=o=>{grant=o.success;};f.wx.getOpenDataContext=()=>({canvas:f.wx.createCanvas(),postMessage:post});
 const app=new MiniGameApp(f.wx,{apiBase:'https://ball.gmgnclaw.com/api',development:false});
 try{const before=JSON.stringify(app.game.journal);(app as unknown as {friends():void}).friends();app.frame(16);expect(post.mock.calls.some(([m])=>m.type==='show')).toBe(false);
 await vi.waitFor(()=>expect(grant).toBeTypeOf('function'));grant!();await new Promise(r=>setTimeout(r,0));app.frame(32);expect(post.mock.calls.some(([m])=>m.type==='show')).toBe(true);expect(JSON.stringify(app.game.journal)).toBe(before);
 }finally{app.dispose();}
});
it('2.39.1 真机：微信把错误码放在errno；112=隐私指引未声明朋友关系，104=未同意隐私指引；提示里写清失败步骤和真实错误码',async()=>{
 expect(socialErrorText('朋友信息授权',{errno:112,errMsg:'authorize:fail api scope is not declared in the privacy agreement'})).toBe('好友榜暂未开放：小游戏《用户隐私保护指引》还没声明「微信朋友关系」，需在微信公众平台补充后生效（朋友信息授权，错误码：112）');
 expect(socialErrorText('隐私同意',{errno:104,errMsg:'requirePrivacyAuthorize:fail privacy permission is not authorized'})).toContain('点「刷新」会再次弹出');
 expect(socialErrorText('x',{errno:104})).toContain('错误码：104');
 const f=wxFixture();f.wx.getSetting=o=>o.success({authSetting:{}});f.wx.requirePrivacyAuthorize=o=>o.success();
 f.wx.authorize=o=>o.fail({errno:112,errMsg:'authorize:fail api scope is not declared in the privacy agreement'});
 const a=new FriendAccess(f.wx);expect(await a.ensure()).toBe(false);expect(a.message).toContain('「微信朋友关系」');expect(a.message).toContain('朋友信息授权，错误码：112');
 f.wx.requirePrivacyAuthorize=o=>o.fail({errno:104,errMsg:'requirePrivacyAuthorize:fail privacy permission is not authorized'});
 const b=new FriendAccess(f.wx);expect(await b.ensure()).toBe(false);expect(b.message).toContain('隐私同意，错误码：104');
});
