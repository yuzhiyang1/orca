# Orca 团队协作试用版

Windows 局域网模式只需一台电脑运行团队服务和 PostgreSQL。每位成员都可以把自己电脑上的 Orca Bot 共享到同一个群。Bot 在各自电脑上使用本机工作区、工具和模型账号执行任务。无需登录 Orca Cloud。单机脚本和第 1 至 4 节的手动部署仍使用本机执行器。

团队环境沿用 Orca 原生 Bots 菜单、共享确认、群成员选择器、房间标签页、消息渲染和输入框。局域网共享面向整个团队，成员身份、消息、任务分发由自建服务管理，不使用 Orca Cloud 的邮件邀请或设备配对。群里可用 `@everyone` 让全部已共享 Bot 回复。群主点击群顶部的成员数可增删成员，新成员能读历史记录。选择「本机」仍可创建原有本地群。团队消息当前仅支持文字，文件、工具审批和模型设置留在执行机。

**仅在隔离的可信测试网络试用。** 本版没有账号认证。Windows 局域网脚本按临时邀请限制外部成员。手动部署和本机接口只检查成员 ID，能连上这些接口的程序可以冒用成员或维护人的 ID。禁止将 8787 或 8788 暴露到公网。私聊只在应用层按成员分开，执行机、数据库和模型服务仍可接触消息。真实 Bot 可能读取工作区、调用工具和消耗额度，请使用专门的低权限账号、测试仓库和只读 Bot。

## Windows 一键试用

适用于 Windows x64。先安装 Git、带 npm 的 Node.js x64 24.16.0 或更高的 24.x 版本、Python 3，以及 Visual Studio Build Tools 的「使用 C++ 的桌面开发」工作负载（含 Windows SDK）。建议使用普通用户和短路径，例如 `C:\src`。可保留已安装的官方 Orca。无需 Docker、全局 pnpm、系统 PostgreSQL 或打包 exe。

```powershell
git clone -c core.longpaths=true --depth 1 --branch main https://github.com/yuzhiyang1/orca.git orca-team
Set-Location orca-team
```

两台电脑各克隆一份。如果已经有这份 Fork，请先保存本地修改，切换到最新的 `main`。双击下表中的脚本即可，**无需同时执行第 1 至 4 节的手动部署命令**。首次安装会下载本地 pnpm、Electron 和相关依赖并编译原生模块。使用期间保留启动窗口，正常退出开发版会关闭相应进程，必要时按 Ctrl+C。

| 场景 | 脚本 | 作用 |
| --- | --- | --- |
| 你作为主机 | [Start-Team-Host.cmd](../../Start-Team-Host.cmd) | 启动 PostgreSQL 17、团队服务、执行器和小陈的维护人窗口，显示同事邀请 |
| 同事加入 | [Start-Team-Client.cmd](../../Start-Team-Client.cmd) | 只安装桌面端依赖，粘贴邀请后启动同事端和本机 Bot 执行器 |
| 个人试用 | [Start-Orca-Team.cmd](../../Start-Orca-Team.cmd) | 仅在本机运行，使用独立的单机聊天记录 |

### 两台 Windows 电脑一起试

1. **主机**双击 `cloud\Start-Team-Host.cmd`。若发现多个内网 IPv4 地址，按序号选择同事能访问的网卡。仅支持 `10.x.x.x`、`172.16.x.x` 至 `172.31.x.x` 和 `192.168.x.x`。请先退出单机测试版，已安装的官方 Orca 可以继续使用。
2. 等待显示「小王」和「小李」两条邀请。把**小王下面的整行邀请**私下发给一位同事，保留 `#` 后的内容。第二位同事可用小李的邀请。同一邀请代表同一测试身份。启动日志滚动后，在主机启动窗口按回车可重新显示。
3. **同事**双击 `cloud\Start-Team-Client.cmd`，按提示粘贴整行邀请并回车，不用浏览器打开。该电脑无需 PostgreSQL。只聊天或调用别人的 Bot 时也无需安装模型 CLI。连接或输入错误时可重新粘贴。主机每次重启会生成新邀请，同事需要退出旧客户端并重新加入。聊天记录保留。
4. 两人分别在 Bots 侧边栏的「团队」下打开「支付联调（模拟）」。主机先发一条普通消息「支付回调重复」，同事输入 `@`，从补全菜单先后选择「后端分析（模拟）」和「测试设计（模拟）」，再发「检查回调」。双方应看到两位成员的消息和两条独立的模拟回复。
5. 如果连不上，先确认主机仍在运行、所选网卡可达，且两端代码版本一致。可在同事的 PowerShell 中运行 `Test-NetConnection 192.168.1.100 -Port 8787`，把 IP 替换为邀请里的地址。脚本不会改防火墙。如需放行，仅在可信网络上允许同事的 IP 访问主机 TCP 8787。不要对外开放数据库 15439 或执行器 8788。

