# 真机联网与成绩提交诊断

基线main：40074e9f6e3bf70c3712d4d4070ae09a16ab5a0e。独立于首页卡片PR #108。

## 已证实的代码缺陷 / 尚未确认的真机原因

1. 原Api.ts丢弃wx.request.fail、wx.login.fail的errMsg及errCode，全部变成模糊网络错误。合法域名、DNS、TLS、超时、服务端登录配置等无法辨认。
2. 普通请求与验证统一6秒；ChallengeSync外层10秒又提前截断。只增加wx.request超时不能解决慢验证。
3. officialConsent把requirePrivacyAuthorize的所有fail都变成refused并永久保存NET_KEY=off；平台/网络错误可能使新手机持续单机。
4. Api的任一旧请求401都会清空凭据；并发旧401可能擦掉刚续登的新会话。
5. 原微信先启动物理再异步health/创建挑战，服务器verifier的durationMs只能比wallMs多2000ms；弱网建连延迟会缩短服务器记录时间，可能误拒合法局。本次不放宽这项安全检查。\n6. 一般上传有批次/幂等键保护，但并发submit仍可能多次发相同验证请求。UI把quarantined也标成“已上榜”，容易混淆已提交待复核与网络故障。

以上是仓库可复核的缺陷，不等于已确认复现手机的实际根因。必须用修复日志及双账号真机验证确认。
本轮公开站点/health通过检索工具无法读取，不能因此判断网站宕机、证书过期或服务未运行。没有SSH连接，也未读取生产环境变量、Nginx或密钥。

## 修改行为

- TransportDiagnostics保留经过脱敏的真实errMsg、原errCode及阶段；分类DOMAIN/DNS/TLS/TIMEOUT/OFFLINE/LOGIN/PRIVACY/TRANSPORT。未知失败不猜成断网。
- HTTP错误保留status/code/服务端安全message；503、401、422分别指向服务、身份、成绩验证，不伪装为设备断网。
- 日志只含host、去掉查询和挑战ID的阶段、公开AppID/envVersion/SDK/platform及安全错误字段。不打印请求/响应对象、headers、登录code、Token、openid、Cookie或AppSecret。
- wx.request普通15000ms，/challenges/:id/submit验证60000ms。game.json默认15000ms。原生请求不回调时加1000ms守卫并尝试abort，忽略迟到/重复回调。
- wx.login本地15000ms及不回调保护；App完整登录预算35000ms，涵盖本地code及后端换码，不与原来15秒总计时竞争。隐私弹窗仍采用既有30秒预算。
- ChallengeSync支持可选传输层外层预算（WeChat普通65秒/验证110秒，包含可能的登录/身份预检）；原生请求仍在15/60秒失败。Web默认10秒守卫不变。
- 微信首次发射前await原健康/协议能力检查及原挑战创建；网络等待期间保持ready，不推进物理。复用同一ChallengeSync准备与observe，首发后不重复建挑战，不给单机旧局补建凭证。\n- 首次建挑战之前，剩余会话不足6小时5分时先续登；原服务端挑战最长6小时，避免普通长局跨越30天令牌到期边界。服务端仍决定真实有效期及身份。
- 401只对安全身份GET续登一次；写请求不在新会话下自动重放。迟到的旧401不会清除新凭据。新登录继续由服务端稳定微信身份映射，不以昵称找回，不新建重复玩家。
- 隐私只有明确user deny/disagree等拒绝才记住off；未知平台/网络失败不保存永久单机，保留具体原因供设置重试。没有绕过授权。
- 上传失败保留原journal、challenge ID、未确认batch/sequence和同一idempotencyKey；并发submit合并为一个请求，失败后可再次提交同一记录；不改回放、计分及奖品发放逻辑。
- 新玩家资料选择期间若重开，旧提交停止，不把旧回调接到新局。提交失败恢复重试状态；待复核不再显示已上榜。
- 不新增数据库表、不改全球榜、玩家映射、云存档、碎片或皮肤。

## 重试的安全边界

有原始有效服务器挑战、会话未失效、日志完整的局：临时断网/响应丢失可在本结算页重试；仍由服务器验证，重复提交返回原结果。

没有建立挑战的纯单机局：不能在结算时新建挑战补传。设置中稍后登录成功只适用于后续新局，不改变本局资格。
401/404/410或服务器撤销的挑战：不能把旧记录移到新身份/新挑战；按原安全规则停止。近过期预刷新避免常规到期问题，但不绕过撤销或过期。
未提交记录目前保留于本局内存；关闭小游戏/重新挑战后不承诺恢复，不声称已有跨重启待提交队列。

已受旧错误影响且NET_KEY=v2已记为off的手机：不能猜测那是用户选择还是平台故障，因此不擅自重置。请用户到设置主动打开“联网与云存档”，完成真实隐私同意，再开新局。
只删除/续登专用会话凭据，不清空本地缓存，不删除存档或玩家资料。

## 正式配置核查（人工操作，未替用户执行）

