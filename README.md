# 智明中医诊疗中心 · 预约与 CRM 系统

香港单人中医诊所的全栈预约系统：双语（中/EN）网页预约 + AI 对话助手 + 职员 CRM 后台 + 就诊提醒。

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
- 短信提醒：就诊前 24h 自动排程；未配置短信商时支持「本机 WhatsApp / 短信」一键发送；可配置 Twilio 自动发送

## 技术

React 19 + TypeScript + Vite + Tailwind + shadcn/ui · Hono + tRPC + Drizzle ORM + MySQL · AI 通过平台网关调用（服务端）· PWA

## 运行

```bash
npm install
npm run db:push        # 同步数据库 schema
npx tsx db/seed.ts     # 灌入示例服务与职员账号（admin / zhiming2026，请立即修改）
npm run dev            # http://localhost:3000
npm run build && npm start   # 生产
```

## 配置

- 诊所名称/地址/电话/营业时间：`api/lib/clinic.ts` 的 `ClinicInfo`
- Twilio 自动短信（可选）：环境变量 `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM`
- 数据库连接：`.env` 的 `DATABASE_URL`（平台注入，勿提交）

## 安全说明

- 密码 scrypt 加盐哈希存储；密钥仅存服务端
- AI 助手不接触医疗建议；症状仅作备注
- 预约收集电话时已含短信提醒同意声明（PDPO）
