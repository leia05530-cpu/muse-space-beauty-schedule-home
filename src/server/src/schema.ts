import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey(),
  nickname: text("nickname").notNull().default(""),
  motto: text("motto").notNull().default(""),
  focus: text("focus").notNull().default("[]"),
  onboarded: integer("onboarded").notNull().default(0),
  tickets: integer("tickets").notNull().default(1),
  points: integer("points").notNull().default(0),
  lastAllDoneDate: text("last_all_done_date").notNull().default(""),
});

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  category: text("category").notNull().default("其他"),
  cycleDays: integer("cycle_days").notNull().default(30),
  lastDate: text("last_date").notNull().default(""),
  nextAppointment: text("next_appointment").notNull().default(""),
  appointmentTime: text("appointment_time").notNull().default(""),
  shop: text("shop").notNull().default(""),
  price: real("price").notNull().default(0),
  color: text("color").notNull().default("#e75480"),
  note: text("note").notNull().default(""),
  isExample: integer("is_example").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const records = sqliteTable("records", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id"),
  projectName: text("project_name").notNull(),
  category: text("category").notNull().default("其他"),
  date: text("date").notNull(),
  cost: real("cost").notNull().default(0),
  shop: text("shop").notNull().default(""),
  note: text("note").notNull().default(""),
  isExample: integer("is_example").notNull().default(0),
});

export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  isExample: integer("is_example").notNull().default(0),
  sort: integer("sort").notNull().default(0),
});

export const taskLogs = sqliteTable("task_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  taskId: integer("task_id").notNull(),
  date: text("date").notNull(),
});

export const posts = sqliteTable("posts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  text: text("text").notNull(),
  mood: text("mood").notNull().default("开心"),
  tag: text("tag").notNull().default("日常"),
  likes: integer("likes").notNull().default(0),
  liked: integer("liked").notNull().default(0),
  comments: text("comments").notNull().default("[]"),
  isExample: integer("is_example").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const inventory = sqliteTable("inventory", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  prizeId: text("prize_id").notNull(),
  count: integer("count").notNull().default(0),
});

export const cycleLogs = sqliteTable("cycle_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  startDate: text("start_date").notNull(),
  note: text("note").notNull().default(""),
  isExample: integer("is_example").notNull().default(0),
});
