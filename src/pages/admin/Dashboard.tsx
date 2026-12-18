import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { LOGIN_PATH } from "@/const";
import { trpc } from "@/providers/trpc";
import { hkDateStr } from "@/lib/hk";
import { CalendarDays, LogOut, Phone, Plus, StickyNote, Users } from "lucide-react";

const STATUS_LABEL: Record<string, string> = {
  booked: "已预约",
  confirmed: "已确认",
  completed: "已完成",
  no_show: "爽约",
  cancelled: "已取消",
};

function todayStr() {
  return hkDateStr(new Date());
}

export default function AdminDashboard() {
  const { user, isLoading, isAuthenticated, logout } = useAuth();

  if (isLoading) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">载入中…</div>;
  }
  if (!isAuthenticated) {
    window.location.href = LOGIN_PATH;
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <h1 className="text-lg font-semibold">智明中医诊疗中心 · 管理后台</h1>
          <div className="flex items-center gap-2">
            <ChangePasswordDialog />
            <span className="text-sm text-muted-foreground">{user?.name}</span>
            <Button variant="outline" size="sm" onClick={logout}>
              <LogOut className="mr-1 h-4 w-4" /> 登出
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Tabs defaultValue="overview">
          <TabsList className="mb-6">
            <TabsTrigger value="overview">总览</TabsTrigger>
            <TabsTrigger value="calendar">日历</TabsTrigger>
            <TabsTrigger value="bookings">预约管理</TabsTrigger>
            <TabsTrigger value="reminders">短信提醒</TabsTrigger>
            <TabsTrigger value="patients">客户 CRM</TabsTrigger>
            <TabsTrigger value="services">服务与收费</TabsTrigger>
          </TabsList>
          <TabsContent value="overview"><OverviewTab /></TabsContent>
          <TabsContent value="calendar"><CalendarTab /></TabsContent>
          <TabsContent value="bookings"><BookingsTab /></TabsContent>
          <TabsContent value="reminders"><RemindersTab /></TabsContent>
          <TabsContent value="patients"><PatientsTab /></TabsContent>
          <TabsContent value="services"><ServicesTab /></TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function ChangePasswordDialog() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");
  const mut = trpc.auth.staffChangePassword.useMutation();

  const submit = () => {
    setMsg("");
    if (next.length < 8) { setMsg("新密码至少 8 位"); return; }
    if (next !== confirm) { setMsg("两次输入的新密码不一致"); return; }
    mut.mutate(
      { current, next },
      {
        onSuccess: () => { setMsg("已更新"); setCurrent(""); setNext(""); setConfirm(""); setTimeout(() => setOpen(false), 800); },
        onError: (e) => setMsg(e.message || "修改失败"),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>修改密码</Button>
      <DialogContent>
        <DialogHeader><DialogTitle>修改密码</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div><Label>当前密码</Label><Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" /></div>
          <div><Label>新密码（至少 8 位）</Label><Input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" /></div>
          <div><Label>确认新密码</Label><Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" /></div>
          {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>关闭</Button>
          <Button onClick={submit} disabled={mut.isPending || !current || !next}>保存</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function OverviewTab() {
  const { data } = trpc.admin.stats.useQuery();
  if (!data) return null;
  const items = [
    { label: "今日预约", value: data.todayCount },
    { label: "本月预约", value: data.monthBookings },
    { label: "本月收入 (HK$)", value: data.monthRevenue.toLocaleString() },
    { label: "爽约率", value: `${data.noShowRate}%` },
    { label: "取消率", value: `${data.cancelRate}%` },
    { label: "客户总数", value: data.patientCount },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((it) => (
        <Card key={it.label}>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">{it.label}</CardTitle></CardHeader>
          <CardContent><div className="text-3xl font-bold">{it.value}</div></CardContent>
        </Card>
      ))}
    </div>
  );
}

const CAL_WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

function CalendarTab() {
  const now = hkDateStr(new Date());
  const [ym, setYm] = useState(now.slice(0, 7)); // YYYY-MM
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const [y, m] = ym.split("-").map(Number);
  const from = `${ym}-01`;
  const lastDay = new Date(y, m, 0).getDate();
  const to = `${ym}-${String(lastDay).padStart(2, "0")}`;

  const { data } = trpc.admin.bookings.useQuery({ from, to });
  const setStatusMut = trpc.admin.setStatus.useMutation();

  const byDate = useMemo(() => {
    const map: Record<string, typeof data> = {};
    for (const b of data ?? []) {
      (map[b.date] ??= []).push(b);
    }
    for (const k of Object.keys(map)) {
      map[k]!.sort((a, b) => a.time.localeCompare(b.time));
    }
    return map;
  }, [data]);

  const cells: ({ date: string; wd: number; inMonth: boolean } | null)[] = [];
  const firstWd = new Date(y, m - 1, 1).getDay();
  for (let i = 0; i < firstWd; i++) cells.push(null);
  for (let d = 1; d <= lastDay; d++) {
    cells.push({
      date: `${ym}-${String(d).padStart(2, "0")}`,
      wd: new Date(y, m - 1, d).getDay(),
      inMonth: true,
    });
  }

  const shiftMonth = (n: number) => {
    const d = new Date(y, m - 1 + n, 1);
    setYm(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };

  const todayStr = now;
  const dayBookings = selectedDay ? (byDate[selectedDay] ?? []) : [];

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => shiftMonth(-1)}>‹ 上月</Button>
          <span className="min-w-[110px] text-center text-lg font-semibold">{ym}</span>
          <Button variant="outline" size="sm" onClick={() => shiftMonth(1)}>下月 ›</Button>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setYm(todayStr.slice(0, 7))}>回到本月</Button>
      </div>

      <Card>
        <div className="grid grid-cols-7 border-b text-center text-xs text-muted-foreground">
          {CAL_WEEKDAYS.map((w) => (
            <div key={w} className="py-2">{w}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((c, i) =>
            c === null ? (
              <div key={`x${i}`} className="min-h-[92px] border-b border-r bg-muted/30" />
            ) : (
              <div
                key={c.date}
                className={`min-h-[92px] cursor-pointer border-b border-r p-1.5 transition-colors hover:bg-accent ${
                  c.date === todayStr ? "bg-accent/70" : ""
                }`}
                onClick={() => setSelectedDay(c.date)}
              >
                <div className={`text-xs font-medium ${c.date === todayStr ? "text-primary" : "text-muted-foreground"}`}>
                  {c.date.slice(8)} 日
                </div>
                <div className="mt-1 space-y-1">
                  {(byDate[c.date] ?? []).slice(0, 3).map((b) => (
                    <div
                      key={b.id}
                      className={`truncate rounded px-1.5 py-0.5 text-[11px] leading-tight ${
                        b.status === "cancelled"
                          ? "bg-gray-200 text-gray-500 line-through"
                          : b.status === "completed"
                            ? "bg-emerald-100 text-emerald-800"
                            : b.status === "no_show"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-primary/10 text-primary"
                      }`}
                    >
                      {b.time} {b.patientName}
                    </div>
                  ))}
                  {(byDate[c.date]?.length ?? 0) > 3 && (
                    <div className="text-[11px] text-muted-foreground">+{(byDate[c.date]!.length - 3)} 更多</div>
                  )}
                </div>
              </div>
            ),
          )}
        </div>
      </Card>

      <Dialog open={!!selectedDay} onOpenChange={() => setSelectedDay(null)}>
        <DialogContent className="max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedDay} 的预约（{dayBookings.length}）</DialogTitle>
          </DialogHeader>
          {dayBookings.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">该日没有预约</p>
          ) : (
            <div className="space-y-2">
              {dayBookings.map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{b.time}</span>
                      <span>{b.patientName}</span>
                      <StatusBadge status={b.status} />
                    </div>
                    <div className="mt-0.5 truncate text-xs text-muted-foreground">
                      {b.serviceZh} · HK${b.priceHkd} · {b.patientPhone}
                      {b.symptomNote ? ` · ${b.symptomNote}` : ""}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {(b.status === "booked" || b.status === "confirmed") && (
                      <>
                        <Button size="sm" onClick={() => setStatusMut.mutate({ id: b.id, status: "completed" })}>完成</Button>
                        <Button size="sm" variant="secondary" onClick={() => setStatusMut.mutate({ id: b.id, status: "no_show" })}>爽约</Button>
                        <Button size="sm" variant="ghost" onClick={() => setStatusMut.mutate({ id: b.id, status: "cancelled" })}>取消</Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

const REMINDER_STATUS: Record<string, { label: string; className: string }> = {
  pending: { label: "待发送", className: "bg-blue-100 text-blue-800" },
  sent: { label: "已发送", className: "bg-emerald-100 text-emerald-800" },
  failed: { label: "失败", className: "bg-red-100 text-red-800" },
  cancelled: { label: "已撤销", className: "bg-gray-200 text-gray-600" },
};

function RemindersTab() {
  const [status, setStatus] = useState("all");
  const { data, refetch } = trpc.admin.reminders.useQuery({ status });
  const markSent = trpc.admin.markReminderSent.useMutation({ onSuccess: () => refetch() });
  const simulate = (data ?? []).every((r) => r.provider === "simulate") || (data ?? []).length === 0;
  const pending = (data ?? []).filter((r) => r.status === "pending");

  const waLink = (phone: string, content: string) =>
    `https://wa.me/${phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(content)}`;
  const smsLink = (phone: string, content: string) =>
    `sms:${phone.replace(/[^0-9+]/g, "")}?body=${encodeURIComponent(content)}`;

  return (
    <div>
      {pending.length > 0 && (
        <Card className="mb-4 border-primary/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">📤 待发送提醒（{pending.length}）— 用本机 WhatsApp / 短信发出</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {pending.map((r) => (
              <div key={r.id} className="rounded-lg border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold">{r.patientPhone}</span>
                    <span className="ml-2 text-sm text-muted-foreground">{r.date} {r.time} 就诊</span>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" asChild>
                      <a href={waLink(r.patientPhone, r.content)} target="_blank" rel="noreferrer">用 WhatsApp 发</a>
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <a href={smsLink(r.patientPhone, r.content)}>用短信发</a>
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => markSent.mutate({ id: r.id })}>标记已发</Button>
                  </div>
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">{r.content}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-end gap-3">
          <div>
            <Label className="text-xs">状态</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部</SelectItem>
                {Object.entries(REMINDER_STATUS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()}>刷新</Button>
        </div>
        {simulate && (
          <Badge variant="secondary">自动短信未配置 — 使用上方本机发送</Badge>
        )}
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>预约</TableHead>
              <TableHead>电话</TableHead>
              <TableHead>计划发送</TableHead>
              <TableHead>实际发送</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>通道</TableHead>
              <TableHead>内容</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data ?? []).map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <div className="font-mono text-xs">{r.refCode}</div>
                  <div className="text-xs text-muted-foreground">{r.date} {r.time}</div>
                </TableCell>
                <TableCell className="whitespace-nowrap">{r.patientPhone}</TableCell>
                <TableCell className="whitespace-nowrap text-xs">{r.sendAt.toLocaleString("zh-HK", { timeZone: "Asia/Hong_Kong" })}</TableCell>
                <TableCell className="whitespace-nowrap text-xs">{r.sentAt ? r.sentAt.toLocaleString("zh-HK", { timeZone: "Asia/Hong_Kong" }) : "—"}</TableCell>
                <TableCell><Badge className={REMINDER_STATUS[r.status]?.className}>{REMINDER_STATUS[r.status]?.label}</Badge></TableCell>
                <TableCell className="text-xs">{r.provider === "simulate" ? "模拟" : r.provider}</TableCell>
                <TableCell className="max-w-[280px]"><div className="truncate text-xs" title={r.content}>{r.content}</div></TableCell>
              </TableRow>
            ))}
            {data?.length === 0 && (
              <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">暂无提醒记录</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
      <p className="mt-3 text-xs text-muted-foreground">
        提醒在就诊前 24 小时发送；打开后台任意页面时会自动触发到期的提醒。配置 Twilio 凭证（TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM）后自动切换为真实短信。
      </p>
    </div>
  );
}

function BookingsTab() {
  const [from, setFrom] = useState(todayStr());
  const [to, setTo] = useState(() => todayStr().slice(0, 8) + "31");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [manualOpen, setManualOpen] = useState(false);

  const query = useMemo(
    () => ({ from, to, status, search: search || undefined }),
    [from, to, status, search],
  );
  const { data, refetch } = trpc.admin.bookings.useQuery(query);
  const setStatusMut = trpc.admin.setStatus.useMutation({ onSuccess: () => refetch() });

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <Label className="text-xs">开始日期</Label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-[150px]" />
        </div>
        <div>
          <Label className="text-xs">结束日期</Label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-[150px]" />
        </div>
        <div>
          <Label className="text-xs">状态</Label>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部</SelectItem>
              {Object.entries(STATUS_LABEL).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex-1">
          <Label className="text-xs">搜索（姓名 / 电话 / 编号）</Label>
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索…" />
        </div>
        <Button onClick={() => setManualOpen(true)}><Plus className="mr-1 h-4 w-4" /> 手动新增预约</Button>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>日期 / 时间</TableHead>
              <TableHead>编号</TableHead>
              <TableHead>客户</TableHead>
              <TableHead>项目</TableHead>
              <TableHead>价格</TableHead>
              <TableHead>来源</TableHead>
              <TableHead>状态</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data ?? []).map((b) => (
              <TableRow key={b.id}>
                <TableCell className="whitespace-nowrap">{b.date} {b.time}</TableCell>
                <TableCell className="font-mono text-xs">{b.refCode}</TableCell>
                <TableCell>
                  <div>{b.patientName}</div>
                  <div className="text-xs text-muted-foreground">{b.patientPhone}</div>
                </TableCell>
                <TableCell>
                  <div className="text-sm">{b.serviceZh}</div>
                  {b.symptomNote && (
                    <div className="max-w-[220px] truncate text-xs text-muted-foreground" title={b.symptomNote}>
                      {b.symptomNote}
                    </div>
                  )}
                </TableCell>
                <TableCell>HK${b.priceHkd}</TableCell>
                <TableCell className="text-xs">{b.createdVia === "chatbot" ? "机器人" : "手动"}</TableCell>
                <TableCell><StatusBadge status={b.status} /></TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    {b.status === "booked" && (
                      <Button size="sm" variant="outline" onClick={() => setStatusMut.mutate({ id: b.id, status: "confirmed" })}>确认</Button>
                    )}
                    {(b.status === "booked" || b.status === "confirmed") && (
                      <>
                        <Button size="sm" onClick={() => setStatusMut.mutate({ id: b.id, status: "completed" })}>完成</Button>
                        <Button size="sm" variant="secondary" onClick={() => setStatusMut.mutate({ id: b.id, status: "no_show" })}>爽约</Button>
                        <Button size="sm" variant="ghost" onClick={() => setStatusMut.mutate({ id: b.id, status: "cancelled" })}>取消</Button>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {data?.length === 0 && (
              <TableRow><TableCell colSpan={8} className="py-10 text-center text-muted-foreground">该范围内没有预约</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <ManualBookingDialog open={manualOpen} onOpenChange={setManualOpen} onDone={() => { setManualOpen(false); refetch(); }} />
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const tone: Record<string, string> = {
    booked: "bg-blue-100 text-blue-800",
    confirmed: "bg-indigo-100 text-indigo-800",
    completed: "bg-emerald-100 text-emerald-800",
    no_show: "bg-amber-100 text-amber-800",
    cancelled: "bg-gray-200 text-gray-600",
  };
  return <Badge className={tone[status] ?? ""}>{STATUS_LABEL[status] ?? status}</Badge>;
}

function ManualBookingDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (v: boolean) => void; onDone: () => void }) {
  const { data: svcs } = trpc.booking.services.useQuery();
  const mut = trpc.admin.createBooking.useMutation({ onSuccess: onDone });
  const [form, setForm] = useState({ name: "", phone: "", serviceId: "", date: todayStr(), time: "10:00", symptomNote: "" });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>手动新增预约</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>姓名</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <Label>电话</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>
          <div>
            <Label>项目</Label>
            <Select value={form.serviceId} onValueChange={(v) => setForm({ ...form, serviceId: v })}>
              <SelectTrigger><SelectValue placeholder="选择项目" /></SelectTrigger>
              <SelectContent>
                {(svcs ?? []).map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>{s.nameZh} · HK${s.priceHkd}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>日期</Label>
              <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div>
              <Label>时间</Label>
              <Input type="time" step={1800} value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
            </div>
          </div>
          <div>
            <Label>症状备注（可选）</Label>
            <Textarea rows={2} value={form.symptomNote} onChange={(e) => setForm({ ...form, symptomNote: e.target.value })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>关闭</Button>
          <Button
            disabled={!form.name || !form.phone || !form.serviceId || mut.isPending}
            onClick={() => mut.mutate({ ...form, serviceId: Number(form.serviceId), symptomNote: form.symptomNote || undefined })}
          >
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PatientsTab() {
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const { data } = trpc.admin.patients.useQuery({ search: search || undefined });

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4" /> 客户列表</CardTitle>
          <Input placeholder="搜索姓名 / 电话…" value={search} onChange={(e) => setSearch(e.target.value)} className="mt-2" />
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableBody>
              {(data ?? []).map((p) => (
                <TableRow
                  key={p.id}
                  className={`cursor-pointer ${selectedId === p.id ? "bg-accent" : ""}`}
                  onClick={() => setSelectedId(p.id)}
                >
                  <TableCell>
                    <div>{p.name}</div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground"><Phone className="h-3 w-3" /> {p.phone}</div>
                  </TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground">
                    {p.language === "zh" ? "中文" : "EN"}
                  </TableCell>
                </TableRow>
              ))}
              {data?.length === 0 && (
                <TableRow><TableCell className="py-10 text-center text-muted-foreground">暂无客户记录</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <PatientDetail id={selectedId} />
    </div>
  );
}

function PatientDetail({ id }: { id: number | null }) {
  const { data, refetch } = trpc.admin.patientDetail.useQuery({ id: id ?? 0 }, { enabled: !!id });
  const [notes, setNotes] = useState("");
  const saveNotes = trpc.admin.updatePatientNotes.useMutation({ onSuccess: () => refetch() });

  useEffect(() => {
    setNotes(data?.patient.notes ?? "");
  }, [data?.patient.id, data?.patient.notes]);

  if (!id) return <Card className="flex min-h-[300px] items-center justify-center text-muted-foreground">选择左侧客户查看详情</Card>;
  if (!data) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{data.patient.name}</CardTitle>
        <p className="text-sm text-muted-foreground">{data.patient.phone}</p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div>
          <Label className="flex items-center gap-1 text-xs"><StickyNote className="h-3 w-3" /> 备注（病历摘要、禁忌、过敏史等）</Label>
          <Textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1" />
          <Button size="sm" className="mt-2" disabled={saveNotes.isPending} onClick={() => saveNotes.mutate({ id: data.patient.id, notes })}>
            保存备注
          </Button>
        </div>
        <div>
          <Label className="text-xs">预约历史</Label>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead><CalendarDays className="h-3 w-3" /> 日期</TableHead>
                <TableHead>项目</TableHead>
                <TableHead>状态</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.history.map((h) => (
                <TableRow key={h.id}>
                  <TableCell className="whitespace-nowrap text-sm">{h.date} {h.time}</TableCell>
                  <TableCell className="text-sm">{h.serviceZh}</TableCell>
                  <TableCell><StatusBadge status={h.status} /></TableCell>
                </TableRow>
              ))}
              {data.history.length === 0 && (
                <TableRow><TableCell colSpan={3} className="py-6 text-center text-muted-foreground">暂无记录</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

function ServicesTab() {
  const { data, refetch } = trpc.admin.services.useQuery();
  const saveMut = trpc.admin.saveService.useMutation({ onSuccess: () => refetch() });
  const [editing, setEditing] = useState<any | null>(null);

  const blank = {
    nameZh: "", nameEn: "", descriptionZh: "", descriptionEn: "",
    durationMin: "60", priceHkd: "", active: true,
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setEditing(blank)}><Plus className="mr-1 h-4 w-4" /> 新增项目</Button>
      </div>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>项目（中 / EN）</TableHead>
              <TableHead>时长</TableHead>
              <TableHead>价格 (HK$)</TableHead>
              <TableHead>状态</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data ?? []).map((s) => (
              <TableRow key={s.id}>
                <TableCell>
                  <div className="text-sm font-medium">{s.nameZh}</div>
                  <div className="text-xs text-muted-foreground">{s.nameEn}</div>
                </TableCell>
                <TableCell>{/^[0-9]/.test(s.durationMin) ? `${s.durationMin} 分钟` : "按项目而定"}</TableCell>
                <TableCell>HK${s.priceHkd}</TableCell>
                <TableCell><Badge variant={s.active === "true" ? "default" : "secondary"}>{s.active === "true" ? "上架" : "下架"}</Badge></TableCell>
                <TableCell className="text-right">
                  <Button size="sm" variant="outline" onClick={() => setEditing({ ...s, active: s.active === "true" })}>
                    编辑
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing?.id ? "编辑项目" : "新增项目"}</DialogTitle></DialogHeader>
          {editing && (
            <div className="grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div><Label>名称（中）</Label><Input value={editing.nameZh} onChange={(e) => setEditing({ ...editing, nameZh: e.target.value })} /></div>
                <div><Label>名称（EN）</Label><Input value={editing.nameEn} onChange={(e) => setEditing({ ...editing, nameEn: e.target.value })} /></div>
              </div>
              <div><Label>简介（中）</Label><Textarea rows={2} value={editing.descriptionZh ?? ""} onChange={(e) => setEditing({ ...editing, descriptionZh: e.target.value })} /></div>
              <div><Label>简介（EN）</Label><Textarea rows={2} value={editing.descriptionEn ?? ""} onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>时长（分钟）</Label><Input value={editing.durationMin} onChange={(e) => setEditing({ ...editing, durationMin: e.target.value })} /></div>
                <div><Label>价格 (HK$)</Label><Input value={editing.priceHkd} onChange={(e) => setEditing({ ...editing, priceHkd: e.target.value })} /></div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>关闭</Button>
            <Button
              disabled={!editing?.nameZh || !editing?.nameEn || !editing?.priceHkd || saveMut.isPending}
              onClick={() =>
                saveMut.mutate({
                  id: editing.id,
                  nameZh: editing.nameZh,
                  nameEn: editing.nameEn,
                  descriptionZh: editing.descriptionZh || undefined,
                  descriptionEn: editing.descriptionEn || undefined,
                  durationMin: String(editing.durationMin),
                  priceHkd: String(editing.priceHkd),
                  active: editing.active,
                }, { onSuccess: () => setEditing(null) })
              }
            >
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
