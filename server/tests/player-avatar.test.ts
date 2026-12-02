import {it,expect,afterEach} from 'vitest';
import {createApp} from '../src/app';
const apps:Awaited<ReturnType<typeof createApp>>[]=[];
afterEach(async()=>{for(const s of apps.splice(0))await s.app.close();});
async function setup(){const s=await createApp({dbPath:':memory:',origin:'https://ball.gmgnclaw.com',secure:true,rateLimit:false,wechat:{appId:'wx0000000000000000',exchange:async code=>({openid:code.split(':')[0]})}});apps.push(s);return s;}
async function wx(s:Awaited<ReturnType<typeof setup>>,code:string){const c=(await s.app.inject({method:'POST',url:'/api/wechat/login',payload:{code}})).json();return {authorization:'Bearer '+c.token,'x-csrf-token':c.csrfToken};}
const AVATAR='https://thirdwx.qlogo.cn/mmopen/vi_32/abc/132';

it('登记时可带微信头像；/me 返回头像；可更换或清除；只接受微信头像域名',async()=>{
 const s=await setup(),h=await wx(s,'alice:1');
 expect((await s.app.inject({method:'POST',url:'/api/players',headers:h,payload:{nickname:'阿丽丝',regionCode:'ISO:CN',avatarUrl:AVATAR}})).statusCode).toBe(201);
 expect((await s.app.inject({url:'/api/me?board=global',headers:h})).json().player.avatar_url).toBe(AVATAR);
 const other='https://wx.qlogo.cn/mmhead/xyz/0';expect((await s.app.inject({method:'POST',url:'/api/players/avatar',headers:h,payload:{avatarUrl:other}})).json().avatarUrl).toBe(other);
 expect((await s.app.inject({url:'/api/me?board=global',headers:h})).json().player.avatar_url).toBe(other);
 for(const bad of ['http://thirdwx.qlogo.cn/a','https://evil.example.com/a.png','https://qlogo.cn.evil.com/a','javascript:alert(1)'])
  expect((await s.app.inject({method:'POST',url:'/api/players/avatar',headers:h,payload:{avatarUrl:bad}})).statusCode).toBe(400);
 expect((await s.app.inject({method:'POST',url:'/api/players/avatar',headers:h,payload:{avatarUrl:null}})).statusCode).toBe(200);
 expect((await s.app.inject({url:'/api/me?board=global',headers:h})).json().player.avatar_url).toBeNull();
});
it('没有登记玩家时不能设置头像；不带头像登记照常',async()=>{
 const s=await setup(),h=await wx(s,'bob:1');
 expect((await s.app.inject({method:'POST',url:'/api/players/avatar',headers:h,payload:{avatarUrl:AVATAR}})).statusCode).toBe(401);
 expect((await s.app.inject({method:'POST',url:'/api/players',headers:h,payload:{nickname:'鲍勃',regionCode:'ISO:CN'}})).statusCode).toBe(201);
 expect((await s.app.inject({url:'/api/me?board=global',headers:h})).json().player.avatar_url).toBeNull();
});