局域网邀请在主机本次运行期间有效，持有人可使用该成员身份发言、查看该成员的群聊并调用已共享的 Bot。外部接口拒绝维护人身份。局域网使用明文 HTTP，请勿在公共网络使用、公开邀请或发送敏感信息。两端都使用与正式版分离的 Orca 开发配置。每人使用不同邀请，固定使用自己的测试身份。执行器主动访问主机 8787，同事端无需开放入站端口。

### 把两台电脑上的 Bot 加进同一个群

1. **分别准备一个 Bot**。在各自的团队开发版进入「设置 → Bots」，启用 Bots 并新建一个测试 Bot。比如主机创建「后端专家」使用 Codex，同事创建「前端专家」使用 Claude Code。各自在本机登录自己的模型，选只读测试目录，先确认单独聊天能回复。也可以使用其他受 Orca 支持的 Bot。团队开发版不会导入已安装正式版的 Bot。
2. **各自确认共享**。在 Bots 侧边栏右键本机 Bot，选择「共享 → 共享到团队 → 确认共享」。只有选中的 Bot 才会向主机登记，其他本机 Bot 不上报。所有团队成员都可调用已共享的 Bot，会使用共享者的工具权限和额度。共享范围包括团队私聊及其他群聊。
3. **创建群聊**。等待目录刷新（约 4 秒）。任一方在 Bots 旁点「+ → 新建群聊」，保持「团队」模式，填群名，勾选另一位同事和两个 Bot，例如「后端专家 · 小陈」「前端专家 · 小王」，再点「创建」。也可由群主将两个 Bot 加入已有群。Bot 名称后缀是共享者。
4. **一起测试**。在原生聊天标签页输入 `@` 分别选择两个 Bot并发送「请从各自仓库分析支付回调字段」。两个 Bot 分别在自己的电脑执行，双方都应看到两条回复。它们收到的是同一条请求。若要让前端专家参考后端专家的结论，等第一条结论出现后回复该消息，单独 `@` 前端专家再提问。Bot 不会互相自动触发。
5. **停止共享**。分享人右键自己的 Bot，选择「共享 → 撤下 → 确认撤下」。该 Bot 的排队任务会取消，已领取的任务仍可能完成。关闭应用前建议先撤下并等待任务结束。重启桌面后要重新确认共享，原群和消息保留。若同事端立即重启，旧实例可能需约 30 秒才释放，请稍后再共享。

升级前请先等待在途任务结束。新版局域网脚本不再读取 `lan\bot-ids.txt`，旧版主机发布的真实 Bot 需要重新共享并由群主重新加入原群。此后，同一成员重新共享同一个本机 Bot 会保留其群内身份。模型凭据无需发给同事。群消息和 Bot 回复会保存在主机，相关上下文会发送给被点选的 Bot 及其模型服务。

**可选的双 Bot 验收**。若已在线共享一个 Codex Bot 和一个 Claude Code Bot，在主机仓库根目录另开 PowerShell 执行以下命令。会创建新群并发起真实模型请求，消耗各自的模型额度。判定规则见第 5 节。

```powershell
$env:ORCA_TEAM_URL='http://127.0.0.1:8787'
$env:ORCA_TEAM_MEMBER_ID='11111111-1111-4111-8111-111111111111'
$env:ORCA_TEAM_PEER_ID='22222222-2222-4222-8222-222222222222'
node --import tsx .\cloud\apps\team\scripts\verify-live.cjs
```

### 单机试用

双击 `cloud\Start-Orca-Team.cmd`。主机和单机模式都会创建三名测试成员和两个模拟 Agent。模拟 Agent 不调用模型。已经撤下的模拟 Agent 不会因重启重新发布。

仅单机模式需要用以下名单启用真实 Bot。先在团队开发版创建 Bot，另开 PowerShell 在仓库根目录执行以下命令。

