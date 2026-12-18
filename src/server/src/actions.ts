import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq, and } from "drizzle-orm";
import * as schema from "./schema";

export const PRIZES = [
{ id: "ribbon", name: "粉色蝴蝶结", emoji: "🎀", rarity: "普通", weight: 22, desc: "别在主页角落的可爱装饰"},
{ id: "lipstick", name: "草莓唇膏", emoji: "💄", rarity: "普通", weight: 20, desc: "虚拟化妆包收藏"},
{ id: "mask", name: "珍珠面膜", emoji: "🫧", rarity: "普通", weight: 18, desc: "今晚记得敷面膜的提醒贴"},
{ id: "nail", name: "猫眼甲油", emoji: "💅", rarity: "稀有", weight: 12, desc: "下次美甲灵感：猫眼光泽"},
{ id: "perfume", name: "樱花香水", emoji: "🌸", rarity: "稀有", weight: 10, desc: "主页飘起淡淡樱花香（想象中）"},
{ id: "mirror", name: "复古化妆镜", emoji: "🪞", rarity: "稀有", weight: 8, desc: "梳妆台升级装饰"},
{ id: "crown", name: "闪亮小皇冠", emoji: "👑", rarity: "史诗", weight: 6, desc: "今日公主称号"},
{ id: "diamond", name: "钻石耳钉", emoji: "💎", rarity: "传说", weight: 4, desc: "扭蛋机里最闪的那颗"},
] as const;

const FRIENDS = [
{ name: "桃桃", color: "#e75480", lines: ["哇，这个状态绝了！", "今天的你闪闪发光✨", "求同款，求链接！"]},
{ name: "小葵", color: "#f2b84b", lines: ["记录下来就是仪式感", "坚持打卡的人最美", "这条我先收藏了"]},
{ name: "薄荷", color: "#3aa88a", lines: ["皮肤在发光诶", "慢慢变好，稳稳的", "护肤这件事你赢了"]},
{ name: "星野", color: "#7a6fd0", lines: ["氛围感拉满", "下次一起去做项目呀", "这张状态可以封神"]},
];

const DEFAULT_TASKS = ["涂防晒", "敷面膜 / 湿敷", "喝够 8 杯水", "涂护手霜", "早睡不熬夜"];

