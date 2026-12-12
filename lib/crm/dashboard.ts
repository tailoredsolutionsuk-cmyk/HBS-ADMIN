export type DashboardTask = {
  id: string;
  client_id: string | null;
  title: string;
  done: boolean;
  status: string;
  due_date: string | null;
  created_at?: string | null;
  completed_at?: string | null;
};

export function ukDay(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function isTaskComplete(task: Pick<DashboardTask, "done" | "status">): boolean {
  return task.done || task.status === "done";
}

/** Counts the timestamps retained on current records, not a reconstructed audit log. */
export function taskThroughput(tasks: DashboardTask[], now: Date, weeks = 8) {
  const day = new Date(`${ukDay(now)}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7 - (weeks - 1) * 7);
  const buckets = Array.from({ length: weeks }, (_, index) => {
    const start = new Date(day);
    start.setUTCDate(start.getUTCDate() + index * 7);
    return { date: start.toISOString().slice(0, 10), label: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(start), opened: 0, completed: 0 };
  });
  for (const task of tasks) {
    for (const [field, key] of [["created_at", "opened"], ["completed_at", "completed"]] as const) {
      if (key === "completed" && !isTaskComplete(task)) continue;
      const stamp = task[field] ? new Date(task[field]!) : null;
      if (!stamp || !Number.isFinite(stamp.valueOf()) || stamp > now) continue;
      const date = ukDay(stamp);
      const index = Math.floor((Date.parse(`${date}T00:00:00Z`) - day.valueOf()) / 604800000);
      if (index >= 0 && index < weeks) buckets[index][key] += 1;
    }
  }
  return buckets;
}

export function clientTaskProgress(tasks: DashboardTask[], clientId: string) {
  const matching = tasks.filter((task) => task.client_id === clientId);
  const completed = matching.filter(isTaskComplete).length;
  return { total: matching.length, completed, open: matching.length - completed, percent: matching.length ? Math.round(completed / matching.length * 100) : 0 };
}