```powershell
.\out\bin\orca-dev.cmd bot list
notepad "$env:LOCALAPPDATA\OrcaTeam\bot-ids.txt"
```

文本文件每行填一个本地 Bot ID，不要填账号、密钥或名称。保存后退出团队开发版，等待启动窗口关闭，再次双击启动。在 Bots 侧边栏的「团队」下手动发布所选 Bot。要停用真实 Bot，先在目录撤下它们，再清空 `bot-ids.txt` 并重启。

### 隔离与排查

- 单机和主机共用 `%APPDATA%\orca-dev-team`，同事端用 `%APPDATA%\orca-dev-team-client-2` 或 `-3` 结尾的配置目录，不会从正式版导入配置或覆盖正式版安装。Codex、Claude Code 仍可读到同一 Windows 账号下的 CLI 登录状态。请使用专门的测试项目，避免两边同时修改同一份代码。
- 单机数据库保存在 `%LOCALAPPDATA%\OrcaTeam\pg17`，局域网数据库保存在 `%LOCALAPPDATA%\OrcaTeam\lan\pg17`，内含本机随机密码和聊天数据，请勿上传。不会使用手动部署的数据库连接串。启动失败可查看该目录的 `postgres.log`。
- 主机额外监听所选内网 IP 的 TCP 8787。团队服务、执行器接口、数据库分别使用本机 `127.0.0.1` 的 `8787`、`8788`、`15439`。若端口冲突，脚本会中止。请先检查自己启动的旧测试进程，无需停止正式版。
- 若依赖安装失败，请看窗口内第一条报错，检查 npm 源和 Electron 下载、Python 与 C++ 工具链。修复后再次双击。若需重新执行依赖安装，可在退出后删除仓库里的 `.tmp\team-windows-install` 标记（同事端为 `.tmp\team-windows-client-install`）。不要删除数据库目录。

## 1. 准备环境

以下命令适用于 PowerShell，每个新终端从仓库根目录开始。使用 Node.js 24.16+ 的 24.x 版本和 pnpm 12.18.0。开发桌面端还需 Bun、Python 和 C++ 工具链，详见 [Orca 开发环境](../../../docs/development.md)。准备一个空的 PostgreSQL 数据库，连接账号要能创建 schema。

```powershell
git switch main
pnpm install --frozen-lockfile
pnpm -C cloud install --frozen-lockfile
```

桌面机只需根目录依赖。服务和模拟执行器使用 `cloud` 工作区依赖，请保留完整仓库目录结构。

## 2. 启动独立服务

在服务机的第一个终端中替换数据库连接信息。首次运行自动创建 `orca_team` schema。成员清单每次启动生效，清单中至少保留一名维护人。示例 ID 可直接用于本地试验，正式试用时可用 `[guid]::NewGuid()` 为每人各生成一次并持久保存。

```powershell
$env:TEAM_DATABASE_URL='postgresql://USER:PASSWORD@127.0.0.1:5432/orca_team_pilot'
$env:TEAM_MEMBERS='[{"actorId":"11111111-1111-4111-8111-111111111111","displayName":"小陈","maintainer":true},{"actorId":"22222222-2222-4222-8222-222222222222","displayName":"小王"},{"actorId":"33333333-3333-4333-8333-333333333333","displayName":"小李"}]'
pnpm -C cloud --filter @orca-cloud/team start
```

默认仅本机可访问。跨机试用时，在启动前将 `TEAM_BIND` 设为这台机器的内网 IP，防火墙仅允许试用机器连接 TCP 8787。客户端 URL 也要使用该地址。执行器接口固定监听 `127.0.0.1:8788`，不做端口转发。不要把数据库连接或密钥写入仓库，也不要在带数据库凭据的终端里启动 Bot。

## 3. 先用模拟 Agent 验证

服务机第二个终端执行以下命令。两个模拟 Agent 只回显请求摘要和收到的上下文条数，不调用模型。

```powershell
pnpm -C cloud --filter @orca-cloud/team demo
```

每位同事在各自电脑的仓库根目录启动桌面端，分别填自己的 ID。下面以维护人为例。若要在同一台电脑同时启动多份开发版，请按开发文档使用不同的 Git worktree 和桌面配置目录。

```powershell
$env:ORCA_TEAM_URL='http://127.0.0.1:8787'
$env:ORCA_TEAM_MEMBER_ID='11111111-1111-4111-8111-111111111111'
pnpm dev
```