function offsetDate(today: string, days: number): string {
const d = new Date(`${today}T00:00:00`);
d.setDate(d.getDate() + days);
const p = (n: number) => String(n).padStart(2, "0");
return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function ensureProfile(ctx: Ctx) {
const db = ctx.db<typeof schema>();
const rows = await db.select().from(schema.profile);
if (!rows[0]) {
await db.insert(schema.profile).values({ id: 1});
const again = await db.select().from(schema.profile);
return again[0]!;
}
return rows[0];
}

async function ensureTasks(ctx: Ctx) {
const db = ctx.db<typeof schema>();
const rows = await db.select().from(schema.tasks);
if (rows.length === 0) {
await db.insert(schema.tasks).values(DEFAULT_TASKS.map((title, i) => ({ title, sort: i})));
}
}

const projectShape = z.object({
id: z.number(), name: z.string(), category: z.string(), cycleDays: z.number(),
lastDate: z.string(), nextAppointment: z.string(), appointmentTime: z.string(),
shop: z.string(), price: z.number(), color: z.string(), note: z.string(), isExample: z.boolean(),
});
const ok = z.object({ ok: z.boolean()});

export const Actions = {
getState: defineAction({
description: "读取美容日程全部数据：资料、项目、花费记录、每日任务、动态、扭蛋收藏与周期记录。",
request: z.object({ today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}),
response: z.object({
profile: z.object({ nickname: z.string(), motto: z.string(), focus: z.array(z.string()), onboarded: z.boolean(), tickets: z.number(), points: z.number()}),
projects: z.array(projectShape),
records: z.array(z.object({ id: z.number(), projectId: z.number().nullable(), projectName: z.string(), category: z.string(), date: z.string(), cost: z.number(), shop: z.string(), note: z.string(), isExample: z.boolean()})),
tasks: z.array(z.object({ id: z.number(), title: z.string(), isExample: z.boolean(), doneToday: z.boolean()})),
posts: z.array(z.object({ id: z.number(), text: z.string(), mood: z.string(), tag: z.string(), likes: z.number(), liked: z.boolean(), comments: z.array(z.object({ name: z.string(), color: z.string(), text: z.string()})), isExample: z.boolean(), createdAt: z.string()})),
prizes: z.array(z.object({ id: z.string(), name: z.string(), emoji: z.string(), rarity: z.string(), desc: z.string(), count: z.number()})),
cycles: z.array(z.object({ id: z.number(), startDate: z.string(), note: z.string(), isExample: z.boolean()})),
hasExamples: z.boolean(),
}),
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const prof = await ensureProfile(ctx);
await ensureTasks(ctx);
const [projects, records, tasks, logs, posts, inv, cycles] = await Promise.all([
db.select().from(schema.projects).orderBy(asc(schema.projects.id)),
db.select().from(schema.records).orderBy(desc(schema.records.date), desc(schema.records.id)),
db.select().from(schema.tasks).orderBy(asc(schema.tasks.sort), asc(schema.tasks.id)),
db.select().from(schema.taskLogs).where(eq(schema.taskLogs.date, args.today)),
db.select().from(schema.posts).orderBy(desc(schema.posts.id)),
db.select().from(schema.inventory),
db.select().from(schema.cycleLogs).orderBy(desc(schema.cycleLogs.startDate)),
]);
const doneIds = new Set(logs.map((l) => l.taskId));
const parse = <T,>(s: string, fb: T): T => { try { return JSON.parse(s) as T;} catch { return fb;}};
return {
profile: { nickname: prof.nickname, motto: prof.motto, focus: parse<string[]>(prof.focus, []), onboarded: prof.onboarded === 1, tickets: prof.tickets, points: prof.points},
projects: projects.map((p) => ({...p, isExample: p.isExample === 1, createdAt: undefined})).map(({ createdAt: _c,...rest}) => rest),
records: records.map((r) => ({...r, isExample: r.isExample === 1})),
tasks: tasks.map((t) => ({ id: t.id, title: t.title, isExample: t.isExample === 1, doneToday: doneIds.has(t.id)})),
posts: posts.map((p) => ({ id: p.id, text: p.text, mood: p.mood, tag: p.tag, likes: p.likes, liked: p.liked === 1, comments: parse<{ name: string; color: string; text: string}[]>(p.comments, []), isExample: p.isExample === 1, createdAt: p.createdAt.toISOString()})),
prizes: PRIZES.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, rarity: p.rarity, desc: p.desc, count: inv.find((i) => i.prizeId === p.id)?.count?? 0})),
cycles: cycles.map((c) => ({...c, isExample: c.isExample === 1})),
hasExamples: projects.some((p) => p.isExample === 1) || posts.some((p) => p.isExample === 1) || records.some((r) => r.isExample === 1),
};
},
}),

saveProfile: defineAction({
description: "保存昵称、签名与关注项目，并标记已完成首次引导。",
request: z.object({ nickname: z.string().trim().max(30), motto: z.string().trim().max(60), focus: z.array(z.string().max(20)).max(8)}),
response: ok,
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
await ensureProfile(ctx);
await db.update(schema.profile).set({ nickname: args.nickname, motto: args.motto, focus: JSON.stringify(args.focus), onboarded: 1}).where(eq(schema.profile.id, 1));
ctx.invalidateQueries();
return { ok: true};
},
}),

skipOnboarding: defineAction({
description: "跳过首次引导，直接进入主页。",
request: z.object({}),
response: ok,
async handler(ctx) {
const db = ctx.db<typeof schema>();
await ensureProfile(ctx);
await db.update(schema.profile).set({ onboarded: 1}).where(eq(schema.profile.id, 1));
ctx.invalidateQueries();
return { ok: true};
},
}),

