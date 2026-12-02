# 微信好友榜授权、同步与真机验收

## 本次核查结论

基于 main a16b431c1fad22c10b63d542665e3dfe57b2e082。
原流程先显示好友榜并读云，再异步authorize；读请求可能在授权完成前失败。
每次进入都重复authorize，不读取getSetting；openSetting成功回调忽略authSetting，即使仍拒绝也刷新。
开放数据域的读取/写入fail不接收错误对象，全部压成同一文案；主域只发postMessage却给出笼统的同步提示。
因此，仅凭旧版三条提示无法断言手机实际是权限、网络、隐私配置还是云存储失败。

修复：
- FriendAccess统一getSetting、隐私同意、首次authorize和主动openSetting；拒绝后不反复弹authorize，不自动打开设置。
- 主域授权完成前不发show/refresh读请求；刷新重新检查状态，后台返回也重新检查。过期界面或过期检查回调不重新打开好友榜。
- 开放数据域保留callback接口，区分无有效记录、权限拒绝、隐私未同意、网络/超时、能力缺失和其他错误。未知错误不猜成“用户拒绝”。
- socialCall兼容同步异常、无回调超时和迟到/重复回调。授权弹窗及设置留出120秒等待，数据请求15秒；超时不视为成功，玩家可主动重试。
- 主域只表示“已发送最佳成绩”；开放域在getUserCloudStorage确认旧分或setUserCloudStorage真实success后才显示已保存。fail保留候选、明确重试，不降低旧分、不盲写。
- 仅从已登录服务端个人有效best同步，不接收本局任意分数。全球榜校验和排序不变。
- 诊断日志包含API、实际errCode、经过裁剪和凭据脱敏的errMsg、模式；不输出原始响应、好友名单/openid、KV值、Cookie或Token。
- 日志环境标识区分devtools与其他设备；unknown不会冒充真机。

## Key、入口和通信核查

game.json仍是openDataContext: open-data，构建入口仍是dist/open-data/index.js，不调整既有构建配置。
主域通过OpenDataContext.postMessage向开放域发show/hide/scroll/sync-best；开放域独立读好友并绘制sharedCanvas。
不新增非官方回传通道，不把好友身份上传应用服务器。微信的postMessage不是云存储成功回执。

Key规则不变：
- 闯关：cloudKey('campaign')，现有qqcj_campaign_ + 原配置规则标签。
- 无尽：永久复用qqcj_endless_endless-1.3.0-3l-sink-v4；cloudReadKeys同时读取现有历史键，合并取最高分。
- 两模式读取/写入均使用同一Protocol.ts的cloudKey/cloudReadKeys。不删Key、不重置任何记录。
- 最新main好友榜入口当前展示无尽榜，本次保留该产品行为；闯关同步及开放域能力仍保留并按模式测试。

## 官方规范核对及证据范围

2026-12-02尝试访问微信文档页，检索工具无法直接读取页面正文；对照微信官方维护的minigame-api-typings中接口注释核查，未将第三方博客当规范。
- [官方接口类型及文档链接](https://github.com/wechat-miniprogram/minigame-api-typings/blob/master/types/wx/lib.wx.api.d.ts)：AuthSetting、getFriendCloudStorage、openSetting、requirePrivacyAuthorize、OpenDataContext、setUserCloudStorage。
- [朋友数据读取](https://developers.weixin.qq.com/minigame/dev/api/open-api/data/wx.getFriendCloudStorage.html)：需要朋友信息权限且仅开放域可调用；新添加好友可能有约2小时延迟。
- [授权设置](https://developers.weixin.qq.com/minigame/dev/api/open-api/setting/wx.openSetting.html)：必须用户点击触发，返回authSetting；只列曾请求过的权限。
- [隐私授权](https://developers.weixin.qq.com/minigame/dev/api/open-api/privacy/wx.requirePrivacyAuthorize.html)：使用平台隐私流程，不模拟同意。
- [云写入](https://developers.weixin.qq.com/minigame/dev/api/open-api/data/wx.setUserCloudStorage.html)：沿用现有KV，注意每用户128对、每项key+value不超过1024字节、key不超过128字节。

## 微信公众平台手动检查清单

1. 使用本项目真实小游戏AppID构建；开发者工具游客身份不代表可用真实关系链。
2. 在当前后台的用户隐私保护指引中如实声明实际调用涉及的微信朋友关系/托管数据用途及资料处理；按后台提示补全并审核。不把game.json任意加permission字段当成完成隐私声明。
3. 检查该AppID当前可用接口权限及后台任何关系链/隐私审核提醒；若主体/类目/基础库限制了能力，按平台要求申请，不能由客户端绕过。代码不能保证后台已开通，不凭空假设存在某个“好友榜总开关”。
4. 保持既有HTTPS request合法域名ball.gmgnclaw.com和微信登录后台一致。微信云托管接口不是应用自建/api/，不可用修改Nginx或域名白名单替代微信权限。
5. 核对本次完整构建的game.json与open-data/index.js，并正确导入wechat-game/dist；不要混用旧主域/新开放域。
6. 用户此前拒绝后，需要本人点击好友榜“授权设置”开启朋友信息权限；拒绝不影响全球榜或游玩。若从未请求过权限且设置里无条目，先点击刷新进行正常首次授权。

## 测试状态：阻塞，未宣称通过

本轮Cloud环境启动失败：failed to query executor configuration capabilities；等待工具最终返回exec-server connection attempt failed / timed out recovering environment readiness。
没有可用终端，无法执行npm、Vitest、构建、Chromium或微信开发者工具。新增测试和夹具仅做静态复核，草稿PR不可据此发布。

恢复开发环境后：
```sh
npm ci
npm ci --prefix server
npm run typecheck
npm test -- tests/wechat-friend-access.test.ts tests/wechat-social.test.ts
npm test
npm run typecheck --prefix server
npm test --prefix server
npm run build
npm run build --prefix server
npm run test:wechat
npm run test:minigame
npm run test:browser:wechat
node tests/browser-wechat-social.mjs
npm run test:deploy
```

完成上述检查后，才用本机已有真实AppID配置执行npm run release:wechat。开发者工具导入wechat-game/dist，未经用户确认不上传/发布/撤回审核。

## 安卓 / iPhone真机验收

- 同一真实AppID，两个有同玩关系的微信账号；至少一方有服务器验证通过且已提交的真实分数，不造分。
- 首次同意、首次拒绝、再次进入不反复弹窗、点击授权设置重新同意、设置返回仍拒绝。
- 开放域读请求只在同意后发生；拒绝或断网可回全球榜、继续游戏。
- 空榜提示不等于拒绝；新朋友的数据延迟不能当接口失败。模拟器好友夹具不能证明此项。
- 真机分别断网读取和同步；日志保留API/errCode/errMsg，不含原始好友/身份数据。
- 提交有效分数，确认开放域setUserCloudStorage.success、另一真实好友刷新可见；较低分不覆盖最高分。
- 后台/前台、重试、快速连续点击和更改权限后返回均正常；皮肤、碎片、历史成绩不变。
- 客户端微信云写入不是服务端级防作弊证明；本次仍限制正常入口为已验证best，正式有效成绩以现有全球榜为准。
