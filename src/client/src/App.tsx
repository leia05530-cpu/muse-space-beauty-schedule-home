import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();

type State = ApiResponse<typeof api, "getState">;
type Project = State["projects"][number];
type Tab = "home" | "projects" | "feed" | "gacha" | "me";

const CATEGORIES = ["美甲", "睫毛", "护肤", "染发", "美发", "脱毛", "医美", "其他"];
const COLORS = ["#e75480", "#7a6fd0", "#3aa88a", "#f2b84b", "#e2703a", "#4a90c4", "#c44a7a", "#8a9a5b"];
const MOODS = ["开心", "满足", "期待", "放松", "元气"];
const TAGS = ["日常", "美甲", "睫毛", "护肤", "染发", "打卡"];

function todayStr(): string {
const d = new Date();
const p = (n: number) => String(n).padStart(2, "0");
return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function addDays(date: string, days: number): string {
const d = new Date(`${date}T00:00:00`);
d.setDate(d.getDate() + days);
const p = (n: number) => String(n).padStart(2, "0");
return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function diffDays(a: string, b: string): number {
return Math.round((new Date(`${a}T00:00:00`).getTime() - new Date(`${b}T00:00:00`).getTime()) / 86400000);
}
function fmtDate(date: string): string {
if (!date) return "—";
const d = new Date(`${date}T00:00:00`);
const wk = ["日", "一", "二", "三", "四", "五", "六"][d.getDay()];
return `${d.getMonth() + 1}月${d.getDate()}日 周${wk}`;
}
function dueInfo(p: Project, today: string) {
if (!p.lastDate) return { due: "", daysLeft: null as number | null, label: "还没记录上次日期", tone: "dim" as const, pct: 0};
const due = addDays(p.lastDate, p.cycleDays);
const daysLeft = diffDays(due, today);
const elapsed = diffDays(today, p.lastDate);
const pct = Math.min(100, Math.max(0, Math.round((elapsed / p.cycleDays) * 100)));
if (daysLeft < 0) return { due, daysLeft, label: `已逾期 ${-daysLeft} 天`, tone: "over" as const, pct};
if (daysLeft === 0) return { due, daysLeft, label: "今天到期", tone: "soon" as const, pct};
if (daysLeft <= 5) return { due, daysLeft, label: `还剩 ${daysLeft} 天`, tone: "soon" as const, pct};
return { due, daysLeft, label: `还剩 ${daysLeft} 天`, tone: "ok" as const, pct};
}
const money = (n: number) => `¥${n.toLocaleString("zh-CN", { maximumFractionDigits: 0})}`;

export function App() {
const today = todayStr();
const queryClient = useQueryClient();
const [tab, setTab] = useState<Tab>("home");
const [notice, setNotice] = useState("");
const state = useQuery({ queryKey: ["state", today], queryFn: () => api.getState({ today})});
const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"]});
const onErr = (e: unknown) => setNotice(e instanceof Error? e.message: "操作失败，请重试");

const data = state.data;

return (
<div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
<SafeAreaTopScrim backgroundColor="var(--bg)" />
<main className="mx-auto w-full max-w-2xl px-4 pb-48 lg:max-w-4xl">
{state.isPending && <p className="py-16 text-center text-[var(--dim)]">正在打开你的美容日程…</p>}
{state.error && (
<div className="py-16 text-center">
<p className="text-[var(--dim)]">加载失败，数据还在，别担心。</p>
<button type="button" className="mt-4 rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--on-accent)]" onClick={() => state.refetch()}>重新加载</button>
</div>
)}
{data && (
<>
{tab === "home" && <Home data={data} today={today} go={setTab} invalidate={invalidate} onErr={onErr} setNotice={setNotice} />}
{tab === "projects" && <Projects data={data} today={today} invalidate={invalidate} onErr={onErr} setNotice={setNotice} />}
{tab === "feed" && <Feed data={data} invalidate={invalidate} onErr={onErr} />}
{tab === "gacha" && <Gacha data={data} invalidate={invalidate} onErr={onErr} go={setTab} />}
{tab === "me" && <Me data={data} today={today} invalidate={invalidate} onErr={onErr} setNotice={setNotice} />}
</>
)}
</main>

{notice && (
<div role="status" className="fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md rounded-2xl bg-[var(--plum)] px-4 py-3 text-center text-sm font-medium text-[var(--bg)] shadow-lg">
{notice}
<button type="button" aria-label="关闭提示" className="ml-3 font-bold" onClick={() => setNotice("")}>✕</button>
</div>
)}

<nav aria-label="主导航" className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 pb-safe backdrop-blur">
<div className="mx-auto grid max-w-2xl grid-cols-5 lg:max-w-4xl">
{([["home", "主页"], ["projects", "项目"], ["feed", "动态"], ["gacha", "扭蛋"], ["me", "我的"]] as [Tab, string][]).map(([t, label]) => (
<button key={t} type="button" aria-current={tab === t? "page": undefined} onClick={() => setTab(t)}
className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-sm ${tab === t? "font-extrabold text-[var(--accent)]": "text-[var(--dim)]"}`}>
<span aria-hidden className={`h-1.5 w-1.5 rounded-full ${tab === t? "bg-[var(--accent)]": "bg-transparent"}`} />
{label}
{t === "gacha" && data && data.profile.tickets > 0 && <span className="-mt-0.5 text-[11px] font-bold text-[var(--gold)]">{data.profile.tickets} 张券</span>}
</button>
))}
</div>
</nav>

{data &&!data.profile.onboarded && <Onboarding today={today} invalidate={invalidate} onErr={onErr} />}
</div>
);
}

type Common = { data: State; invalidate: () => void; onErr: (e: unknown) => void};

function Onboarding({ today, invalidate, onErr}: { today: string; invalidate: () => void; onErr: (e: unknown) => void}) {
const [nickname, setNickname] = useState("");
const [motto, setMotto] = useState("");
const [focus, setFocus] = useState<string[]>(["美甲", "睫毛", "护肤"]);
const save = useMutation({ mutationFn: () => api.saveProfile({ nickname: nickname.trim(), motto: motto.trim(), focus}), onSuccess: invalidate, onError: onErr});
const examples = useMutation({ mutationFn: () => api.loadExamples({ today}), onSuccess: invalidate, onError: onErr});
const skip = useMutation({ mutationFn: () => api.skipOnboarding({}), onSuccess: invalidate, onError: onErr});
const busy = save.isPending || examples.isPending || skip.isPending;
return (
<div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label="欢迎来到美容日程主页">
<div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl bg-[var(--surface)] p-6 shadow-2xl">
<p className="text-sm text-[var(--dim)]">欢迎来到</p>
<h1 className="mt-1 text-3xl font-extrabold">美容日程主页</h1>
<p className="mt-3 text-sm leading-6 text-[var(--dim)]">美甲、烫睫毛、护肤、染发——每个项目记上次日期和周期，到期前提醒你；完成项目和每日打卡能抽扭蛋，还有只属于你的私人动态。先花半分钟填你的信息，之后随时能在「我的」里改。</p>
<label className="mt-5 block text-sm font-bold" htmlFor="ob-nick">你的昵称</label>
<input id="ob-nick" className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5" placeholder="例如：小桃" value={nickname} {...FIELDS.saveProfile.nickname} onChange={(e) => setNickname(e.target.value)} />
<label className="mt-4 block text-sm font-bold" htmlFor="ob-motto">一句话签名</label>
<input id="ob-motto" className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5" placeholder="例如：慢慢变美，稳稳发光" value={motto} {...FIELDS.saveProfile.motto} onChange={(e) => setMotto(e.target.value)} />
<p className="mt-4 text-sm font-bold">你常做的项目（可多选）</p>
<div className="mt-2 flex flex-wrap gap-2">
{CATEGORIES.map((c) => (
<button key={c} type="button" aria-pressed={focus.includes(c)} onClick={() => setFocus(focus.includes(c)? focus.filter((f) => f!== c): [...focus, c])}
className={`rounded-full px-4 py-2 text-sm font-medium ${focus.includes(c)? "bg-[var(--accent)] text-[var(--on-accent)]": "border border-[var(--border)] text-[var(--dim)]"}`}>{c}</button>
))}
</div>
<div className="mt-6 flex flex-wrap gap-2">
<button type="button" disabled={busy} onClick={() => save.mutate()} className="rounded-full bg-[var(--accent)] px-6 py-3 font-extrabold text-[var(--on-accent)] disabled:opacity-50">保存并开始</button>
<button type="button" disabled={busy} onClick={() => examples.mutate()} className="rounded-full border border-[var(--border)] px-5 py-3 font-bold disabled:opacity-50">载入示例看看</button>
<button type="button" disabled={busy} onClick={() => skip.mutate()} className="px-3 py-3 font-medium text-[var(--dim)] disabled:opacity-50">先逛逛，跳过</button>
</div>
<p className="mt-4 text-xs leading-5 text-[var(--dim)]">示例数据都以「示例·」开头，看懂用法后可在「我的」一键清空，不影响你自己的记录。你的数据只存在你自己的空间里。</p>
</div>
</div>
);
}

function Home({ data, today, go, invalidate, onErr, setNotice}: Common & { today: string; go: (t: Tab) => void; setNotice: (s: string) => void}) {
const sorted = useMemo(() => [...data.projects].sort((a, b) => {
const da = dueInfo(a, today).daysLeft, db = dueInfo(b, today).daysLeft;
if (da === null) return 1; if (db === null) return -1; return da - db;
}), [data.projects, today]);
const next = sorted[0];
const month = today.slice(0, 7);
const monthSpend = data.records.filter((r) => r.date.startsWith(month)).reduce((s, r) => s + r.cost, 0);
const doneCount = data.tasks.filter((t) => t.doneToday).length;
const toggle = useMutation({
mutationFn: (taskId: number) => api.toggleTask({ taskId, today}),
onSuccess: (r) => { invalidate(); if (r.allDoneBonus) setNotice("今日任务全完成，+1 张扭蛋券，去扭蛋页抽奖吧");},
onError: onErr,
});
const name = data.profile.nickname || "你";
return (
<div className="pt-3">
<p className="text-sm text-[var(--dim)]">{fmtDate(today)}{data.profile.motto? ` · ${data.profile.motto}`: ""}</p>
<h1 className="mt-1 text-3xl font-extrabold">{name}的变美日程</h1>

{next? (
<section aria-label="下一次变美" className="mt-5 rounded-3xl p-5 text-white shadow-md" style={{ background: `linear-gradient(135deg, ${next.color}, #4a2438)`}}>
<div className="flex items-start justify-between gap-3">
<div>
<p className="text-sm opacity-85">下一次变美 · {next.category}</p>
<h2 className="mt-1 text-2xl font-extrabold">{next.name}</h2>
<p className="mt-2 text-sm opacity-90">
{next.nextAppointment? `已预约 ${fmtDate(next.nextAppointment)}${next.appointmentTime? ` ${next.appointmentTime}`: ""}${next.shop? ` · ${next.shop}`: ""}`: `建议 ${fmtDate(dueInfo(next, today).due)} 前做${next.shop? ` · 常去 ${next.shop}`: ""}`}
</p>
</div>
<div className="shrink-0 text-center">
<p className="text-5xl font-extrabold tabular-nums">{dueInfo(next, today).daysLeft === null? "—": Math.abs(dueInfo(next, today).daysLeft!)}</p>
<p className="text-xs opacity-85">{(dueInfo(next, today).daysLeft?? 0) < 0? "天已逾期": "天后到期"}</p>
</div>
</div>
<div className="mt-4 flex flex-wrap gap-2">
<button type="button" onClick={() => go("projects")} className="rounded-full bg-white px-5 py-2.5 font-extrabold text-[#4a2438]">去记录完成</button>
<button type="button" onClick={() => go("gacha")} className="rounded-full border border-white/60 px-5 py-2.5 font-bold text-white">扭蛋券 {data.profile.tickets} 张</button>
</div>
</section>
): (
<section className="mt-4 rounded-3xl bg-[var(--surface)] p-4 text-center shadow-sm">
<h2 className="text-xl font-extrabold">还没有美容项目</h2>
<p className="mt-2 text-sm leading-6 text-[var(--dim)]">把美甲、烫睫毛、护肤这些加上，记下上次做的日期和周期，到期前这里会提醒你。</p>
<button type="button" onClick={() => go("projects")} className="mt-3 rounded-full bg-[var(--accent)] px-6 py-2.5 font-extrabold text-[var(--on-accent)]">添加第一个项目</button>
</section>
)}

<div className="mt-3 grid grid-cols-3 gap-3 text-center">
{[[money(monthSpend), "本月美容花费"], [`${doneCount}/${data.tasks.length}`, "今日打卡"], [`${data.profile.points}`, "美丽积分"]].map(([v, l]) => (
<div key={l} className="rounded-2xl bg-[var(--surface)] px-2 py-2.5 shadow-sm">
<p className="text-xl font-extrabold tabular-nums">{v}</p>
<p className="mt-1 text-xs text-[var(--dim)]">{l}</p>
</div>
))}
</div>

<section aria-label="今日美容打卡" className="mt-5">
<div className="flex items-baseline justify-between">
<h2 className="text-xl font-extrabold">今日打卡</h2>
<span className="text-sm text-[var(--dim)]">全完成 +1 扭蛋券</span>
</div>
<ul className="mt-3 space-y-2">
{data.tasks.map((t) => (
<li key={t.id}>
<button type="button" aria-pressed={t.doneToday} disabled={toggle.isPending} onClick={() => toggle.mutate(t.id)}
className={`flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left shadow-sm ${t.doneToday? "bg-[var(--surface2)]": "bg-[var(--surface)]"}`}>
<span aria-hidden className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 font-extrabold ${t.doneToday? "border-[var(--mint)] bg-[var(--mint)] text-white": "border-[var(--border)] text-transparent"}`}>✓</span>
<span className={t.doneToday? "font-medium text-[var(--dim)] line-through": "font-medium"}>{t.title}</span>
<span className="ml-auto text-xs text-[var(--dim)]">+5 分</span>
</button>
</li>
))}
</ul>
</section>

{sorted.length > 0 && (
<section aria-label="到期提醒" className="mt-7">
<div className="flex items-baseline justify-between">
<h2 className="text-xl font-extrabold">到期提醒</h2>
<button type="button" onClick={() => go("projects")} className="text-sm font-bold text-[var(--accent)]">全部项目</button>
</div>
<ul className="mt-3 space-y-2">
{sorted.slice(0, 5).map((p) => {
const info = dueInfo(p, today);
return (
<li key={p.id} className="flex items-center gap-3 rounded-2xl bg-[var(--surface)] px-4 py-3.5 shadow-sm">
<span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: p.color}} />
<div className="min-w-0 flex-1">
<p className="truncate font-bold">{p.name}</p>
<p className="text-xs text-[var(--dim)]">{p.category} · 每 {p.cycleDays} 天{p.nextAppointment? ` · 预约 ${fmtDate(p.nextAppointment)}`: ""}</p>
</div>
<span className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${info.tone === "over"? "bg-red-100 text-red-600": info.tone === "soon"? "bg-amber-100 text-amber-700": "bg-[var(--surface2)] text-[var(--dim)]"}`}>{info.label}</span>
</li>
);
})}
</ul>
</section>
)}

{data.posts[0] && (
<section aria-label="最新动态" className="mt-7">
<div className="flex items-baseline justify-between">
<h2 className="text-xl font-extrabold">最新动态</h2>
<button type="button" onClick={() => go("feed")} className="text-sm font-bold text-[var(--accent)]">去动态页</button>
</div>
<div className="mt-3 rounded-2xl bg-[var(--surface)] p-4 shadow-sm">
<p className="leading-6">{data.posts[0].text}</p>
<p className="mt-2 text-xs text-[var(--dim)]">{data.posts[0].tag} · {data.posts[0].mood} · {data.posts[0].likes} 个赞</p>
</div>
</section>
)}
</div>
);
}

