"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { ArrowUpRight, CheckCheck, ClipboardList, Globe, Plus, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { clientTaskProgress, isTaskComplete, taskThroughput, ukDay } from "@/lib/crm/dashboard";
import type { AdminView } from "@/lib/crm/admin-navigation";
import type { MetricsCrmData } from "@/app/admin/metrics-panel";

const Throughput = dynamic(() => import("./task-throughput"), { ssr: false, loading: () => <div className="hbs-chart-canvas hbs-chart-loading" aria-label="Loading task chart" /> });
const money = (value: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(value);

export type DashboardWebsite = { name: string; domain: string; status: string; updated: string };
export type DashboardActivity = { title: string; detail: string; time: string; tone: string };
export type DashboardProps = {
  websites: DashboardWebsite[];
  activities: DashboardActivity[];
  stats: { activeWebsites: number | string; pageViews30d?: number };
  crm: MetricsCrmData & { permissions?: { canEdit: boolean } };
  available: boolean;
  onNavigate: (view: AdminView) => void;
  onCreate: (view: "Pipeline" | "Tasks" | "Websites") => void;
};

/** The supplied App1 composition, adapted to HBS records, actions and existing shell. */
export default function App1({ websites, activities, stats, crm, available, onNavigate, onCreate }: DashboardProps) {
  const [now, setNow] = useState<Date | null>(null);
  const [weeks, setWeeks] = useState(8);
  useEffect(() => { setNow(new Date()); const timer = window.setInterval(() => setNow(new Date()), 60000); return () => window.clearInterval(timer); }, []);
  const today = now ? ukDay(now) : "";
  const completed = crm.tasks.filter(isTaskComplete).length;
  const open = crm.tasks.length - completed;
  const percent = crm.tasks.length ? Math.round(completed / crm.tasks.length * 100) : 0;
  const overdueTasks = crm.tasks.filter((task) => !isTaskComplete(task) && task.due_date && task.due_date < today);
  const overdueLeads = crm.leads.filter((lead) => lead.next_action_at && now && Date.parse(lead.next_action_at) < now.valueOf() && !["Won", "Lost"].includes(lead.status));
  const series = now ? taskThroughput(crm.tasks, now, weeks) : [];
  const events = series.reduce((sum, row) => sum + row.opened + row.completed, 0);
  const canEdit = crm.permissions?.canEdit === true;
  const projects = crm.clients.slice(0, 5).map((client) => ({ ...client, progress: clientTaskProgress(crm.tasks, client.id) }));
  const attention = [
    ...overdueTasks.map((task) => ({ id: task.id, title: task.title, detail: `Task due ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(`${task.due_date}T12:00:00Z`))}`, view: "Tasks" as const })),
    ...overdueLeads.map((lead) => ({ id: lead.id, title: lead.business_name, detail: lead.next_action || "Follow-up overdue", view: "Pipeline" as const })),
  ];
  return <div className="hbs-dashboard tw:min-w-0">
    <div className="hbs-dashboard-heading"><div><span className="hbs-overline">Harley&apos;s workspace</span><h2>Workspace overview</h2><p>{now ? new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" }).format(now) : "Your business at a glance"}</p></div><div className="hbs-dashboard-actions">{canEdit ? <><Button variant="outline" onClick={() => onCreate("Pipeline")}><Plus size={15} />Add lead</Button><Button onClick={() => onCreate("Websites")}><Plus size={15} />New website</Button></> : <Badge>Read-only overview</Badge>}</div></div>
    {!available ? <div className="hbs-data-warning" role="alert"><div><strong>Workspace data is unavailable</strong><p>We couldn&apos;t load your live records. Check the connection in Integrations and try again.</p></div><Button variant="outline" onClick={() => window.location.reload()}>Try again</Button><Button variant="ghost" onClick={() => onNavigate("Integrations")}>Integrations<ArrowUpRight size={14} /></Button></div> : null}
    <section className="hbs-kpi-grid" aria-label="Business summary">
      {[
        { label: "Active websites", value: stats.activeWebsites, detail: `${stats.pageViews30d ?? 0} views in the last 30 days`, icon: Globe },
        { label: "Open tasks", value: open, detail: `${overdueTasks.length} overdue · across all clients`, icon: ClipboardList },
        { label: "Clients", value: crm.clients.length, detail: `${crm.metrics.openLeads} open sales opportunit${crm.metrics.openLeads === 1 ? "y" : "ies"}`, icon: Users },
        { label: "Completion rate", value: crm.tasks.length ? `${percent}%` : "—", detail: `${completed} of ${crm.tasks.length} tasks completed`, icon: CheckCheck },
      ].map(({ label, value, detail, icon: StatIcon }) => <Card className="hbs-kpi" key={label}><div className="hbs-kpi-title"><span>{label}</span><StatIcon size={16} /></div><strong>{available ? value : "—"}</strong><small>{available ? detail : "Live data unavailable"}</small></Card>)}
    </section>
    <Card className="hbs-throughput"><CardHeader><div><CardTitle>Task throughput</CardTitle><CardDescription>Tasks created and completed over the last {weeks} weeks.</CardDescription></div><div className="hbs-period-picker" aria-label="Task chart period">{[4, 8].map((period) => <Button key={period} variant="ghost" size="sm" aria-pressed={weeks === period} onClick={() => setWeeks(period)}>{period} weeks</Button>)}</div></CardHeader><CardContent>
      {available && events ? <Throughput data={series} /> : <div className="hbs-chart-empty"><ClipboardList size={24} /><strong>{available ? "Your task activity starts here" : "Chart unavailable"}</strong><p>{available ? "Tasks with creation or completion dates will appear in this chart." : "Reconnect your workspace to see task activity."}</p>{available && canEdit ? <Button variant="outline" size="sm" onClick={() => onCreate("Tasks")}><Plus size={14} />Create a task</Button> : null}</div>}
      <div className="hbs-chart-legend"><span><i className="created" />Created</span><span><i className="completed" />Completed</span><small>Current task records · UK time</small></div>
      {available && events ? <details className="hbs-chart-data"><summary>View chart data</summary><table><caption className="hbs-sr-only">Task timestamps grouped by week</caption><thead><tr><th scope="col">Week of</th><th scope="col">Created</th><th scope="col">Completed</th></tr></thead><tbody>{series.map((row) => <tr key={row.date}><th scope="row">{row.label}</th><td>{row.opened}</td><td>{row.completed}</td></tr>)}</tbody></table></details> : null}
    </CardContent></Card>
    <div className="hbs-dashboard-columns">
      <Card><CardHeader><div><CardTitle>Client projects</CardTitle><CardDescription>Progress across your client task lists.</CardDescription></div><Button variant="ghost" size="sm" onClick={() => onNavigate("Clients")}>View all<ArrowUpRight size={14} /></Button></CardHeader><CardContent className="hbs-project-list">
        {available && projects.length ? projects.map((client) => <button className="hbs-project" onClick={() => onNavigate("Clients")} key={client.id}><div className="hbs-project-heading"><strong>{client.business_name}</strong><Badge className={client.progress.total && !client.progress.open ? "complete" : ""}>{client.progress.total ? client.progress.open ? "In progress" : "Complete" : "No tasks"}</Badge></div><p>{client.progress.total ? `${client.progress.completed} of ${client.progress.total} tasks completed` : "Add client tasks to track delivery"}</p><div className="hbs-project-progress"><Progress value={client.progress.percent} aria-label={`${client.business_name} task completion`} /><span>{client.progress.total ? `${client.progress.percent}%` : "—"}</span></div><div className="hbs-project-footer"><span className="hbs-client-initial">{client.business_name.slice(0, 1).toUpperCase()}</span><small>{client.progress.open} open task{client.progress.open === 1 ? "" : "s"}</small></div></button>) : <div className="hbs-empty"><Users size={24} /><strong>{available ? "No client projects yet" : "Client records unavailable"}</strong><p>Client task progress will appear here.</p></div>}
      </CardContent></Card>
      <Card><CardHeader><div><CardTitle>Recent activity</CardTitle><CardDescription>The latest updates in your workspace.</CardDescription></div><Button variant="ghost" size="sm" onClick={() => onNavigate("Tasks")} aria-label="Open tasks and activity"><ArrowUpRight size={16} /></Button></CardHeader><CardContent className="hbs-activity-list">{available && activities.length ? activities.slice(0, 6).map((activity, index) => <div className="hbs-activity-item" key={`${activity.title}-${index}`}><span className="hbs-activity-avatar">{activity.title.slice(0, 1).toUpperCase()}</span><div><strong>{activity.title}</strong><p>{activity.detail}</p><time>{activity.time}</time></div></div>) : <div className="hbs-empty"><CheckCheck size={24} /><strong>{available ? "No activity to show yet" : "Activity unavailable"}</strong><p>Updates will appear as your business moves forward.</p></div>}</CardContent></Card>
    </div>
    <div className="hbs-dashboard-columns hbs-dashboard-secondary">
      <Card><CardHeader><div><CardTitle>Needs attention</CardTitle><CardDescription>Overdue tasks and sales follow-ups.</CardDescription></div><Badge>{available ? attention.length : "—"}</Badge></CardHeader><CardContent>{available && attention.length ? attention.slice(0, 4).map((item) => <button className="hbs-attention-item" key={`${item.view}-${item.id}`} onClick={() => onNavigate(item.view)}><span className="hbs-attention-mark">!</span><span><strong>{item.title}</strong><small>{item.detail}</small></span><ArrowUpRight size={15} /></button>) : <div className="hbs-empty hbs-empty-compact"><strong>{available ? "You're up to date" : "Awaiting workspace data"}</strong><p>{available ? "No overdue work or follow-ups." : "Reconnect to see your priorities."}</p></div>}</CardContent></Card>
      <Card><CardHeader><div><CardTitle>Sales & shortcuts</CardTitle><CardDescription>Move your business forward.</CardDescription></div></CardHeader><CardContent><div className="hbs-pipeline-summary"><div><span>Pipeline value</span><strong>{available ? money(crm.metrics.pipelineValue) : "—"}</strong></div><div><span>Weighted value</span><strong>{available ? money(crm.metrics.weightedValue) : "—"}</strong></div></div><div className="hbs-shortcuts">{canEdit ? <Button variant="outline" onClick={() => onCreate("Tasks")}><Plus size={14} />Create task</Button> : null}<Button variant="outline" onClick={() => onNavigate("Pipeline")}>Sales pipeline<ArrowUpRight size={14} /></Button><Button variant="outline" onClick={() => onNavigate("JARVIS CEO")}>Ask JARVIS<ArrowUpRight size={14} /></Button></div></CardContent></Card>
    </div>
    <Card className="hbs-portfolio"><CardHeader><div><CardTitle>Website portfolio</CardTitle><CardDescription>Your connected client websites.</CardDescription></div><Button variant="ghost" size="sm" onClick={() => onNavigate("Websites")}>Manage websites<ArrowUpRight size={14} /></Button></CardHeader><CardContent>{available && websites.length ? websites.slice(0, 4).map((site) => <button className="hbs-portfolio-item" key={`${site.name}-${site.domain}`} onClick={() => onNavigate("Websites")}><span className="hbs-activity-avatar"><Globe size={16} /></span><span><strong>{site.name}</strong><small>{site.domain}</small></span><Badge>{site.status}</Badge><ArrowUpRight size={14} /></button>) : <p className="hbs-muted">{available ? "Create or connect a website to see it here." : "Website records unavailable."}</p>}</CardContent></Card>
    <footer className="hbs-dashboard-footer"><span>HBS Admin · Harley&apos;s workspace</span><Button variant="ghost" size="sm" onClick={() => onNavigate("Integrations")}>Check integration health<ArrowUpRight size={13} /></Button></footer>
  </div>;
}