upsertProject: defineAction({
description: "新增或编辑一个美容项目（美甲、烫睫毛、护肤、染发等）及其周期与下次预约。",
request: z.object({
id: z.number().int().nullable(),
name: z.string().trim().min(1, "项目名不能为空").max(40),
category: z.string().trim().min(1).max(20),
cycleDays: z.number().int().min(1).max(365),
lastDate: z.string().max(10), nextAppointment: z.string().max(10), appointmentTime: z.string().max(10),
shop: z.string().trim().max(40), price: z.number().min(0).max(100000),
color: z.string().max(20), note: z.string().trim().max(200),
}),
response: z.object({ id: z.number()}),
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const { id,...values} = args;
let outId = id?? 0;
if (id) {
await db.update(schema.projects).set(values).where(eq(schema.projects.id, id));
} else {
const [row] = await db.insert(schema.projects).values(values).returning();
outId = row?.id?? 0;
}
ctx.invalidateQueries();
return { id: outId};
},
}),

deleteProject: defineAction({
description: "删除一个美容项目（历史花费记录保留）。",
request: z.object({ id: z.number().int()}),
response: ok,
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
await db.delete(schema.projects).where(eq(schema.projects.id, args.id));
ctx.invalidateQueries();
return { ok: true};
},
}),

markDone: defineAction({
description: "记录某项目已完成：写入花费记录、更新上次日期，并奖励 1 张扭蛋券与积分。",
request: z.object({
projectId: z.number().int(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
cost: z.number().min(0).max(100000), shop: z.string().trim().max(40), note: z.string().trim().max(200),
}),
response: z.object({ ok: z.boolean(), tickets: z.number()}),
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const [proj] = await db.select().from(schema.projects).where(eq(schema.projects.id, args.projectId));
if (!proj) throw new Error("项目不存在，可能已被删除");
const prof = await ensureProfile(ctx);
await db.insert(schema.records).values({
projectId: proj.id, projectName: proj.name, category: proj.category,
date: args.date, cost: args.cost, shop: args.shop || proj.shop, note: args.note, isExample: proj.isExample,
});
await db.update(schema.projects).set({
lastDate: args.date,
nextAppointment: proj.nextAppointment && proj.nextAppointment <= args.date? "": proj.nextAppointment,
appointmentTime: proj.nextAppointment && proj.nextAppointment <= args.date? "": proj.appointmentTime,
}).where(eq(schema.projects.id, proj.id));
const tickets = prof.tickets + 1;
await db.update(schema.profile).set({ tickets, points: prof.points + 20}).where(eq(schema.profile.id, 1));
ctx.invalidateQueries();
return { ok: true, tickets};
},
}),

deleteRecord: defineAction({
description: "删除一条花费记录。",
request: z.object({ id: z.number().int()}),
response: ok,
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
await db.delete(schema.records).where(eq(schema.records.id, args.id));
ctx.invalidateQueries();
return { ok: true};
},
}),

addTask: defineAction({
description: "新增一个每日美容打卡任务。",
request: z.object({ title: z.string().trim().min(1, "任务名不能为空").max(40)}),
response: ok,
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const rows = await db.select().from(schema.tasks);
await db.insert(schema.tasks).values({ title: args.title, sort: rows.length});
ctx.invalidateQueries();
return { ok: true};
},
}),

deleteTask: defineAction({
description: "删除一个每日任务及其打卡记录。",
request: z.object({ id: z.number().int()}),
response: ok,
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
await db.delete(schema.taskLogs).where(eq(schema.taskLogs.taskId, args.id));
await db.delete(schema.tasks).where(eq(schema.tasks.id, args.id));
ctx.invalidateQueries();
return { ok: true};
},
}),

toggleTask: defineAction({
description: "切换今日任务完成状态；全部完成时奖励 1 张扭蛋券（每天一次）。",
request: z.object({ taskId: z.number().int(), today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}),
response: z.object({ done: z.boolean(), allDoneBonus: z.boolean()}),
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const [existing] = await db.select().from(schema.taskLogs)
.where(and(eq(schema.taskLogs.taskId, args.taskId), eq(schema.taskLogs.date, args.today)));
const prof = await ensureProfile(ctx);
let done = false;
let bonus = false;
if (existing) {
await db.delete(schema.taskLogs).where(eq(schema.taskLogs.id, existing.id));
await db.update(schema.profile).set({ points: Math.max(0, prof.points - 5)}).where(eq(schema.profile.id, 1));
} else {
await db.insert(schema.taskLogs).values({ taskId: args.taskId, date: args.today});
done = true;
const [allTasks, logs] = await Promise.all([
db.select().from(schema.tasks),
db.select().from(schema.taskLogs).where(eq(schema.taskLogs.date, args.today)),
]);
const doneIds = new Set(logs.map((l) => l.taskId));
if (allTasks.length > 0 && allTasks.every((t) => doneIds.has(t.id)) && prof.lastAllDoneDate!== args.today) {
bonus = true;
await db.update(schema.profile).set({ points: prof.points + 5, tickets: prof.tickets + 1, lastAllDoneDate: args.today}).where(eq(schema.profile.id, 1));
} else {
await db.update(schema.profile).set({ points: prof.points + 5}).where(eq(schema.profile.id, 1));
}
}
ctx.invalidateQueries();
return { done, allDoneBonus: bonus};
},
}),