const emptyForm = { name: "", category: "美甲", cycleDays: 28, lastDate: "", nextAppointment: "", appointmentTime: "", shop: "", price: 0, color: COLORS[0]!, note: ""};

function Projects({ data, today, invalidate, onErr, setNotice}: Common & { today: string; setNotice: (s: string) => void}) {
const [form, setForm] = useState(emptyForm);
const [editingId, setEditingId] = useState<number | null>(null);
const [showForm, setShowForm] = useState(data.projects.length === 0);
const [formError, setFormError] = useState("");
const [doneId, setDoneId] = useState<number | null>(null);
const [doneCost, setDoneCost] = useState("");
const [doneDate, setDoneDate] = useState(today);
const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

const save = useMutation({
mutationFn: () => api.upsertProject({ id: editingId,...form, name: form.name.trim()}),
onSuccess: () => { invalidate(); setForm(emptyForm); setEditingId(null); setShowForm(false); setNotice(editingId? "项目已更新": "项目已添加，到期前会提醒你");},
onError: onErr,
});
const remove = useMutation({ mutationFn: (id: number) => api.deleteProject({ id}), onSuccess: () => { invalidate(); setConfirmDelete(null);}, onError: onErr});
const markDone = useMutation({
mutationFn: (p: Project) => api.markDone({ projectId: p.id, date: doneDate, cost: Number(doneCost) || 0, shop: p.shop, note: ""}),
onSuccess: () => { invalidate(); setDoneId(null); setNotice("完成啦，+1 张扭蛋券、+20 积分，去扭蛋页抽奖吧");},
onError: onErr,
});
const removeRecord = useMutation({ mutationFn: (id: number) => api.deleteRecord({ id}), onSuccess: invalidate, onError: onErr});

const submit = (e: FormEvent) => {
e.preventDefault();
if (!form.name.trim()) { setFormError("先给项目起个名字，比如「猫眼美甲」"); return;}
setFormError("");
save.mutate();
};
const startEdit = (p: Project) => {
setEditingId(p.id);
setForm({ name: p.name, category: p.category, cycleDays: p.cycleDays, lastDate: p.lastDate, nextAppointment: p.nextAppointment, appointmentTime: p.appointmentTime, shop: p.shop, price: p.price, color: p.color, note: p.note});
setShowForm(true);
};

const month = today.slice(0, 7);
const monthRecords = data.records.filter((r) => r.date.startsWith(month));
const byCat = useMemo(() => {
const map = new Map<string, number>();
for (const r of monthRecords) map.set(r.category, (map.get(r.category)?? 0) + r.cost);
return [...map.entries()].sort((a, b) => b[1] - a[1]);
}, [data.records, month]);
const maxCat = byCat[0]?.[1]?? 1;

const inputCls = "mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5";
return (
<div className="pt-6">
<div className="flex items-center justify-between gap-3">
<h1 className="text-3xl font-extrabold">美容项目</h1>
<button type="button" onClick={() => { setShowForm(!showForm); setEditingId(null); setForm(emptyForm);}} className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-extrabold text-[var(--on-accent)]">{showForm? "收起": "+ 新项目"}</button>
</div>
<p className="mt-2 text-sm text-[var(--dim)]">记下上次日期和周期，到期自动提醒；点「完成了」记花费并得扭蛋券。</p>

{showForm && (
<form onSubmit={submit} className="mt-4 rounded-3xl bg-[var(--surface)] p-5 shadow-sm" aria-label={editingId? "编辑项目": "新增项目"}>
<h2 className="text-lg font-extrabold">{editingId? "编辑项目": "新增项目"}</h2>
<label className="mt-4 block text-sm font-bold" htmlFor="pj-name">项目名 *</label>
<input id="pj-name" className={inputCls} placeholder="例如：猫眼美甲 / 烫睫毛 / 补水护肤" value={form.name} {...FIELDS.upsertProject.name} onChange={(e) => setForm({...form, name: e.target.value})} />
{formError && <p role="alert" className="mt-1.5 text-sm font-medium text-red-500">{formError}</p>}
<p className="mt-4 text-sm font-bold">类别</p>
<div className="mt-2 flex flex-wrap gap-2">
{CATEGORIES.map((c) => (
<button key={c} type="button" aria-pressed={form.category === c} onClick={() => setForm({...form, category: c})}
className={`rounded-full px-4 py-2 text-sm font-medium ${form.category === c? "bg-[var(--accent)] text-[var(--on-accent)]": "border border-[var(--border)] text-[var(--dim)]"}`}>{c}</button>
))}
</div>
<div className="mt-4 grid grid-cols-2 gap-3">
<div>
<label className="block text-sm font-bold" htmlFor="pj-cycle">周期（天）</label>
<input id="pj-cycle" {...FIELDS.upsertProject.cycleDays} type="number" className={inputCls} value={form.cycleDays} onChange={(e) => setForm({...form, cycleDays: Math.max(1, Number(e.target.value) || 1)})} />
</div>
<div>
<label className="block text-sm font-bold" htmlFor="pj-price">参考价格（元）</label>
<input id="pj-price" {...FIELDS.upsertProject.price} type="number" className={inputCls} value={form.price || ""} placeholder="0" onChange={(e) => setForm({...form, price: Number(e.target.value) || 0})} />
</div>
<div>
<label className="block text-sm font-bold" htmlFor="pj-last">上次做的日期</label>
<input id="pj-last" type="date" className={inputCls} value={form.lastDate} onChange={(e) => setForm({...form, lastDate: e.target.value})} />
</div>
<div>
<label className="block text-sm font-bold" htmlFor="pj-shop">常去的店</label>
<input id="pj-shop" className={inputCls} placeholder="店名" value={form.shop} {...FIELDS.upsertProject.shop} onChange={(e) => setForm({...form, shop: e.target.value})} />
</div>
<div>
<label className="block text-sm font-bold" htmlFor="pj-appt">下次预约日期</label>
<input id="pj-appt" type="date" className={inputCls} value={form.nextAppointment} onChange={(e) => setForm({...form, nextAppointment: e.target.value})} />
</div>
<div>
<label className="block text-sm font-bold" htmlFor="pj-time">预约时间</label>
<input id="pj-time" type="time" className={inputCls} value={form.appointmentTime} onChange={(e) => setForm({...form, appointmentTime: e.target.value})} />
</div>
</div>
<label className="mt-4 block text-sm font-bold" htmlFor="pj-note">备注</label>
<input id="pj-note" className={inputCls} placeholder="例如：下次试法式款 / 卷翘度选自然款" value={form.note} {...FIELDS.upsertProject.note} onChange={(e) => setForm({...form, note: e.target.value})} />
<p className="mt-4 text-sm font-bold">标记颜色</p>
<div className="mt-2 flex flex-wrap gap-2">
{COLORS.map((c) => (
<button key={c} type="button" aria-label={`颜色 ${c}`} aria-pressed={form.color === c} onClick={() => setForm({...form, color: c})}
className={`h-9 w-9 rounded-full ${form.color === c? "ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--surface)]": ""}`} style={{ background: c}} />
))}
</div>
<button type="submit" disabled={save.isPending} className="mt-5 w-full rounded-full bg-[var(--accent)] py-3 font-extrabold text-[var(--on-accent)] disabled:opacity-50">{save.isPending? "保存中…": editingId? "保存修改": "添加这个项目"}</button>
</form>
)}

{data.projects.length === 0 &&!showForm && <p className="mt-8 text-center text-[var(--dim)]">还没有项目，点右上角「+ 新项目」添加第一个。</p>}

<ul className="mt-5 space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
{data.projects.map((p) => {
const info = dueInfo(p, today);
return (
<li key={p.id} className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
<div className="flex items-start gap-3">
<span aria-hidden className="mt-1.5 h-4 w-4 shrink-0 rounded-full" style={{ background: p.color}} />
<div className="min-w-0 flex-1">
<h3 className="truncate text-lg font-extrabold">{p.name}</h3>
<p className="mt-0.5 text-sm text-[var(--dim)]">{p.category} · 每 {p.cycleDays} 天{p.price? ` · 约 ${money(p.price)}`: ""}{p.shop? ` · ${p.shop}`: ""}</p>
</div>
<span className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${info.tone === "over"? "bg-red-100 text-red-600": info.tone === "soon"? "bg-amber-100 text-amber-700": "bg-[var(--surface2)] text-[var(--dim)]"}`}>{info.label}</span>
</div>
<div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--surface2)]" role="progressbar" aria-valuenow={info.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${p.name}周期进度`}>
<div className="h-full rounded-full" style={{ width: `${info.pct}%`, background: p.color}} />
</div>
<p className="mt-2 text-sm text-[var(--dim)]">
上次 {p.lastDate? fmtDate(p.lastDate): "未记录"}{info.due? ` · 建议 ${fmtDate(info.due)} 前`: ""}
{p.nextAppointment? ` · 已预约 ${fmtDate(p.nextAppointment)}${p.appointmentTime? ` ${p.appointmentTime}`: ""}`: ""}
</p>
{p.note && <p className="mt-1 text-sm text-[var(--dim)]">备注：{p.note}</p>}

{doneId === p.id? (
<div className="mt-4 rounded-2xl bg-[var(--surface2)] p-4">
<p className="font-bold">记录这次完成</p>
<div className="mt-3 grid grid-cols-2 gap-3">
<div>
<label className="block text-sm font-bold" htmlFor={`done-date-${p.id}`}>完成日期</label>
<input id={`done-date-${p.id}`} type="date" className={inputCls} value={doneDate} onChange={(e) => setDoneDate(e.target.value)} />
</div>
<div>
<label className="block text-sm font-bold" htmlFor={`done-cost-${p.id}`}>实际花费（元）</label>
<input id={`done-cost-${p.id}`} {...FIELDS.markDone.cost} type="number" className={inputCls} value={doneCost} placeholder={String(p.price || 0)} onChange={(e) => setDoneCost(e.target.value)} />
</div>
</div>
<div className="mt-3 flex gap-2">
<button type="button" disabled={markDone.isPending ||!doneDate} onClick={() => markDone.mutate(p)} className="flex-1 rounded-full bg-[var(--accent)] py-2.5 font-extrabold text-[var(--on-accent)] disabled:opacity-50">确认完成 +扭蛋券</button>
<button type="button" onClick={() => setDoneId(null)} className="rounded-full border border-[var(--border)] px-4 py-2.5 font-bold">取消</button>
</div>
</div>
): (
<div className="mt-4 flex flex-wrap gap-2">
<button type="button" onClick={() => { setDoneId(p.id); setDoneCost(p.price? String(p.price): ""); setDoneDate(today);}} className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-extrabold text-[var(--on-accent)]">完成了</button>
<button type="button" onClick={() => startEdit(p)} className="rounded-full border border-[var(--border)] px-4 py-2.5 font-bold">编辑 / 预约</button>
{confirmDelete === p.id? (
<button type="button" disabled={remove.isPending} onClick={() => remove.mutate(p.id)} className="rounded-full bg-red-500 px-4 py-2.5 font-bold text-white">确认删除</button>
): (
<button type="button" onClick={() => setConfirmDelete(p.id)} className="rounded-full px-3 py-2.5 font-medium text-[var(--dim)]">删除</button>
)}
</div>
)}
</li>
);
})}
</ul>

<section aria-label="花费记录" className="mt-8">
<h2 className="text-xl font-extrabold">花费记录</h2>
<p className="mt-1 text-sm text-[var(--dim)]">本月共 {money(monthRecords.reduce((s, r) => s + r.cost, 0))} · 累计 {money(data.records.reduce((s, r) => s + r.cost, 0))}</p>
{byCat.length > 0 && (
<ul className="mt-3 space-y-2">
{byCat.map(([cat, amt]) => (
<li key={cat} className="flex items-center gap-3 text-sm">
<span className="w-12 shrink-0 font-bold">{cat}</span>
<span className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--surface2)]"><span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.round((amt / maxCat) * 100)}%`}} /></span>
<span className="w-16 shrink-0 text-right tabular-nums">{money(amt)}</span>
</li>
))}
</ul>
)}
{data.records.length === 0? (
<p className="mt-4 rounded-2xl border border-dashed border-[var(--border)] p-5 text-center text-sm text-[var(--dim)]">还没有花费记录。完成一个项目后点「完成了」，花费会自动记到这里。</p>
): (
<ul className="mt-4 space-y-2">
{data.records.slice(0, 20).map((r) => (
<li key={r.id} className="flex items-center gap-3 rounded-2xl bg-[var(--surface)] px-4 py-3 shadow-sm">
<div className="min-w-0 flex-1">
<p className="truncate font-bold">{r.projectName}</p>
<p className="text-xs text-[var(--dim)]">{fmtDate(r.date)} · {r.category}{r.shop? ` · ${r.shop}`: ""}{r.note? ` · ${r.note}`: ""}</p>
</div>
<span className="font-extrabold tabular-nums">{money(r.cost)}</span>
<button type="button" aria-label={`删除记录 ${r.projectName}`} disabled={removeRecord.isPending} onClick={() => removeRecord.mutate(r.id)} className="px-2 py-2 text-[var(--dim)]">✕</button>
</li>
))}
</ul>
)}
</section>
</div>
);
}

