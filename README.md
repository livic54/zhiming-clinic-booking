# 智明中医诊疗中心 · 预约与 CRM 系统

香港单人中医诊所的全栈预约系统：双语（中/EN）网页预约 + AI 对话助手 + 职员 CRM 后台 + 就诊提醒。

线上地址：https://zhiming-clinic-booking.lhang4950.workers.dev

## 功能

**病人端（`/`）**
- 服务价目展示（后台可维护，中英双语）
- 可视化时段表：选项目 → 选日期 → 点空闲时段 → 填姓名电话完成预约（不经 AI，零延迟）
- AI 预约助手：对话式预约/改期/取消/询价；明确拒答医疗问题；报价与档期实时查库
- 中英界面切换

**职员端（`/admin`，账号密码登录）**
- 总览：今日预约、本月收入、爽约率、客户数
- 日历：月视图看每日预约，点日期操作状态
- 预约管理：筛选、状态流转、手动录单
- 客户 CRM：按电话自动建档、备注、历史
- 服务与收费：项目 CRUD、上下架
- 短信提醒：就诊前 24h 自动排程（Cloudflare Cron 每 15 分钟扫描）；未配置短信商时支持「本机 WhatsApp / 短信」一键发送；可配置 Twilio 自动发送

## 技术

React 19 + TypeScript + Vite + Tailwind + shadcn/ui · Hono + tRPC + Drizzle ORM · Cloudflare Workers + Workers Static Assets + D1（SQLite）+ Cron Triggers · AI 直连 Moonshot API（kimi-k3，OpenAI 兼容）· PWA

## Cloudflare 部署（当前生产环境）

```bash
npm install
npm run build                 # 构建前端到 dist/public
npm run db:migrate:remote     # 对远端 D1 执行 migrations/
npm run cf:deploy             # wrangler deploy
```

- 配置在 `wrangler.toml`：D1 绑定 `DB`、静态资源 `dist/public`、Cron `*/15 * * * *`
- 密钥（勿提交）：`wrangler secret put APP_SECRET`、`wrangler secret put MOONSHOT_API_KEY`
- 可选：`MOONSHOT_MODEL`（默认 `kimi-k3`）、`TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM`（自动短信）

## 本地开发

```bash
npm install
cp .env.example .dev.vars     # 填入 APP_SECRET 与 MOONSHOT_API_KEY
npm run db:migrate:local      # 本地 D1
npm run cf:dev                # wrangler dev，前后端一体
```

## 配置

- 诊所名称/地址/电话/营业时间：`api/lib/clinic.ts` 的 `ClinicInfo`（**占位内容请替换**）
- 职员默认账号 `admin / zhiming2026`（**首次登录后请立即修改**）

## 安全说明

- 密码 PBKDF2-SHA256（100k 迭代）加盐哈希存储；密钥仅存服务端 / Cloudflare Secrets
- AI 助手不接触医疗建议；症状仅作备注
- 预约收集电话时已含短信提醒同意声明（PDPO）