1. 维护人打开Bots 侧边栏的「团队」，将「后端分析（模拟）」和「测试设计（模拟）」共享到团队。目录每 4 秒刷新一次。
2. 点击 Bots 旁的「+ → 新建群聊」，输入「支付联调」，选上两名同事和两个 Agent。其他两名成员在 Bots 侧边栏打开该群。
3. 小李发送「沙箱复现，网关重试」。这条普通消息只同步给群成员，不派发任务。
4. 小王在原生输入框中使用 `@` 依次选择两个 Agent，确认显示「将触发 2 个 Agent」，再发送「检查回调幂等和测试用例」。三个客户端应各看到两条人类发言和两条独立回复。没有 `@` 的普通消息不会触发 Agent，Agent 的回复也不会触发下一轮。
5. 从第一条消息进入「子讨论」，单独 `@` 测试 Agent 追问。然后点击侧边栏团队列表中的 Bot 打开私聊直接发送消息，其他成员的会话列表应看不到这段私聊。
6. 由群主点击成员数量增减成员。新成员可见完整群历史。撤下 Agent 会取消其未领取的排队任务，已领取的仍可完成。

## 4. 切换到真实 Orca Bot

先在目录撤下模拟 Agent，在模拟执行器终端按 Ctrl+C。服务保持运行。用与后续执行相同的 Orca 开发配置启用 Bots，创建两个专用 Bot，逐个确认本机能正常对话。可用连接到该实例的 `orca bot list` 查看 Bot ID。先关闭该执行机的桌面实例，再从新终端启动。

```powershell
$env:ORCA_TEAM_HOST_ID='pilot-runner-01'
$env:ORCA_TEAM_BOT_IDS='REPLACE_WITH_FIRST_BOT_ID,REPLACE_WITH_SECOND_BOT_ID'
$env:ORCA_TEAM_URL='http://127.0.0.1:8787'
$env:ORCA_TEAM_MEMBER_ID='11111111-1111-4111-8111-111111111111'
pnpm dev
```

仅执行机设置 `ORCA_TEAM_HOST_ID` 和 `ORCA_TEAM_BOT_IDS`。主机 ID 保持稳定，Bot 白名单以逗号分隔。不要同时运行两个同名执行实例。更换主机进程后，旧实例的在线标记最多保留约 30 秒。真实 Bot 需重新发布并加入群聊，再重复上面的验收步骤。模型配置和工具权限由执行机承担。

## 5. Codex 和 Claude Code 联调

在运行 Bot 的同一台机器、同一系统账号下执行。两种验收都会发起真实模型请求，按各自账号计费或占用额度。建议使用测试成员和只读 Bot，避免使用包含业务数据的工作区。密钥、登录码、授权链接和配置文件都保留在本机。

```powershell
codex --version
codex login status
claude --version
claude auth status
```

若有一方未登录，在该终端执行 `codex login` 或 `claude auth login`，再检查状态。桌面程序启动后才修改的环境变量需要重启才能生效。

### 已发布两个 Orca Bot 时，运行桌面执行器验收

按第 2 和第 4 节启动团队服务及执行机。升级旧版时两者都需重启。分别发布一个以 Codex 为运行时、一个以 Claude Code 为运行时的 Bot，确认团队目录里能看到 `codex` 和 `claude` 标识。仅改显示名不会改变运行时。使用第 2 节的两个示例测试成员，在新终端运行以下命令。

```powershell
$env:ORCA_TEAM_URL='http://127.0.0.1:8787'
$env:ORCA_TEAM_MEMBER_ID='11111111-1111-4111-8111-111111111111'
$env:ORCA_TEAM_PEER_ID='22222222-2222-4222-8222-222222222222'
pnpm -C cloud --filter @orca-cloud/team verify:live
```

同类 Bot 超过一个时，分别设置 `TEAM_CODEX_ACTOR_ID` 和 `TEAM_CLAUDE_ACTOR_ID`，使用目录显示的六位 ID 或完整团队 Agent UUID。脚本只选择已发布且在线的 Bot，不会代你发布。脚本会以指定的两个测试成员身份新建一个保留历史的群，真实运行经过 Orca 的后台会话和回复日志。在 Bots 侧边栏打开群聊可以检查回复。两个成员由脚本分别调用接口，无需两个人同时操作桌面。