function Feed({ data, invalidate, onErr}: Common) {
const [text, setText] = useState("");
const [mood, setMood] = useState("开心");
const [tag, setTag] = useState("日常");
const [error, setError] = useState("");
const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
const post = useMutation({
mutationFn: () => api.addPost({ text: text.trim(), mood, tag}),
onSuccess: () => { invalidate(); setText("");},
onError: onErr,
});
const like = useMutation({ mutationFn: (id: number) => api.toggleLike({ id}), onSuccess: invalidate, onError: onErr});
const remove = useMutation({ mutationFn: (id: number) => api.deletePost({ id}), onSuccess: () => { invalidate(); setConfirmDelete(null);}, onError: onErr});
const submit = (e: FormEvent) => {
e.preventDefault();
if (!text.trim()) { setError("先写点什么再发布吧"); return;}
setError("");
post.mutate();
};
return (
<div className="pt-6">
<h1 className="text-3xl font-extrabold">私人动态</h1>
<p className="mt-2 text-sm leading-6 text-[var(--dim)]">只属于你的小圈子：记录变美瞬间，几位虚构的 AI 好友会来点赞评论陪伴（不是真人）。</p>
<form onSubmit={submit} className="mt-4 rounded-3xl bg-[var(--surface)] p-5 shadow-sm" aria-label="发布动态">
<label className="block text-sm font-bold" htmlFor="post-text">这一刻想说什么？</label>
<textarea id="post-text" className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5" rows={3} {...FIELDS.addPost.text}
placeholder="例如：新做的美甲在阳光下会变色…" value={text} onChange={(e) => setText(e.target.value)} />
{error && <p role="alert" className="mt-1.5 text-sm font-medium text-red-500">{error}</p>}
<div className="mt-3 flex flex-wrap items-center gap-2">
<span className="text-sm font-bold">心情</span>
{MOODS.map((m) => (
<button key={m} type="button" aria-pressed={mood === m} onClick={() => setMood(m)}
className={`rounded-full px-3.5 py-1.5 text-sm ${mood === m? "bg-[var(--accent)] font-bold text-[var(--on-accent)]": "border border-[var(--border)] text-[var(--dim)]"}`}>{m}</button>
))}
</div>
<div className="mt-2.5 flex flex-wrap items-center gap-2">
<span className="text-sm font-bold">话题</span>
{TAGS.map((t) => (
<button key={t} type="button" aria-pressed={tag === t} onClick={() => setTag(t)}
className={`rounded-full px-3.5 py-1.5 text-sm ${tag === t? "bg-[var(--mint)] font-bold text-white": "border border-[var(--border)] text-[var(--dim)]"}`}>{t}</button>
))}
</div>
<button type="submit" disabled={post.isPending} className="mt-4 w-full rounded-full bg-[var(--accent)] py-3 font-extrabold text-[var(--on-accent)] disabled:opacity-50">{post.isPending? "发布中…": "发布动态"}</button>
</form>

{data.posts.length === 0 && <p className="mt-8 text-center text-[var(--dim)]">还没有动态，发第一条记录你的变美瞬间吧。</p>}
<ul className="mt-5 space-y-3">
{data.posts.map((p) => (
<li key={p.id} className="rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
<div className="flex items-center gap-3">
<span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent)] font-extrabold text-[var(--on-accent)]">{(data.profile.nickname || "我").slice(0, 1)}</span>
<div className="flex-1">
<p className="font-extrabold">{data.profile.nickname || "我"}</p>
<p className="text-xs text-[var(--dim)]">{new Date(p.createdAt).toLocaleDateString("zh-CN")} · {p.tag} · {p.mood}</p>
</div>
{confirmDelete === p.id? (
<button type="button" disabled={remove.isPending} onClick={() => remove.mutate(p.id)} className="rounded-full bg-red-500 px-3 py-1.5 text-sm font-bold text-white">确认删除</button>
): (
<button type="button" aria-label="删除这条动态" onClick={() => setConfirmDelete(p.id)} className="px-2 py-2 text-[var(--dim)]">✕</button>
)}
</div>
<p className="mt-3 leading-6">{p.text}</p>
<button type="button" aria-pressed={p.liked} disabled={like.isPending} onClick={() => like.mutate(p.id)}
className={`mt-3 rounded-full px-4 py-2 text-sm font-extrabold ${p.liked? "bg-[var(--accent)] text-[var(--on-accent)]": "bg-[var(--surface2)] text-[var(--accent)]"}`}>
♥ {p.likes}
</button>
{p.comments.length > 0 && (
<ul className="mt-3 space-y-2 rounded-2xl bg-[var(--bg)] p-3.5">
{p.comments.map((c, i) => (
<li key={i} className="flex items-start gap-2.5 text-sm">
<span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white" style={{ background: c.color}}>{c.name.slice(0, 1)}</span>
<p><span className="font-bold">{c.name}</span><span className="text-[var(--dim)]">（AI 好友）</span>：{c.text}</p>
</li>
))}
</ul>
)}
</li>
))}
</ul>
</div>
);
}

