import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { MessageSquareText, Send, Sparkles } from "lucide-react";
import { trpc } from "@/providers/trpc";
import { t, type Lang } from "@/i18n";

type Msg = { role: "user" | "assistant"; content: string };

function getSessionKey(): string {
  let k = localStorage.getItem("clinic_chat_key");
  if (!k) {
    k = `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem("clinic_chat_key", k);
  }
  return k;
}

export default function Home() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem("clinic_lang") as Lang) || "zh");
  useEffect(() => {
    localStorage.setItem("clinic_lang", lang);
    document.documentElement.lang = lang === "zh" ? "zh-Hant" : "en";
  }, [lang]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="font-semibold tracking-wide">{t(lang, "clinicName")}</span>
          </div>
          <nav className="hidden items-center gap-5 text-sm text-muted-foreground md:flex">
            <a href="#services" className="hover:text-foreground">{t(lang, "navServices")}</a>
            <a href="#hours" className="hover:text-foreground">{t(lang, "navHours")}</a>
          </nav>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setLang(lang === "zh" ? "en" : "zh")}
              aria-label="Switch language"
            >
              {lang === "zh" ? "EN" : "中文"}
            </Button>
            <Button size="sm" asChild>
              <a href="#book">{t(lang, "navBook")}</a>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/admin">{t(lang, "navAdmin")}</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4">
        <section className="py-14 md:py-20">
          <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight md:text-5xl">
            {t(lang, "heroTitle")}
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">{t(lang, "heroSub")}</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button size="lg" asChild>
              <a href="#book">{t(lang, "heroCta")}</a>
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">{t(lang, "heroNote")}</p>
        </section>

        <section id="services" className="scroll-mt-24 py-8">
          <h2 className="text-2xl font-semibold">{t(lang, "servicesTitle")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t(lang, "servicesSub")}</p>
          <ServicesGrid lang={lang} />
        </section>

        <section id="hours" className="scroll-mt-24 py-8">
          <h2 className="text-2xl font-semibold">{t(lang, "hoursTitle")}</h2>
          <p className="mt-3 text-muted-foreground">{t(lang, "hoursValue")}</p>
        </section>

        <section id="book" className="scroll-mt-24 py-8 pb-20">
          <h2 className="text-2xl font-semibold">{t(lang, "slotTitle")}</h2>
          <BookingPanel lang={lang} />
          <h2 className="mt-10 text-2xl font-semibold">{t(lang, "chatTitle")}</h2>
          <ChatPanel lang={lang} />
        </section>
      </main>

      <footer className="border-t py-6">
        <div className="mx-auto max-w-5xl px-4 text-sm text-muted-foreground">
          {t(lang, "footerNote")}
        </div>
      </footer>
    </div>
  );
}

function ServicesGrid({ lang }: { lang: Lang }) {
  const { data, isLoading } = trpc.booking.services.useQuery();
  if (isLoading) return <p className="mt-4 text-muted-foreground">…</p>;
  if (!data?.length) return null;
  return (
    <div className="mt-6 grid gap-4 md:grid-cols-2">
      {data.map((s) => (
        <Card key={s.id}>
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between gap-3">
              <CardTitle className="text-lg">
                {lang === "zh" ? s.nameZh : s.nameEn}
              </CardTitle>
              <Badge variant="secondary" className="shrink-0 whitespace-nowrap">
                HK${s.priceHkd}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {lang === "zh" ? s.descriptionZh : s.descriptionEn}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {s.durationMin} {t(lang, "durationMin")} · {t(lang, "perSession")}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

const WEEKDAYS_ZH = ["日", "一", "二", "三", "四", "五", "六"];
const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// 生成未来 14 天（跳过周日周一），用香港时间
function nextOpenDates(): { date: string; wd: number }[] {
  const out: { date: string; wd: number }[] = [];
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Hong_Kong" }));
  for (let i = 0; i < 21 && out.length < 14; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const wd = d.getDay();
    if (wd === 0 || wd === 1) continue; // 周日、周一休息
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    out.push({ date, wd });
  }
  return out;
}

function BookingPanel({ lang }: { lang: Lang }) {
  const { data: svcs } = trpc.booking.services.useQuery();
  const dates = useMemo(nextOpenDates, []);
  const [serviceId, setServiceId] = useState<number | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const avail = trpc.booking.availability.useQuery(
    { serviceId: serviceId ?? 0, date: date ?? "" },
    { enabled: !!serviceId && !!date },
  );
  const bookMut = trpc.booking.bookDirect.useMutation();

  const slotGroups = useMemo(() => {
    const slots = avail.data?.ok ? avail.data.slots : [];
    const am = slots.filter((s) => parseInt(s, 10) < 13);
    const pm = slots.filter((s) => parseInt(s, 10) >= 13);
    return { am, pm, loading: avail.isFetching };
  }, [avail.data, avail.isFetching]);

  const submit = () => {
    if (!serviceId || !date || !time) return;
    bookMut.mutate(
      { name: name.trim(), phone: phone.trim(), serviceId, date, time, symptomNote: note.trim() || undefined, language: lang },
      {
        onSuccess: (r) => {
          if (r.ok) {
            setResult({ ok: true, text: `${r.date} ${r.time} · ${r.service} · HK$${r.priceHkd}`, refCode: r.refCode } as any);
            setFormOpen(false);
            setTime(null);
            avail.refetch();
          } else {
            setResult({ ok: false, text: t(lang, "slotFail") });
          }
        },
        onError: () => setResult({ ok: false, text: t(lang, "slotFail") }),
      },
    );
  };

  return (
    <Card className="mt-6">
      <CardContent className="space-y-5 pt-6">
        {/* 1. 项目 */}
        <div>
          <p className="mb-2 text-sm font-medium">{t(lang, "slotService")}</p>
          <div className="flex flex-wrap gap-2">
            {(svcs ?? []).map((s) => (
              <Button
                key={s.id}
                size="sm"
                variant={serviceId === s.id ? "default" : "outline"}
                onClick={() => { setServiceId(s.id); setDate(null); setTime(null); }}
              >
                {lang === "zh" ? s.nameZh : s.nameEn} · HK${s.priceHkd}
              </Button>
            ))}
          </div>
        </div>

        {/* 2. 日期 */}
        {serviceId && (
          <div>
            <p className="mb-2 text-sm font-medium">{t(lang, "slotDate")}</p>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {dates.map((d) => (
                <button
                  key={d.date}
                  onClick={() => { setDate(d.date); setTime(null); }}
                  className={`flex w-[64px] shrink-0 flex-col items-center rounded-lg border px-2 py-2 text-sm transition-colors ${
                    date === d.date
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background hover:bg-accent"
                  }`}
                >
                  <span className="text-xs opacity-80">{lang === "zh" ? `周${WEEKDAYS_ZH[d.wd]}` : WEEKDAYS_EN[d.wd]}</span>
                  <span className="font-semibold">{d.date.slice(5)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 3. 时段 */}
        {serviceId && date && (
          <div>
            <p className="mb-2 text-sm font-medium">{t(lang, "slotTime")} — {date}</p>
            {slotGroups.loading ? (
              <p className="text-sm text-muted-foreground">…</p>
            ) : slotGroups.am.length + slotGroups.pm.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t(lang, "slotEmpty")}</p>
            ) : (
              <div className="space-y-3">
                {[
                  { label: lang === "zh" ? "上午" : "Morning", slots: slotGroups.am },
                  { label: lang === "zh" ? "下午" : "Afternoon", slots: slotGroups.pm },
                ].map((g) =>
                  g.slots.length ? (
                    <div key={g.label}>
                      <p className="mb-1.5 text-xs text-muted-foreground">{g.label}</p>
                      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                        {g.slots.map((s) => (
                          <button
                            key={s}
                            onClick={() => { setTime(s); setFormOpen(true); }}
                            className={`rounded-md border py-2 text-sm font-medium transition-colors ${
                              time === s
                                ? "border-primary bg-primary text-primary-foreground"
                                : "bg-background hover:bg-accent"
                            }`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null,
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>

      {/* 确认表单 */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {lang === "zh" ? "确认预约" : "Confirm"} — {date} {time}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div>
              <Label>{t(lang, "slotName")}</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label>{t(lang, "slotPhone")}</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9123 4567" />
              <p className="mt-1 text-xs text-muted-foreground">{t(lang, "slotConsent")}</p>
            </div>
            <div>
              <Label>{t(lang, "slotNote")}</Label>
              <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>{lang === "zh" ? "关闭" : "Close"}</Button>
            <Button
              disabled={!name.trim() || !phone.trim() || bookMut.isPending}
              onClick={submit}
            >
              {bookMut.isPending ? t(lang, "slotSubmitting") : t(lang, "slotSubmit")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 结果 */}
      <Dialog open={!!result} onOpenChange={() => setResult(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className={result?.ok ? "" : "text-red-600"}>
              {result?.ok ? t(lang, "slotDone") : lang === "zh" ? "预约失败" : "Booking failed"}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm">{result?.text}</p>
          {(result as any)?.refCode && (
            <p className="text-sm">
              {t(lang, "slotRef")}: <span className="font-mono font-semibold">{(result as any).refCode}</span>
            </p>
          )}
          <p className="text-xs text-muted-foreground">{t(lang, "slotHint")}</p>
          <DialogFooter>
            <Button onClick={() => setResult(null)}>OK</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function ChatPanel({ lang }: { lang: Lang }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const chatMut = trpc.booking.chat.useMutation();
  const welcomed = useRef(false);

  useEffect(() => {
    if (!welcomed.current) {
      welcomed.current = true;
      setMessages([{ role: "assistant", content: t(lang, "chatWelcome") }]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, chatMut.isPending]);

  const send = () => {
    const text = input.trim();
    if (!text || chatMut.isPending) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    chatMut.mutate(
      { sessionKey: getSessionKey(), language: lang, message: text },
      {
        onSuccess: (r) => setMessages((m) => [...m, { role: "assistant", content: r.reply }]),
        onError: () => setMessages((m) => [...m, { role: "assistant", content: t(lang, "chatError") }]),
      },
    );
  };

  return (
    <Card className="mt-6">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <MessageSquareText className="h-5 w-5" /> {t(lang, "chatTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div ref={scrollRef} className="h-[420px] overflow-y-auto rounded-md border bg-muted/40 p-4">
          <div className="flex flex-col gap-3">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "self-end" : "self-start"}>
                <div
                  className={
                    m.role === "user"
                      ? "max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-primary-foreground"
                      : "max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-bl-sm bg-background px-4 py-2.5 shadow-sm"
                  }
                >
                  {m.content}
                </div>
              </div>
            ))}
            {chatMut.isPending && (
              <div className="self-start text-sm text-muted-foreground">{t(lang, "chatThinking")}</div>
            )}
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={t(lang, "chatPlaceholder")}
            rows={1}
            className="min-h-[44px] resize-none"
          />
          <Button onClick={send} disabled={chatMut.isPending} className="h-[44px] px-4" aria-label={t(lang, "chatSend")}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