1. 微信公众平台：request合法域名配置为 https://ball.gmgnclaw.com，不含/api、中文句号、空格或IP。不依赖开发者工具“不校验合法域名/TLS/HTTPS证书”。
2. 真机控制台[微信连接环境]中的公开appId应与后台该小游戏、构建project.config.json和服务器WECHAT_APP_ID一致。WECHAT_APP_SECRET只留服务器，禁止贴到日志/前端/聊天。
3. 源码正式apiBase默认是 https://ball.gmgnclaw.com/api；build.mjs正式模式要求HTTPS和真实AppID，禁止用游客值或development=true伪装正式包。
4. 在构建机器检查公开元数据：
   node -e "const fs=require('fs');const p=JSON.parse(fs.readFileSync('wechat-game/dist/project.config.json'));const b=JSON.parse(fs.readFileSync('wechat-game/dist/build-info.json'));console.log({appid:p.appid,apiBase:b.apiBase,development:b.development,rulesVersion:b.rulesVersion,endlessRulesVersion:b.endlessRulesVersion})"
5. 核对微信隐私指引发布/审核状态；不能把权限接口fail等同用户拒绝。使用官方流程，不关闭隐私校验。
6. 服务端productionWechat已有AppID/Secret格式检查及40013/40029/40125/40163等安全错误提示；普通API没有开发者账号白名单。开发/体验版本的平台访问资格与正式已发布版本不同，不应混为HTTP接口权限。
7. 源码当前闯关规则1.11.0-arcade-3l-12lv-patterns-v9、无尽endless-1.10.0-1l-exit-v11。通过生产health的supportedRulesVersions/协议/能力核对，不能假设服务器已是同一版本。本次不升级rulesVersion，也不关闭验证器。

管理员在自己的终端可做只读检查（不要公开粘贴密钥或原始敏感日志）：
```sh
curl --fail --show-error --max-time 15 -I https://ball.gmgnclaw.com/
curl --fail --show-error --max-time 15 https://ball.gmgnclaw.com/api/health
curl --fail --show-error --max-time 15 'https://ball.gmgnclaw.com/api/leaderboard?board=endless&limit=1'
openssl s_client -connect ball.gmgnclaw.com:443 -servername ball.gmgnclaw.com -verify_return_error </dev/null
sudo nginx -t
sudo systemctl show qiulegeqiu-api.service -p ActiveState -p SubState -p ExecMainStatus --no-pager
```
Nginx应保留同域/api代理及有效完整HTTPS链；本任务未修改配置、重载服务或操作其他网站。后端换码源代码仍有5秒访问微信的超时；若其503日志命中，应在隔离环境测量服务器到微信的连通性，不把它误诊为手机断网。

## 验证状态（禁止当作真机通过）

Cloud环境启动失败：failed to query executor configuration capabilities；等待工具最终返回exec-server connection attempt failed / timed out recovering environment readiness。
因此本轮未执行tsc、Vitest、前后端/微信构建、浏览器兼容、真实API提交或双账号真机验收。新增测试已提交，草稿PR必须在恢复环境后跑完才能发布。

已做工具V8局部检查：仅擦除TS类型后执行实际Api/诊断逻辑，6种网络错误分类、消息脱敏、并发登录去重、15/60秒选择、隐私明确拒绝分类通过；另检查了迟到401不擦新凭据、写入不自动重放、新挑战前近过期续登及日志不含凭据。这不是完整TypeScript编译或微信运行环境测试。

恢复环境后：
```sh
npm ci
npm ci --prefix server
npm run typecheck
npm run typecheck:wechat
npm test -- tests/wechat-network-reliability.test.ts tests/wechat-submit-retry.test.ts tests/online-consent.test.ts tests/minigame.test.ts tests/api-errors.test.ts
npm test
npm run typecheck --prefix server
npm test --prefix server
npm run build
npm run build --prefix server
npm run test:wechat
npm run test:minigame
npm run test:browser:wechat
npm run test:deploy
# 本机已配置真实AppID后，仅生成候选包，不上传：
npm run release:wechat
```
服务端既有微信换码/稳定身份/真实日志回放/伪分拒绝测试继续执行，不因本次客户端修复删掉或跳过。

## 双账号真机验收矩阵

至少A/B两个不同真实微信账号，在安卓/iPhone分别按可用设备执行并记录微信/SDK/包版本。不得以wxFixture或模拟器结果代替：
- 新用户首次进入 → 同意隐私 → 真正wx.login/code2session成功 → 稳定player ID，不重复注册。
- 拒绝隐私仍可单机；平台/网络失败不被永久记成用户拒绝；设置重新开启后新局可联网。
- 全球榜读取，闯关真实成绩提交，无尽真实成绩提交。未制造虚假正式玩家/成绩。
- Wi-Fi、移动网络，关闭调试模式及全部域名/TLS豁免后均正常。
- 已建立挑战时断网 → 记录保留且显示准确错误 → 恢复网络重试 → 仅一条成绩、不重复奖励。
- 近到期会话在隔离测试环境验证预刷新；401安全GET仅续登一次，旧写入不跨会话冒领。
- 待复核明确显示待复核；非法成绩仍422/隔离，不被显示为网络错误或已上榜。
- 开局登录失败的单机局明确说明不能补传；后续登录不会伪造本局资格。
- 原历史榜、皮肤、碎片和云存档在前后端异常及更新后保留。

没有这份真机记录，不能宣称故障已解决。此PR只交付代码修复和诊断能力，不自动合并、部署、上传微信或撤回审核。
