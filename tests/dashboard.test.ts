import assert from "node:assert/strict";
import test from "node:test";
import { clientTaskProgress, taskThroughput, ukDay, type DashboardTask } from "../lib/crm/dashboard.ts";

const task = (values: Partial<DashboardTask> = {}): DashboardTask => ({ id: "task", client_id: "a", title: "Task", done: false, status: "todo", due_date: null, ...values });

test("weekly throughput uses UK days across the daylight-saving boundary", () => {
  assert.equal(ukDay(new Date("2026-03-29T23:15:00Z")), "2026-03-30");
  const data = taskThroughput([task({ created_at: "2026-03-29T23:15:00Z" }), task({ done: true, completed_at: "2026-03-29T00:30:00Z" })], new Date("2026-03-31T12:00:00Z"), 2);
  assert.deepEqual(data.map(({ date, opened, completed }) => ({ date, opened, completed })), [
    { date: "2026-03-23", opened: 0, completed: 1 },
    { date: "2026-03-30", opened: 1, completed: 0 },
  ]);
});

test("chart skips missing, invalid, old and future timestamps and reopened completions", () => {
  const now = new Date("2026-12-12T12:00:00Z");
  const data = taskThroughput([
    task(), task({ created_at: "invalid" }), task({ created_at: "2025-01-01" }), task({ created_at: "2027-01-01" }),
    task({ completed_at: "2026-12-10", done: false }), task({ completed_at: "2026-12-11", status: "done" }),
  ], now);
  assert.equal(data.length, 8);
  assert.equal(data.reduce((sum, row) => sum + row.opened, 0), 0);
  assert.equal(data.reduce((sum, row) => sum + row.completed, 0), 1);
  assert.equal(data.at(-1)?.date, "2026-12-07");
});

test("client progress isolates client tasks and recognizes either completion flag", () => {
  const tasks = [task({ done: true }), task({ status: "done" }), task(), task({ client_id: "b", done: true }), task({ client_id: null })];
  assert.deepEqual(clientTaskProgress(tasks, "a"), { total: 3, completed: 2, open: 1, percent: 67 });
  assert.deepEqual(clientTaskProgress(tasks, "missing"), { total: 0, completed: 0, open: 0, percent: 0 });
});