function Gacha({ data, invalidate, onErr, go}: Common & { go: (t: Tab) => void}) {
const [result, setResult] = useState<{ emoji: string; name: string; rarity: string; desc: string} | null>(null);
const [error, setError] = useState("");
const [spinning, setSpinning] = useState(false);
const draw = useMutation({
mutationFn: () => api.drawGacha({}),
onSuccess: (r) => {
invalidate();
setSpinning(false);
if (r.ok && r.prize) { setResult(r.prize); setError("");}
else { setResult(null); setError(r.error?? "抽奖失败");}
},
onError: (e) => { setSpinning(false); onErr(e);},
});
const owned = data.prizes.filter((p) => p.count > 0).length;
const capsuleColors = ["#e75480", "#f2b84b", "#3aa88a", "#7a6fd0", "#4a90c4", "#e2703a", "#c44a7a", "#8a9a5b", "#f27ba3", "#5bc0b7"];
return (
<div className="pt-6">
<h1 className="text-3xl font-extrabold">美丽扭蛋机</h1>
<p className="mt-2 text-sm leading-6 text-[var(--dim)]">完成一个美容项目、或打卡全部每日任务，就能得 1 张扭蛋券。奖品是虚拟装饰与称号，收集在下面的柜子里。</p>

<section aria-label="扭蛋机" className="mt-5 rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
<div className={`relative mx-auto flex h-52 max-w-xs flex-wrap content-center items-center justify-center gap-2 overflow-hidden rounded-[2rem] border-4 border-[var(--border)] bg-[var(--surface2)] p-4 ${spinning? "wiggle": ""}`}>
{capsuleColors.concat(capsuleColors).map((c, i) => (
<span key={i} aria-hidden className="h-9 w-9 rounded-full shadow-inner" style={{ background: `linear-gradient(180deg, ${c} 50%, #fff 50%)`}} />
))}
</div>
<div className="mx-auto mt-3 h-3 max-w-[10rem] rounded-full bg-[var(--border)]" aria-hidden />
{result &&!spinning && (
<div className="capsule-pop mx-auto mt-4 max-w-xs rounded-3xl bg-[var(--surface2)] p-5 text-center" role="status">
<p className="text-6xl" aria-hidden>{result.emoji}</p>
<p className="mt-2 text-xl font-extrabold">{result.name}</p>
<p className="mt-1 text-sm font-bold text-[var(--accent)]">{result.rarity}</p>
<p className="mt-1 text-sm text-[var(--dim)]">{result.desc}</p>
</div>
)}
{error && <p role="alert" className="mt-4 text-center text-sm font-medium text-red-500">{error}</p>}
<p className="mt-4 text-center text-sm text-[var(--dim)]">扭蛋券 <span className="text-lg font-extrabold text-[var(--text)]">{data.profile.tickets}</span> 张 · 已收集 {owned}/{data.prizes.length} 种</p>
<button type="button" disabled={draw.isPending}
onClick={() => { setSpinning(true); setResult(null); setError(""); setTimeout(() => draw.mutate(), 550);}}
className="mt-3 w-full rounded-full bg-[var(--accent)] py-3.5 text-lg font-extrabold text-[var(--on-accent)] disabled:opacity-50">
{draw.isPending || spinning? "扭蛋滚动中…": data.profile.tickets > 0? "扭一次（消耗 1 张券）": "没券啦，先去完成项目"}
</button>
{data.profile.tickets === 0 && (
<button type="button" onClick={() => go("projects")} className="mt-2 w-full rounded-full border border-[var(--border)] py-3 font-bold">去项目页记录完成</button>
)}
</section>

<section aria-label="收藏柜" className="mt-7">
<h2 className="text-xl font-extrabold">收藏柜</h2>
<ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
{data.prizes.map((p) => (
<li key={p.id} className={`rounded-3xl p-4 text-center shadow-sm ${p.count > 0? "bg-[var(--surface)]": "bg-[var(--surface)] opacity-45"}`}>
<p className="text-4xl" aria-hidden>{p.count > 0? p.emoji: "？"}</p>
<p className="mt-2 font-extrabold">{p.count > 0? p.name: "未收集"}</p>
<p className="mt-0.5 text-xs font-bold text-[var(--accent)]">{p.rarity}{p.count > 1? ` · ×${p.count}`: ""}</p>
<p className="mt-1 text-xs leading-4 text-[var(--dim)]">{p.count > 0? p.desc: "扭出来就知道啦"}</p>
</li>
))}
</ul>
</section>
</div>
);
}