### 只安装了两款 CLI 时，运行隔离验收

先完成第 1 节的依赖安装。准备一个全新的空 PostgreSQL 测试库，确保本机 8787 和 8788 空闲，关掉本机其他团队服务及执行器。替换连接信息后执行以下命令。

```powershell
$env:TEAM_TEST_DATABASE_URL='postgresql://USER:PASSWORD@127.0.0.1:5432/orca_live_disposable'
pnpm -C cloud --filter @orca-cloud/team verify:cli
```

此命令在本机临时启动团队 API、执行器和两名测试成员，使用公共的提示词、任务领取和回帖逻辑，直接调用 `codex exec` 与 `claude -p`。它不会启动 Electron 或创建桌面 Bot。测试只传递本轮随机校验码及固定指令，分别在空临时目录中执行。结束时关闭监听，数据库保留本次测试数据。为保护已有成员，若数据库已有 `orca_team` schema，脚本会拒绝运行。每次请换新测试库。

### 判定结果

1. 成员 A 发送一条包含随机校验码的普通消息，应产生零任务。
2. 成员 B 同时点选两个 Agent，重复提交同一消息以检查去重。应只生成两个任务，当前指令中不含校验码。
3. 两个 Agent 分别从群历史读出校验码并回帖。脚本检查两位成员收到相同的四条消息、两个任务与回复逐一对应，且没有触发下一轮。
4. 只有看到 `PASS Both members` 且进程退出码为 0 才算双 Agent 通过。`LOGIN_REQUIRED` 表示相应 CLI 需要登录，`CLI_NOT_INSTALLED` 表示无法在执行机找到命令。`UNEXPECTED_REPLY` 表示回复格式不符。超时或「待核对」时先核对原任务，重复执行会创建新群并可能再次消耗额度。

## 6. 行为与故障处理

- **没有入口**。核对 URL 和成员 UUID，重启桌面应用。URL 只填协议、主机和端口。未配置客户端变量时默认隐藏入口。
- **没有候选 Agent**。确认当前成员是维护人，服务与执行器同机，Bots 已启用，白名单填的是本地 Bot ID。普通成员只看到已共享的 Agent。
- **会话边界**。每个房间、子讨论、Agent、加入批次分别对应本机后台会话。每次最多附带 20 条、共 12,000 个字符的相关历史。Bot 的文件、工具和自身记忆仍可跨会话共享。单条消息上限 16,000 字符，长回复会截断。
- **任务等待**。同一会话按顺序执行，每台执行机最多同时处理两条任务。排队超过 15 分钟会失败。已领取的任务每 15 秒续约，60 秒未续约进入「待核对」。执行器等待结果的上限为 30 分钟。超时不会强制停止模型或工具。
- **待核对**。先查看执行机的 Orca 会话记录、工具执行状态和用户数据目录下的 `team-deliveries/pending/`（局域网版为 `team-deliveries/<工作区 ID>/pending/`）。优先让原执行器恢复并补交结果。系统不会自动重发可能已执行的指令。只有确认任务从未启动或已经停止后，才在团队服务主机本地调用下面的接口。操作会将任务标为失败，解除同一会话后续任务的阻塞，并记录说明。请勿用此接口尝试中止正在运行的任务。

```powershell
$runId='替换为待核对标签旁的任务 UUID'
$body=@{resolutionId=[guid]::NewGuid().ToString(); decision='verified_stopped'; note='已在执行机确认任务停止'} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8788/internal/v1/runs/$runId/resolve" -ContentType 'application/json; charset=utf-8' -Body $body
```

## 7. 开发验证

测试会写入成员、会话与任务，并停用清单外的成员。**每次都使用全新的临时测试数据库**。未设置连接串时数据库测试会跳过。

```powershell
$env:TEAM_TEST_DATABASE_URL='postgresql://USER:PASSWORD@127.0.0.1:5432/orca_team_disposable'
pnpm -C cloud --filter @orca-cloud/team typecheck
pnpm -C cloud --filter @orca-cloud/team test
```

服务路由在 [api.ts](src/api.ts)，数据表在 [schema.sql](src/schema.sql)，客户端和执行器在 [主进程模块](../../../src/main/team)，桌面入口在 [团队组件](../../../src/renderer/src/components/team)。服务使用 PostgreSQL 事务串行处理写入，适合小团队试用。
