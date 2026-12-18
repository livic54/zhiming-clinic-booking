import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Clock3, Leaf, MessageSquareText, Search, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/providers/trpc";
import { t, type Lang } from "@/i18n";
import { isBookableService, serviceCategory } from "@contracts/service-meta";

type Msg = { role: "user" | "assistant"; content: string };
type Category = "all" | "internal" | "acupuncture" | "tuina" | "beauty" | "device";

const CATEGORIES: { key: Category; zh: string; en: string }[] = [
  { key: "all", zh: "全部项目", en: "All services" },
  { key: "internal", zh: "内科服务", en: "Internal medicine" },
  { key: "acupuncture", zh: "针灸及调理", en: "Acupuncture" },
  { key: "tuina", zh: "推拿治疗", en: "Tuina" },
  { key: "beauty", zh: "美容／头皮调理", en: "Beauty & scalp" },
  { key: "device", zh: "美容仪器", en: "Aesthetic devices" },
];

const SERVICES_PER_PAGE = 5;

function getSessionKey(): string {
  let k = localStorage.getItem("clinic_chat_key");
  if (!k) {
    k = `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem("clinic_chat_key", k);
  }
  return k;
}

function displayPrice(price: string, lang: Lang) {
  return price.replaceAll("/", " / ").replace("天", lang === "zh" ? "天" : "day").replace(/(\d)(?=(\d{3})+(?!\d))/g, "$1,");
}

export default function Home() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem("clinic_lang") as Lang) || "zh");
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem("clinic_lang", lang);
    document.documentElement.lang = lang === "zh" ? "zh-Hant" : "en";
  }, [lang]);

  const chooseService = (id: number) => {
    setChatOpen(false);
    setSelectedServiceId(id);
    document.getElementById("book")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-foreground/10 bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <a href="#top" className="flex min-w-0 items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="grid h-9 w-9 shrink-0 place-items-center border border-primary font-serif text-xl leading-none text-primary">智</span>
            <span className="truncate font-serif text-base font-semibold tracking-[0.08em] sm:text-lg">{t(lang, "clinicName")}</span>
          </a>
          <nav className="hidden items-center gap-7 text-sm md:flex" aria-label={lang === "zh" ? "主导航" : "Main navigation"}>
            <a href="#services" className="rounded-sm py-2 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t(lang, "navServices")}</a>
            <a href="#hours" className="rounded-sm py-2 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t(lang, "navHours")}</a>
            <Link to="/admin" className="rounded-sm py-2 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t(lang, "navAdmin")}</Link>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="ghost" className="min-h-11 px-3" onClick={() => setLang(lang === "zh" ? "en" : "zh")} aria-label="Switch language">
              {lang === "zh" ? "EN" : "中文"}
            </Button>
            <Button className="min-h-11 rounded-full px-4 sm:px-5" onClick={() => setChatOpen(true)}>
              {t(lang, "navBook")}<MessageSquareText className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="mx-auto grid max-w-7xl gap-7 px-4 py-7 sm:px-6 sm:py-12 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-16">
          <div className="lg:col-span-8">
            <div className="mb-4 flex items-center gap-3 text-[11px] font-medium tracking-[0.18em] text-primary">
              <span className="h-px w-10 bg-primary" />{lang === "zh" ? "中医内科 · 痛症治疗 · 针灸美容" : "INTERNAL MEDICINE · PAIN CARE · ACUPUNCTURE"}
            </div>
            <h1 className={`max-w-4xl font-serif font-semibold leading-[1.15] ${lang === "zh" ? "whitespace-nowrap text-[21px] tracking-normal" : "text-[27px] tracking-[0.02em]"} sm:text-5xl lg:text-5xl`}>
              {lang === "zh" ? "以智通医道，以明护安康" : "Thoughtful care, rooted in Chinese medicine"}
            </h1>
            <p className={`mt-3 max-w-2xl text-[13px] leading-6 text-muted-foreground sm:text-base sm:leading-7 ${lang === "zh" ? "whitespace-nowrap" : ""}`}>{t(lang, "heroSub")}</p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button size="lg" className="min-h-12 rounded-full px-6" onClick={() => setChatOpen(true)}>
                <MessageSquareText className="mr-2 h-4 w-4" />{lang === "zh" ? "让预约助手帮我预约" : "Book with our assistant"}
              </Button>
              <a href="#book" className="inline-flex min-h-11 items-center gap-2 rounded-sm px-2 font-medium text-primary underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {lang === "zh" ? "自己选择项目与时段" : "Choose a service & time"}<ArrowRight className="h-4 w-4" />
              </a>
            </div>
            <p className="mt-3 max-w-2xl text-xs leading-5 text-muted-foreground">{t(lang, "heroNote")}</p>
          </div>
          <div className="relative hidden min-h-72 lg:col-span-4 lg:block" aria-hidden="true">
            <div className="absolute inset-y-0 right-0 w-px bg-primary/20" />
            <div className="absolute right-10 top-0 h-40 w-40 rounded-full border border-primary/20" />
            <div className="absolute bottom-0 right-20 grid h-44 w-44 place-items-center border-2 border-primary/70 font-serif text-8xl text-primary">智</div>
            <Leaf className="absolute right-52 top-20 h-12 w-12 text-primary/50" strokeWidth={1} />
          </div>
        </section>

        <section id="hours" className="scroll-mt-20 border-y border-foreground/10">
          <div className="mx-auto grid max-w-7xl gap-1 px-4 py-3 sm:px-6 md:grid-cols-[150px_1fr] md:items-center lg:px-8">
            <div className="flex items-center gap-2 text-sm font-semibold text-primary"><Clock3 className="h-4 w-4" />{t(lang, "hoursTitle")}</div>
            <p className={`text-xs leading-5 text-muted-foreground ${lang === "zh" ? "whitespace-nowrap" : ""}`}>{t(lang, "hoursValue")}</p>
          </div>
        </section>

        <section id="services" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <ServicesGrid lang={lang} onBook={chooseService} />
        </section>

        <section id="book" className="scroll-mt-20 border-t border-foreground/10 bg-secondary/35">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
            <div className="max-w-2xl">
              <p className="text-xs font-medium tracking-[0.18em] text-primary">ONLINE BOOKING</p>
              <h2 className="mt-3 font-serif text-2xl font-semibold sm:text-3xl">{t(lang, "slotTitle")}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{lang === "zh" ? "三个步骤完成预约，无需等待回复。有「首次体验价」的项目将在到店时按适用优惠计算。" : "Book in three steps without waiting for a reply. Applicable first-trial offers are calculated at the clinic."}</p>
            </div>
            <BookingPanel lang={lang} selectedServiceId={selectedServiceId} onServiceChange={setSelectedServiceId} />
          </div>
        </section>
      </main>

      <footer className="border-t border-foreground/10 py-5">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 text-sm text-muted-foreground sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <span>{t(lang, "footerNote")}</span>
          <Link to="/admin" className="inline-flex min-h-11 items-center self-start rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:self-auto">{t(lang, "navAdmin")}</Link>
        </div>
      </footer>
      <ChatWidget lang={lang} open={chatOpen} onOpenChange={setChatOpen} />
    </div>
  );
}

function ServicesGrid({ lang, onBook }: { lang: Lang; onBook: (id: number) => void }) {
  const { data, isLoading, isError } = trpc.booking.catalog.useQuery();
  const [category, setCategory] = useState<Category>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter((s) => (category === "all" || serviceCategory(s.nameZh) === category) && (!q || `${s.nameZh} ${s.nameEn}`.toLowerCase().includes(q)));
  }, [data, category, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / SERVICES_PER_PAGE));
  const currentPage = Math.min(page, pageCount);
  const visibleServices = filtered.slice((currentPage - 1) * SERVICES_PER_PAGE, currentPage * SERVICES_PER_PAGE);

  const changePage = (nextPage: number) => {
    setPage(Math.max(1, Math.min(nextPage, pageCount)));
    document.getElementById("services-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="lg:grid lg:grid-cols-[190px_170px_minmax(0,1fr)] lg:gap-8">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <p className="text-xs font-medium tracking-[0.18em] text-primary">PRICE LIST</p>
        <h2 className="mt-3 font-serif text-2xl font-semibold sm:text-3xl">{t(lang, "servicesTitle")}</h2>
        <p className="mt-3 max-w-md text-xs leading-5 text-muted-foreground">{t(lang, "servicesSub")}</p>
        <p className="mt-2 text-xs text-muted-foreground">{lang === "zh" ? `共 ${data?.length ?? 0} 个项目` : `${data?.length ?? 0} services`}</p>
      </div>

      <nav className="mt-5 flex gap-1.5 overflow-x-auto pb-2 lg:sticky lg:top-24 lg:mt-0 lg:flex-col lg:self-start lg:overflow-visible lg:pb-0" aria-label={lang === "zh" ? "服务分类" : "Service categories"}>
        {CATEGORIES.map((c) => (
          <button
            key={c.key}
            onClick={() => { setCategory(c.key); setPage(1); }}
            aria-pressed={category === c.key}
            className={`min-h-10 shrink-0 rounded-full border px-3.5 text-left text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:w-full lg:rounded-none lg:border-0 lg:border-b lg:border-foreground/10 lg:px-1 ${category === c.key ? "border-primary bg-primary text-primary-foreground lg:bg-transparent lg:text-primary" : "border-foreground/15 text-muted-foreground hover:text-foreground"}`}
          >
            {lang === "zh" ? c.zh : c.en}
          </button>
        ))}
      </nav>

      <div id="services-results" className="mt-6 min-w-0 scroll-mt-24 lg:mt-0">
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder={lang === "zh" ? "搜索项目，例如：针灸、推拿" : "Search acupuncture, tuina…"} className="h-11 rounded-none border-0 border-b border-foreground/20 bg-transparent pl-7 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0" />
        </div>
        {isLoading ? <p className="py-8 text-muted-foreground">{lang === "zh" ? "正在载入价目…" : "Loading price list…"}</p> : isError ? <p className="py-8 text-destructive">{lang === "zh" ? "价目暂时无法载入，请稍后重试。" : "Unable to load prices. Please try again later."}</p> : (
          <div>
            {visibleServices.map((s) => (
              <article key={s.id} className="border-t border-foreground/10 py-3.5 last:border-b">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-semibold leading-5 sm:text-base">{lang === "zh" ? s.nameZh : s.nameEn}</h3>
                    <p className="mt-1 text-[13px] leading-5 text-muted-foreground">{lang === "zh" ? s.descriptionZh : s.descriptionEn}</p>
                  </div>
                  <p className="shrink-0 whitespace-nowrap text-right font-mono text-sm font-semibold text-primary sm:text-base">HK${displayPrice(s.priceHkd, lang)}</p>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-xs text-muted-foreground">{/^[0-9]/.test(s.durationMin) ? `${s.durationMin} ${t(lang, "durationMin")}` : lang === "zh" ? "费用项目" : "Fee item"}</span>
                  {isBookableService(s.nameZh) ? (
                    <button onClick={() => onBook(s.id)} className="inline-flex min-h-10 items-center gap-1 rounded-sm px-2 text-[13px] font-medium text-primary transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      {lang === "zh" ? "预约此项目" : "Book this service"}<ArrowRight className="h-4 w-4" />
                    </button>
                  ) : <span className="text-xs text-muted-foreground">{lang === "zh" ? "仅价目展示" : "Price display only"}</span>}
                </div>
              </article>
            ))}
            {filtered.length === 0 && <p className="border-t border-foreground/10 py-10 text-center text-muted-foreground">{lang === "zh" ? "找不到相关项目，请换个关键词或分类。" : "No matching services. Try another search or category."}</p>}
            {filtered.length > SERVICES_PER_PAGE && (
              <nav className="mt-7 flex items-center justify-end" aria-label={lang === "zh" ? "价目分页" : "Price list pages"}>
                <div className="flex items-center overflow-hidden rounded-full border border-foreground/15 bg-background">
                  <Button variant="ghost" size="icon" className="h-11 w-11 rounded-none" onClick={() => changePage(currentPage - 1)} disabled={currentPage === 1} aria-label={lang === "zh" ? "上一页" : "Previous page"}><ChevronLeft className="h-4 w-4" /></Button>
                  <p className="min-w-20 border-x border-foreground/15 px-4 text-center text-sm font-medium tabular-nums" aria-live="polite">
                    {currentPage} / {pageCount}
                  </p>
                  <Button variant="ghost" size="icon" className="h-11 w-11 rounded-none" onClick={() => changePage(currentPage + 1)} disabled={currentPage === pageCount} aria-label={lang === "zh" ? "下一页" : "Next page"}><ChevronRight className="h-4 w-4" /></Button>
                </div>
              </nav>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const WEEKDAYS_ZH = ["日", "一", "二", "三", "四", "五", "六"];
const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function nextOpenDates(): { date: string; wd: number }[] {
  const out: { date: string; wd: number }[] = [];
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Hong_Kong" }));
  for (let i = 0; i < 21 && out.length < 14; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const wd = d.getDay();
    if (wd === 0 || wd === 1) continue;
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    out.push({ date, wd });
  }
  return out;
}

function BookingPanel({ lang, selectedServiceId, onServiceChange }: { lang: Lang; selectedServiceId: number | null; onServiceChange: (id: number | null) => void }) {
  const { data: svcs } = trpc.booking.services.useQuery();
  const dates = useMemo(nextOpenDates, []);
  const [serviceId, setServiceId] = useState<number | null>(selectedServiceId);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [result, setResult] = useState<{ ok: boolean; text: string; refCode?: string } | null>(null);

  useEffect(() => {
    setServiceId(selectedServiceId);
    setDate(null);
    setTime(null);
  }, [selectedServiceId]);

  const avail = trpc.booking.availability.useQuery({ serviceId: serviceId ?? 0, date: date ?? "" }, { enabled: !!serviceId && !!date });
  const bookMut = trpc.booking.bookDirect.useMutation();
  const selected = svcs?.find((s) => s.id === serviceId);
  const slotGroups = useMemo(() => {
    const slots = avail.data?.ok ? avail.data.slots : [];
    return { am: slots.filter((s) => parseInt(s, 10) < 13), pm: slots.filter((s) => parseInt(s, 10) >= 13), loading: avail.isFetching };
  }, [avail.data, avail.isFetching]);

  const submit = () => {
    if (!serviceId || !date || !time || !name.trim() || phone.trim().length < 6) return;
    bookMut.mutate(
      { name: name.trim(), phone: phone.trim(), serviceId, date, time, symptomNote: note.trim() || undefined, language: lang },
      {
        onSuccess: (r) => {
          if (r.ok) {
            setResult({ ok: true, text: `${r.date} ${r.time} · ${r.service} · HK$${r.priceHkd}`, refCode: r.refCode });
            setFormOpen(false);
            setTime(null);
            avail.refetch();
          } else setResult({ ok: false, text: t(lang, "slotFail") });
        },
        onError: () => setResult({ ok: false, text: t(lang, "slotFail") }),
      },
    );
  };

  return (
    <div className="mt-5 border-y border-foreground/15 py-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{t(lang, "slotService")}</p>
          <select
            value={serviceId ?? ""}
            onChange={(e) => { const id = e.target.value ? Number(e.target.value) : null; setServiceId(id); onServiceChange(id); setDate(null); setTime(null); }}
            className="mt-2 h-11 w-full cursor-pointer rounded-md border border-foreground/20 bg-background px-3 text-sm outline-none transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t(lang, "slotService")}
          >
            <option value="">{lang === "zh" ? "请选择预约项目" : "Select a service"}</option>
            {(svcs ?? []).map((s) => <option key={s.id} value={s.id}>{lang === "zh" ? s.nameZh : s.nameEn} · HK${s.priceHkd}</option>)}
          </select>
          {selected && (
            <div className="mt-3 border-l-2 border-primary pl-3">
              <p className="text-sm font-medium">{lang === "zh" ? selected.nameZh : selected.nameEn}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">HK${displayPrice(selected.priceHkd, lang)} · {selected.durationMin} {t(lang, "durationMin")}</p>
            </div>
          )}
          <p className="mt-3 text-xs leading-5 text-muted-foreground">{lang === "zh" ? "30／45／60 分钟等多时长项目，预约后由职员与你确认所需时长及对应价格。" : "For services with multiple durations, our staff will confirm your preferred duration and the corresponding fee."}</p>
        </div>

        <div className="min-w-0 space-y-4">
          {serviceId && (
            <div>
              <p className="mb-2 text-sm font-semibold">{t(lang, "slotDate")}</p>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {dates.map((d) => (
                  <button key={d.date} onClick={() => { setDate(d.date); setTime(null); }} aria-pressed={date === d.date} className={`flex min-h-14 w-[60px] shrink-0 flex-col items-center justify-center rounded-lg border px-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${date === d.date ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:border-primary"}`}>
                    <span className="text-xs opacity-80">{lang === "zh" ? `周${WEEKDAYS_ZH[d.wd]}` : WEEKDAYS_EN[d.wd]}</span>
                    <span className="mt-0.5 font-semibold">{d.date.slice(5)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {serviceId && date && (
            <div>
              <p className="mb-2 text-sm font-semibold">{t(lang, "slotTime")} <span className="font-normal text-muted-foreground">— {date}</span></p>
              {slotGroups.loading ? <p className="text-sm text-muted-foreground">{lang === "zh" ? "正在查询空闲时段…" : "Checking availability…"}</p> : slotGroups.am.length + slotGroups.pm.length === 0 ? <p className="text-sm text-muted-foreground">{t(lang, "slotEmpty")}</p> : (
                <div className="space-y-3">
                  {[{ label: lang === "zh" ? "上午" : "Morning", slots: slotGroups.am }, { label: lang === "zh" ? "下午" : "Afternoon", slots: slotGroups.pm }].map((g) => g.slots.length ? (
                    <div key={g.label}>
                      <p className="mb-1.5 text-xs font-medium text-muted-foreground">{g.label}</p>
                      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                        {g.slots.map((s) => <button key={s} onClick={() => { setTime(s); setFormOpen(true); }} className="min-h-11 rounded-md border border-foreground/15 bg-background px-2 text-sm font-medium transition-colors hover:border-primary hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{s}</button>)}
                      </div>
                    </div>
                  ) : null)}
                </div>
              )}
            </div>
          )}
          {!serviceId && <p className="text-sm text-muted-foreground">{lang === "zh" ? "先选择项目，即可查看未来两周可约日期。" : "Select a service to see available dates for the next two weeks."}</p>}
        </div>
      </div>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{lang === "zh" ? "确认预约" : "Confirm booking"}</DialogTitle>
            <DialogDescription>{date} {time}{selected ? ` · ${lang === "zh" ? selected.nameZh : selected.nameEn}` : ""}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div><Label htmlFor="booking-name">{t(lang, "slotName")}</Label><Input id="booking-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><Label htmlFor="booking-phone">{t(lang, "slotPhone")}</Label><Input id="booking-phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9123 4567" /><p className="mt-2 text-xs leading-5 text-muted-foreground">{t(lang, "slotConsent")}</p></div>
            <div><Label htmlFor="booking-note">{t(lang, "slotNote")}</Label><Textarea id="booking-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>{lang === "zh" ? "返回" : "Back"}</Button>
            <Button disabled={!name.trim() || phone.trim().length < 6 || bookMut.isPending} onClick={submit}>{bookMut.isPending ? t(lang, "slotSubmitting") : t(lang, "slotSubmit")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!result} onOpenChange={() => setResult(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">{result?.ok && <Check className="h-5 w-5 text-primary" />}{result?.ok ? t(lang, "slotDone") : lang === "zh" ? "预约失败" : "Booking failed"}</DialogTitle>
            <DialogDescription>{result?.text}</DialogDescription>
          </DialogHeader>
          {result?.refCode && <p className="text-sm">{t(lang, "slotRef")}: <span className="font-mono font-semibold">{result.refCode}</span></p>}
          <p className="text-sm leading-6 text-muted-foreground">{t(lang, "slotHint")}</p>
          <DialogFooter><Button onClick={() => setResult(null)}>OK</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ChatWidget({ lang, open, onOpenChange }: { lang: Lang; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button className="fixed bottom-5 right-5 z-40 h-14 rounded-full px-5 text-base shadow-xl shadow-primary/25" aria-label={t(lang, "chatTitle")}>
          <MessageSquareText className="mr-2 h-5 w-5" />
          {t(lang, "chatTitle")}
          <span className="ml-2 rounded-full bg-primary-foreground/15 px-2 py-0.5 text-[10px] font-semibold tracking-wider">AI</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent side="top" align="end" sideOffset={14} collisionPadding={16} className="max-h-[calc(100dvh-7rem)] w-[calc(100vw-2rem)] max-w-md overflow-y-auto rounded-2xl p-0 shadow-2xl">
        <div className="border-b border-foreground/10 px-5 pb-4 pt-5">
          <p className="text-[10px] font-medium tracking-[0.18em] text-primary">BOOKING ASSISTANT</p>
          <h2 className="mt-1 font-serif text-2xl font-semibold">{t(lang, "chatTitle")}</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{lang === "zh" ? "预约、改期、取消或查询收费，直接告诉我就好。" : "Book, reschedule, cancel or ask about fees."}</p>
        </div>
        <div className="px-4 pb-4">
          <ChatPanel lang={lang} />
        </div>
      </PopoverContent>
    </Popover>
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

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }); }, [messages, chatMut.isPending]);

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
    <div className="pt-2">
      <div ref={scrollRef} className="h-[min(42dvh,340px)] min-h-56 overflow-y-auto pr-1" aria-live="polite">
        <div className="flex flex-col gap-4">
          {messages.map((m, i) => (
            <div key={i} className={`flex gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              {m.role === "assistant" && <MessageSquareText className="mt-2 h-4 w-4 shrink-0 text-primary" />}
              <div className={m.role === "user" ? "max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-primary-foreground" : "max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-bl-sm bg-background px-4 py-3 leading-6"}>{m.content}</div>
            </div>
          ))}
          {chatMut.isPending && <div className="text-sm text-muted-foreground">{t(lang, "chatThinking")}</div>}
        </div>
      </div>
      <div className="mt-4 flex items-end gap-2">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder={t(lang, "chatPlaceholder")} rows={1} className="min-h-12 resize-none bg-background" aria-label={t(lang, "chatPlaceholder")} />
        <Button onClick={send} disabled={!input.trim() || chatMut.isPending} className="h-12 w-12 shrink-0" aria-label={t(lang, "chatSend")}><Send className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}