addPost: defineAction({
description: "发布一条私人动态，虚构 AI 好友会点赞评论陪伴。",
request: z.object({ text: z.string().trim().min(1, "动态内容不能为空").max(500), mood: z.string().max(10), tag: z.string().max(20)}),
response: ok,
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const shuffled = [...FRIENDS].sort(() => Math.random() - 0.5).slice(0, 2 + Math.floor(Math.random() * 2));
const comments = shuffled.map((f) => ({ name: f.name, color: f.color, text: f.lines[Math.floor(Math.random() * f.lines.length)]?? f.lines[0]!}));
await db.insert(schema.posts).values({
text: args.text, mood: args.mood, tag: args.tag,
likes: 3 + Math.floor(Math.random() * 20), comments: JSON.stringify(comments),
});
ctx.invalidateQueries();
return { ok: true};
},
}),

toggleLike: defineAction({
description: "给自己的动态点赞或取消点赞。",
request: z.object({ id: z.number().int()}),
response: ok,
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const [post] = await db.select().from(schema.posts).where(eq(schema.posts.id, args.id));
if (post) {
const liked = post.liked === 1? 0: 1;
await db.update(schema.posts).set({ liked, likes: Math.max(0, post.likes + (liked? 1: -1))}).where(eq(schema.posts.id, args.id));
}
ctx.invalidateQueries();
return { ok: true};
},
}),

deletePost: defineAction({
description: "删除一条动态。",
request: z.object({ id: z.number().int()}),
response: ok,
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
await db.delete(schema.posts).where(eq(schema.posts.id, args.id));
ctx.invalidateQueries();
return { ok: true};
},
}),

drawGacha: defineAction({
description: "消耗 1 张扭蛋券抽一次扭蛋，奖品进入收藏柜。",
request: z.object({}),
response: z.object({
ok: z.boolean(), error: z.string().nullable(),
prize: z.object({ id: z.string(), name: z.string(), emoji: z.string(), rarity: z.string(), desc: z.string()}).nullable(),
tickets: z.number(),
}),
async handler(ctx) {
const db = ctx.db<typeof schema>();
const prof = await ensureProfile(ctx);
if (prof.tickets <= 0) {
return { ok: false, error: "扭蛋券不够啦，完成一个项目或打卡全部每日任务就能得券", prize: null, tickets: 0};
}
const total = PRIZES.reduce((s, p) => s + p.weight, 0);
let roll = Math.random() * total;
let prize: (typeof PRIZES)[number] = PRIZES[0];
for (const p of PRIZES) { roll -= p.weight; if (roll <= 0) { prize = p; break;}}
const [inv] = await db.select().from(schema.inventory).where(eq(schema.inventory.prizeId, prize.id));
if (inv) await db.update(schema.inventory).set({ count: inv.count + 1}).where(eq(schema.inventory.id, inv.id));
else await db.insert(schema.inventory).values({ prizeId: prize.id, count: 1});
const tickets = prof.tickets - 1;
await db.update(schema.profile).set({ tickets}).where(eq(schema.profile.id, 1));
ctx.invalidateQueries();
return { ok: true, error: null, prize: { id: prize.id, name: prize.name, emoji: prize.emoji, rarity: prize.rarity, desc: prize.desc}, tickets};
},
}),

addCycle: defineAction({
description: "记录一次生理周期开始日期（可选，用于安排护肤节奏）。",
request: z.object({ startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), note: z.string().trim().max(100)}),
response: ok,
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
await db.insert(schema.cycleLogs).values({ startDate: args.startDate, note: args.note});
ctx.invalidateQueries();
return { ok: true};
},
}),