function Me({ data, today, invalidate, onErr, setNotice}: Common & { today: string; setNotice: (s: string) => void}) {
const [nickname, setNickname] = useState(data.profile.nickname);
const [motto, setMotto] = useState(data.profile.motto);
const [focus, setFocus] = useState<string[]>(data.profile.focus);
const [newTask, setNewTask] = useState("");
const [taskError, setTaskError] = useState("");
const [cycleDate, setCycleDate] = useState(today);
const [confirmClear, setConfirmClear] = useState(false);

const save = useMutation({ mutationFn: () => api.saveProfile({ nickname: nickname.trim(), motto: motto.trim(), focus}), onSuccess: () => { invalidate(); setNotice("资料已保存");}, onError: onErr});
const examples = useMutation({ mutationFn: () => api.loadExamples({ today}), onSuccess: () => { invalidate(); setNotice("示例数据已载入，以「示例·」开头");}, onError: onErr});
const clear = useMutation({ mutationFn: () => api.clearExamples({}), onSuccess: () => { invalidate(); setConfirmClear(false); setNotice("示例已清空，你自己的记录都在");}, onError: onErr});
const addTask = useMutation({ mutationFn: () => api.addTask({ title: newTask.trim()}), onSuccess: () => { invalidate(); setNewTask("");}, onError: onErr});
const deleteTask = useMutation({ mutationFn: (id: number) => api.deleteTask({ id}), onSuccess: invalidate, onError: onErr});
const addCycle = useMutation({ mutationFn: () => api.addCycle({ startDate: cycleDate, note: ""}), onSuccess: () => { invalidate(); setNotice("周期已记录");}, onError: onErr});
const deleteCycle = useMutation({ mutationFn: (id: number) => api.deleteCycle({ id}), onSuccess: invalidate, onError: onErr});

const sortedCycles = [...data.cycles].sort((a, b) => a.startDate.localeCompare(b.startDate));
const intervals: number[] = [];
for (let i = 1; i < sortedCycles.length; i++) intervals.push(diffDays(sortedCycles[i]!.startDate, sortedCycles[i - 1]!.startDate));
const avg = intervals.length? Math.round(intervals.reduce((s, n) => s + n, 0) / intervals.length): 28;
const lastCycle = sortedCycles[sortedCycles.length - 1];
const nextCycle = lastCycle? addDays(lastCycle.startDate, avg): "";

const inputCls = "mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5";
return (
<div className="pt-6">
<h1 className="text-3xl font-extrabold">我的</h1>
<div className="mt-4 grid grid-cols-3 gap-3 text-center">
{[[`${data.projects.length}`, "美容项目"], [`${data.profile.tickets}`, "扭蛋券"], [`${data.profile.points}`, "美丽积分"]].map(([v, l]) => (
<div key={l} className="rounded-2xl bg-[var(--surface)] px-2 py-4 shadow-sm">
<p className="text-xl font-extrabold tabular-nums">{v}</p>
<p className="mt-1 text-xs text-[var(--dim)]">{l}</p>
</div>
))}
</div>

<section aria-label="我的资料" className="mt-6 rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
<h2 className="text-lg font-extrabold">我的资料</h2>
<label className="mt-4 block text-sm font-bold" htmlFor="me-nick">昵称</label>
<input id="me-nick" className={inputCls} value={nickname} {...FIELDS.saveProfile.nickname} placeholder="例如：小桃" onChange={(e) => setNickname(e.target.value)} />
<label className="mt-4 block text-sm font-bold" htmlFor="me-motto">一句话签名</label>
<input id="me-motto" className={inputCls} value={motto} {...FIELDS.saveProfile.motto} placeholder="例如：慢慢变美，稳稳发光" onChange={(e) => setMotto(e.target.value)} />
<p className="mt-4 text-sm font-bold">常做的项目</p>
<div className="mt-2 flex flex-wrap gap-2">
{CATEGORIES.map((c) => (
<button key={c} type="button" aria-pressed={focus.includes(c)} onClick={() => setFocus(focus.includes(c)? focus.filter((f) => f!== c): [...focus, c])}
className={`rounded-full px-4 py-2 text-sm font-medium ${focus.includes(c)? "bg-[var(--accent)] text-[var(--on-accent)]": "border border-[var(--border)] text-[var(--dim)]"}`}>{c}</button>
))}
</div>
<button type="button" disabled={save.isPending} onClick={() => save.mutate()} className="mt-5 w-full rounded-full bg-[var(--accent)] py-3 font-extrabold text-[var(--on-accent)] disabled:opacity-50">保存资料</button>
</section>

<section aria-label="周期记录" className="mt-6 rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
<h2 className="text-lg font-extrabold">周期记录（可选）</h2>
<p className="mt-1.5 text-sm leading-6 text-[var(--dim)]">记录生理周期开始日，帮你避开敏感期安排护肤和项目。只存在你自己的空间里。</p>
{lastCycle? (
<p className="mt-3 rounded-2xl bg-[var(--surface2)] p-4 text-sm leading-6">
上次开始：<strong>{fmtDate(lastCycle.startDate)}</strong>（{diffDays(today, lastCycle.startDate)} 天前）<br />
平均周期约 {avg} 天，预计下次 <strong>{fmtDate(nextCycle)}</strong>
{diffDays(nextCycle, today) >= 0? `（还有 ${diffDays(nextCycle, today)} 天）`: `（已过 ${-diffDays(nextCycle, today)} 天）`}
</p>
): <p className="mt-3 text-sm text-[var(--dim)]">还没有记录，需要时再记，不记也不影响其他功能。</p>}
<div className="mt-4 flex gap-2">
<div className="flex-1">
<label className="sr-only" htmlFor="cycle-date">周期开始日期</label>
<input id="cycle-date" type="date" className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5" value={cycleDate} onChange={(e) => setCycleDate(e.target.value)} />
</div>
<button type="button" disabled={addCycle.isPending ||!cycleDate} onClick={() => addCycle.mutate()} className="rounded-full bg-[var(--mint)] px-5 py-2.5 font-extrabold text-white disabled:opacity-50">记一次</button>
</div>
{data.cycles.length > 0 && (
<ul className="mt-3 space-y-1.5">
{data.cycles.slice(0, 6).map((c) => (
<li key={c.id} className="flex items-center justify-between text-sm">
<span>{fmtDate(c.startDate)}{c.note? ` · ${c.note}`: ""}</span>
<button type="button" aria-label={`删除 ${c.startDate} 的周期记录`} disabled={deleteCycle.isPending} onClick={() => deleteCycle.mutate(c.id)} className="px-2 py-1.5 text-[var(--dim)]">✕</button>
</li>
))}
</ul>
)}
</section>

<section aria-label="每日任务管理" className="mt-6 rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
<h2 className="text-lg font-extrabold">每日打卡任务</h2>
<ul className="mt-3 space-y-1.5">
{data.tasks.map((t) => (
<li key={t.id} className="flex items-center justify-between gap-2 text-sm">
<span className="font-medium">{t.title}</span>
<button type="button" aria-label={`删除任务 ${t.title}`} disabled={deleteTask.isPending} onClick={() => deleteTask.mutate(t.id)} className="px-2 py-1.5 text-[var(--dim)]">✕</button>
</li>
))}
</ul>
<form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!newTask.trim()) { setTaskError("先写任务名"); return;} setTaskError(""); addTask.mutate();}}>
<div className="flex-1">
<label className="sr-only" htmlFor="new-task">新任务名</label>
<input id="new-task" className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5" placeholder="例如：涂身体乳" value={newTask} {...FIELDS.addTask.title} onChange={(e) => setNewTask(e.target.value)} />
</div>
<button type="submit" disabled={addTask.isPending} className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-extrabold text-[var(--on-accent)] disabled:opacity-50">添加</button>
</form>
{taskError && <p role="alert" className="mt-1.5 text-sm font-medium text-red-500">{taskError}</p>}
</section>

<section aria-label="示例数据" className="mt-6 rounded-3xl bg-[var(--surface)] p-5 shadow-sm">
<h2 className="text-lg font-extrabold">示例数据</h2>
<p className="mt-1.5 text-sm leading-6 text-[var(--dim)]">示例都以「示例·」开头，载入看看用法，看懂后一键清空，不影响你自己的记录。</p>
<div className="mt-4 flex flex-wrap gap-2">
<button type="button" disabled={examples.isPending} onClick={() => examples.mutate()} className="rounded-full border border-[var(--border)] px-5 py-2.5 font-bold disabled:opacity-50">载入示例数据</button>
{data.hasExamples && (confirmClear? (
<button type="button" disabled={clear.isPending} onClick={() => clear.mutate()} className="rounded-full bg-red-500 px-5 py-2.5 font-bold text-white disabled:opacity-50">确认清空示例</button>
): (
<button type="button" onClick={() => setConfirmClear(true)} className="rounded-full px-4 py-2.5 font-bold text-red-500">一键清空示例</button>
))}
</div>
</section>
<p className="mt-6 text-center text-xs leading-5 text-[var(--dim)]">数据只存在你自己的空间里。动态里的 AI 好友为虚构陪伴角色，不是真人。</p>
</div>
);
}