deleteCycle: defineAction({
description: "删除一条周期记录。",
request: z.object({ id: z.number().int()}),
response: ok,
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
await db.delete(schema.cycleLogs).where(eq(schema.cycleLogs.id, args.id));
ctx.invalidateQueries();
return { ok: true};
},
}),

loadExamples: defineAction({
description: "载入标注的演示数据（项目、花费、动态、周期），可一键清空。",
request: z.object({ today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}),
response: ok,
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
await ensureProfile(ctx);
const existing = await db.select().from(schema.projects).where(eq(schema.projects.isExample, 1));
if (existing.length === 0) {
const t = args.today;
const projRows = await db.insert(schema.projects).values([
{ name: "示例·猫眼美甲", category: "美甲", cycleDays: 28, lastDate: offsetDate(t, -21), nextAppointment: offsetDate(t, 7), appointmentTime: "14:00", shop: "示例美甲店", price: 198, color: "#e75480", note: "下次想试法式猫眼", isExample: 1},
{ name: "示例·烫睫毛", category: "睫毛", cycleDays: 45, lastDate: offsetDate(t, -40), nextAppointment: "", appointmentTime: "", shop: "示例睫毛工作室", price: 268, color: "#7a6fd0", note: "卷翘度选自然款", isExample: 1},
{ name: "示例·补水护肤", category: "护肤", cycleDays: 14, lastDate: offsetDate(t, -16), nextAppointment: "", appointmentTime: "", shop: "示例皮肤管理", price: 388, color: "#3aa88a", note: "换季加强补水", isExample: 1},
{ name: "示例·奶茶棕染发", category: "染发", cycleDays: 60, lastDate: offsetDate(t, -30), nextAppointment: offsetDate(t, 25), appointmentTime: "11:00", shop: "示例发型沙龙", price: 458, color: "#f2b84b", note: "补发根+护理", isExample: 1},
]).returning();
await db.insert(schema.records).values([
{ projectId: projRows[0]?.id?? null, projectName: "示例·猫眼美甲", category: "美甲", date: offsetDate(t, -21), cost: 198, shop: "示例美甲店", note: "", isExample: 1},
{ projectId: projRows[1]?.id?? null, projectName: "示例·烫睫毛", category: "睫毛", date: offsetDate(t, -40), cost: 268, shop: "示例睫毛工作室", note: "", isExample: 1},
{ projectId: projRows[2]?.id?? null, projectName: "示例·补水护肤", category: "护肤", date: offsetDate(t, -16), cost: 388, shop: "示例皮肤管理", note: "", isExample: 1},
]);
await db.insert(schema.posts).values([
{ text: "示例·新做的猫眼美甲在阳光下会变色，盯着手指看了一下午。", mood: "开心", tag: "美甲", likes: 18, comments: JSON.stringify([{ name: "桃桃", color: "#e75480", text: "哇，这个状态绝了！"}, { name: "星野", color: "#7a6fd0", text: "氛围感拉满"}]), isExample: 1},
{ text: "示例·烫完睫毛素颜也很有神，早上能多睡十分钟。", mood: "满足", tag: "睫毛", likes: 12, comments: JSON.stringify([{ name: "薄荷", color: "#3aa88a", text: "慢慢变好，稳稳的"}]), isExample: 1},
]);
await db.insert(schema.cycleLogs).values({ startDate: offsetDate(t, -24), note: "", isExample: 1});
}
await db.update(schema.profile).set({ onboarded: 1}).where(eq(schema.profile.id, 1));
ctx.invalidateQueries();
return { ok: true};
},
}),

clearExamples: defineAction({
description: "一键清空所有数据，不影响用户自己的记录。",
request: z.object({}),
response: ok,
async handler(ctx) {
const db = ctx.db<typeof schema>();
await db.delete(schema.projects).where(eq(schema.projects.isExample, 1));
await db.delete(schema.records).where(eq(schema.records.isExample, 1));
await db.delete(schema.posts).where(eq(schema.posts.isExample, 1));
await db.delete(schema.cycleLogs).where(eq(schema.cycleLogs.isExample, 1));
ctx.invalidateQueries();
return { ok: true};
},
}),
} satisfies ActionsModule;
