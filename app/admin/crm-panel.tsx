"use client";

import { DragEvent, FormEvent, useEffect, useMemo, useState } from "react";
import AutoTekBookings from "./auto-tek-bookings";
import { groupTasksByClient } from "../../lib/crm/task-groups";

type Client = { id: string; business_name: string; email: string | null; phone: string | null; website: string | null; domain: string | null; industry: string | null; status: string | null; portal_enabled: boolean; portal_email: string | null };
type Lead = { id: string; business_name: string; contact_name: string | null; name: string; email: string; phone: string; status: string; source: string; estimated_value: number | null; help_needed: string; notes: string | null; next_action: string | null; next_action_at: string | null; probability: number; lost_reason: string | null; stage_changed_at: string; converted_business_id: string | null; created_at: string };
type TaskStatus = "todo" | "in_progress" | "blocked" | "done";
type TaskPriority = "low" | "medium" | "high" | "urgent";
type Task = { id: string; client_id: string | null; title: string; notes: string | null; done: boolean; due_date: string | null; category: string; priority: TaskPriority; status: TaskStatus; assigned_to: string | null; created_at: string; completed_at: string | null; updated_at: string };
type Note = { id: string; entity_type: string; entity_id: string; note: string; created_at: string };
type Activity = { id: string; entity_type: string; entity_id: string; action: string; detail: string | null; created_at: string };
type PortalUser = { user_id: string; client_id: string; email: string; disabled: boolean; created_at: string; last_seen_at: string | null; last_login_at: string | null; login_count: number };
type ProjectActivity = { id: string; source: string; external_id: string; project_name: string; client_id: string | null; action: string; summary: string; event_url: string | null; commit_sha: string | null; actor: string | null; occurred_at: string };
type AnalyticsValue = { label: string; value: number };
type ClientAnalytics = { clientId: string; views: number; visitors: number; trackedPages: number; lastSeenAt: string | null; daily: AnalyticsValue[]; pages: AnalyticsValue[]; referrers: AnalyticsValue[]; devices: AnalyticsValue[]; browsers: AnalyticsValue[] };
type CrmData = { clients: Client[]; clientAnalytics: ClientAnalytics[]; leads: Lead[]; tasks: Task[]; notes: Note[]; activities: Activity[]; portalUsers: PortalUser[]; projectActivities: ProjectActivity[]; permissions: { canEdit: boolean; canManagePortal: boolean }; metrics: { clients: number; openLeads: number; pipelineValue: number; weightedValue: number; overdueFollowUps: number; tasksDue: number } };

const stages = ["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"];
const stageProbability: Record<string, number> = { New: 10, Contacted: 25, Qualified: 45, Proposal: 70, Won: 100, Lost: 0 };
const money = (value: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(value);
const when = (value: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
const localDateTime = (value: string | null) => value ? new Date(new Date(value).valueOf() - new Date(value).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
const taskStatuses: { value: TaskStatus; label: string }[] = [{ value: "todo", label: "To do" }, { value: "in_progress", label: "In progress" }, { value: "blocked", label: "Blocked" }, { value: "done", label: "Complete" }];
const taskPriorities: TaskPriority[] = ["urgent", "high", "medium", "low"];
const todayKey = () => new Date().toISOString().slice(0, 10);

function AnalyticsBreakdown({ title, values }: { title: string; values: AnalyticsValue[] }) {
  return <div><span>{title}</span>{values.length ? <ul>{values.map((item) => <li key={item.label}><span title={item.label}>{item.label}</span><b>{item.value}</b></li>)}</ul> : <small>No data yet</small>}</div>;
}

function ClientAnalyticsCard({ client, analytics }: { client: Client; analytics: ClientAnalytics | undefined }) {
  const daily = analytics?.daily ?? [];
  const maxDaily = Math.max(...daily.map((item) => item.value), 1);
  const views = analytics?.views ?? 0;
  return <article className="admin-client-analytics-card">
    <header><div><span className="admin-section-kicker">{client.domain || `Tracker ID · ${client.id}`}</span><h3>{client.business_name}</h3></div><span className={`admin-client-tracking ${views ? "live" : "waiting"}`}><i />{views ? "Tracking" : "Awaiting data"}</span></header>
    <dl className="admin-client-analytics-metrics">
      <div><dt>Page views</dt><dd>{views}</dd></div>
      <div><dt>Visitors</dt><dd>{analytics?.visitors ?? 0}</dd></div>
      <div><dt>Pages</dt><dd>{analytics?.trackedPages ?? 0}</dd></div>
    </dl>
    <div className="admin-client-chart" role="img" aria-label={`${client.business_name} daily page views over the last 30 days`}>
      {daily.map((item) => <span aria-hidden="true" key={item.label} title={`${item.label}: ${item.value} views`} style={{ height: `${item.value ? Math.max(8, item.value / maxDaily * 100) : 2}%` }} />)}
    </div>
    <div className="admin-client-analytics-meta"><span>Last activity</span><b>{analytics?.lastSeenAt ? when(analytics.lastSeenAt) : "No events received"}</b></div>
    <details className="admin-client-analytics-details"><summary>View traffic details</summary><div>
      <AnalyticsBreakdown title="Top pages" values={analytics?.pages ?? []} />
      <AnalyticsBreakdown title="Traffic sources" values={analytics?.referrers ?? []} />
      <AnalyticsBreakdown title="Devices" values={analytics?.devices ?? []} />
      <AnalyticsBreakdown title="Browsers" values={analytics?.browsers ?? []} />
    </div></details>
  </article>;
}

export default function CrmPanel({ mode, startCreate = 0, clientSection = "directory", onClientSectionChange }: { mode: "Pipeline" | "Clients" | "Tasks"; startCreate?: number; clientSection?: "directory" | "pipeline"; onClientSectionChange?: (section: "directory" | "pipeline") => void }) {
  const [data, setData] = useState<CrmData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState("All");
  const [followUpFilter, setFollowUpFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [taskNotice, setTaskNotice] = useState("");
  const [quickTaskClientId, setQuickTaskClientId] = useState<string | null>(null);
  const [quickTaskTitle, setQuickTaskTitle] = useState("");
  const [quickTaskSaving, setQuickTaskSaving] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [taskView, setTaskView] = useState("open");
  const [taskPriority, setTaskPriority] = useState("all");
  const [taskClient, setTaskClient] = useState("all");
  const [taskDoneDrafts, setTaskDoneDrafts] = useState<Record<string, boolean>>({});
  const [confirmingTaskId, setConfirmingTaskId] = useState<string | null>(null);
  const [portalClient, setPortalClient] = useState<Client | null>(null);
  const [portalEmail, setPortalEmail] = useState("");
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const showingPipeline = mode === "Pipeline" || (mode === "Clients" && clientSection === "pipeline");

  useEffect(() => { if (startCreate > 0) setFormOpen(true); }, [startCreate]);
  useEffect(() => {
    if (!selectedLeadId) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setSelectedLeadId(null); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [selectedLeadId]);

  async function load() {
    setError("");
    const response = await fetch("/api/admin/crm", { cache: "no-store" });
    if (!response.ok) throw new Error("The CRM could not be loaded.");
    setData(await response.json());
  }
  useEffect(() => { load().catch((issue) => setError(issue instanceof Error ? issue.message : "CRM unavailable.")).finally(() => setLoading(false)); }, []);

  async function request(method: "POST" | "PATCH" | "DELETE", body: Record<string, unknown>) {
    const response = await fetch("/api/admin/crm", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.detail || "The change could not be saved.");
    await load();
    return payload;
  }

  async function createRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError("");
    const form = new FormData(event.currentTarget);
    const chosenClientId = String(form.get("clientId") || "");
    const body = showingPipeline
      ? { entity: "lead", businessName: form.get("businessName"), contactName: form.get("contactName"), email: form.get("email"), phone: form.get("phone"), estimatedValue: form.get("estimatedValue"), helpNeeded: form.get("helpNeeded"), source: form.get("source"), status: form.get("status"), probability: form.get("probability"), nextAction: form.get("nextAction"), nextActionAt: form.get("nextActionAt") }
      : mode === "Clients" ? { entity: "client", businessName: form.get("businessName"), email: form.get("email"), phone: form.get("phone"), website: form.get("website") }
      : { entity: "task", title: form.get("title"), clientId: chosenClientId === "internal" ? "" : chosenClientId, category: chosenClientId === "internal" ? "General" : "Client work" };
    try {
      await request("POST", body);
      setFormOpen(false);
      if (mode === "Tasks") {
        setTaskView("open"); setTaskPriority("all"); setTaskClient(chosenClientId); setQuery("");
        const clientName = data?.clients.find((client) => client.id === chosenClientId)?.business_name || "HBS internal";
        setTaskNotice(`Task added to ${clientName}.`);
      }
    } catch (issue) { setError(issue instanceof Error ? issue.message : "Save failed."); } finally { setSaving(false); }
  }

  async function addTaskForClient(event: FormEvent<HTMLFormElement>, clientId: string, clientName: string) {
    event.preventDefault();
    const title = quickTaskTitle.trim();
    if (!title || quickTaskSaving) return;
    setQuickTaskSaving(true); setError(""); setTaskNotice("");
    try {
      await request("POST", { entity: "task", title, clientId: clientId === "internal" ? "" : clientId, category: clientId === "internal" ? "General" : "Client work" });
      setQuickTaskClientId(null); setQuickTaskTitle("");
      setTaskView("open"); setTaskPriority("all"); setTaskClient(clientId); setQuery("");
      setTaskNotice(`Task added to ${clientName}.`);
    } catch (issue) { setError(issue instanceof Error ? issue.message : "The task could not be added."); }
    finally { setQuickTaskSaving(false); }
  }

  async function update(entity: string, id: string, updates: Record<string, unknown>) {
    setError("");
    try { await request("PATCH", { entity, id, ...updates }); } catch (issue) { setError(issue instanceof Error ? issue.message : "The update could not be saved."); }
  }

  async function deleteTask(task: Task) {
    if (!window.confirm(`Delete “${task.title}”? This cannot be undone.`)) return;
    setError("");
    try { await request("DELETE", { entity: "task", id: task.id }); } catch (issue) { setError(issue instanceof Error ? issue.message : "The task could not be deleted."); }
  }

  async function confirmTaskDone(task: Task) {
    const done = taskDoneDrafts[task.id] ?? task.done;
    if (done === task.done) return;
    setConfirmingTaskId(task.id); setError("");
    try {
      await request("PATCH", { entity: "task", id: task.id, done });
      setTaskDoneDrafts((drafts) => { const next = { ...drafts }; delete next[task.id]; return next; });
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "The task could not be updated.");
    } finally { setConfirmingTaskId(null); }
  }

  async function saveLead(event: FormEvent<HTMLFormElement>, lead: Lead) {
    event.preventDefault(); setSaving(true);
    const form = new FormData(event.currentTarget);
    try { await update("lead", lead.id, { status: form.get("status"), estimatedValue: form.get("estimatedValue"), probability: form.get("probability"), helpNeeded: form.get("helpNeeded"), notes: form.get("notes"), nextAction: form.get("nextAction"), nextActionAt: form.get("nextActionAt"), lostReason: form.get("lostReason") }); } finally { setSaving(false); }
  }

  async function addNote(event: FormEvent<HTMLFormElement>, leadId: string) {
    event.preventDefault(); const form = new FormData(event.currentTarget); const note = String(form.get("note") || "").trim(); if (!note) return; setSaving(true);
    try { await request("POST", { entity: "note", entityType: "lead", entityId: leadId, note }); event.currentTarget.reset(); } catch (issue) { setError(issue instanceof Error ? issue.message : "The note could not be added."); } finally { setSaving(false); }
  }

  async function convertLead(lead: Lead) {
    setSaving(true); setError("");
    try {
      await request("POST", { entity: "conversion", id: lead.id });
    } catch (issue) { setError(issue instanceof Error ? issue.message : "The lead could not be converted."); } finally { setSaving(false); }
  }

  function togglePortal(client: Client) {
    if (!data?.permissions.canManagePortal) return;
    setPortalClient(client);
    setPortalEmail(client.portal_email || client.email || "");
  }

  async function savePortalAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!portalClient) return;
    setSaving(true); setError("");
    try {
      await request("POST", {
        entity: "portal_access",
        id: portalClient.id,
        enabled: !portalClient.portal_enabled,
        ...(!portalClient.portal_enabled ? { email: portalEmail.trim() } : {}),
      });
      setPortalClient(null);
      setPortalEmail("");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Portal access could not be updated.");
    } finally { setSaving(false); }
  }

  async function saveClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingClient) return;
    const form = new FormData(event.currentTarget);
    setSaving(true); setError("");
    try {
      await request("PATCH", { entity: "client", id: editingClient.id, email: form.get("email"), phone: form.get("phone"), website: form.get("website") });
      setEditingClient(null);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Client details could not be updated.");
    } finally { setSaving(false); }
  }

  function dragStart(event: DragEvent<HTMLElement>, leadId: string) { event.dataTransfer.setData("text/plain", leadId); event.dataTransfer.effectAllowed = "move"; }
  function drop(event: DragEvent<HTMLElement>, stage: string) { event.preventDefault(); const id = event.dataTransfer.getData("text/plain"); const lead = data?.leads.find((item) => item.id === id); if (lead && lead.status !== stage) update("lead", id, { status: stage, probability: stageProbability[stage] }); }

  const filteredClients = useMemo(() => (data?.clients ?? []).filter((client) => `${client.business_name} ${client.email || ""} ${client.domain || ""}`.toLowerCase().includes(query.toLowerCase())), [data, query]);
  const analyticsByClient = useMemo(() => new Map((data?.clientAnalytics ?? []).map((analytics) => [analytics.clientId, analytics])), [data]);
  const portalUsersByClient = useMemo(() => {
    const grouped = new Map<string, PortalUser[]>();
    for (const user of data?.portalUsers ?? []) grouped.set(user.client_id, [...(grouped.get(user.client_id) ?? []), user]);
    return grouped;
  }, [data]);
  const filteredLeads = useMemo(() => { const now = Date.now(); return (data?.leads ?? []).filter((lead) => { const due = lead.next_action_at ? new Date(lead.next_action_at).valueOf() : null; return `${lead.business_name} ${lead.contact_name || ""} ${lead.email || ""} ${lead.next_action || ""}`.toLowerCase().includes(query.toLowerCase()) && (stageFilter === "All" || lead.status === stageFilter) && (followUpFilter === "all" || (followUpFilter === "overdue" ? due !== null && due < now && !["Won", "Lost"].includes(lead.status) : followUpFilter === "unscheduled" ? due === null && !["Won", "Lost"].includes(lead.status) : due !== null)); }); }, [data, query, stageFilter, followUpFilter]);
  const selectedLead = data?.leads.find((lead) => lead.id === selectedLeadId) ?? null;
  const selectedNotes = (data?.notes ?? []).filter((note) => note.entity_type === "lead" && note.entity_id === selectedLeadId);
  const selectedActivities = (data?.activities ?? []).filter((activity) => activity.entity_type === "lead" && activity.entity_id === selectedLeadId);
  const taskToday = todayKey();
  const taskCounts = useMemo(() => {
    const tasks = data?.tasks ?? [];
    return {
      open: tasks.filter((task) => !task.done).length,
      today: tasks.filter((task) => !task.done && task.due_date === taskToday).length,
      overdue: tasks.filter((task) => !task.done && Boolean(task.due_date) && task.due_date! < taskToday).length,
      done: tasks.filter((task) => task.done).length,
    };
  }, [data, taskToday]);
  const filteredTasks = useMemo(() => (data?.tasks ?? []).filter((task) => {
    const matchesQuery = `${task.title} ${task.notes || ""} ${task.category} ${data?.clients.find((client) => client.id === task.client_id)?.business_name || ""}`.toLowerCase().includes(query.toLowerCase());
    const matchesPriority = taskPriority === "all" || task.priority === taskPriority;
    const matchesClient = taskClient === "all" || (taskClient === "internal" ? !task.client_id : task.client_id === taskClient);
    const matchesView = taskView === "all" || (taskView === "open" ? !task.done : taskView === "done" ? task.done : taskView === "today" ? !task.done && task.due_date === taskToday : !task.done && Boolean(task.due_date) && task.due_date! < taskToday);
    return matchesQuery && matchesPriority && matchesClient && matchesView;
  }).sort((a, b) => {
    const priorityOrder: Record<TaskPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
    if (a.done !== b.done) return Number(a.done) - Number(b.done);
    if (a.due_date && b.due_date && a.due_date !== b.due_date) return a.due_date.localeCompare(b.due_date);
    if (a.due_date !== b.due_date) return a.due_date ? -1 : 1;
    return priorityOrder[a.priority] - priorityOrder[b.priority];
  }), [data, query, taskClient, taskPriority, taskToday, taskView]);
  const taskGroups = useMemo(() => groupTasksByClient<Task>(data?.clients ?? [], filteredTasks, taskClient, query), [data?.clients, filteredTasks, taskClient, query]);

  const bookingPanel = mode === "Clients" && !showingPipeline ? <AutoTekBookings /> : null;
  if (loading) return <section className="admin-panel admin-crm-loading" aria-busy="true"><span className="admin-loading-pulse" />Loading live CRM data…</section>;
  if (!data) return <div className="admin-crm"><section className="admin-panel admin-crm-loading">{error || "The CRM is unavailable."}</section>{bookingPanel}</div>;
  return <div className="admin-crm">
    <section className="admin-welcome admin-crm-heading"><div><span className="admin-kicker">HBS business operations</span><h2>{showingPipeline && mode === "Clients" ? "Clients · Pipeline" : mode}</h2><p>{showingPipeline ? "Manage every opportunity from first contact to signed client." : mode === "Clients" ? "Manage client records and review every client website from one place." : "Organise work by client. Tick a task, then confirm it is done to save your update."}</p>{mode === "Clients" && <div className="admin-client-section-tabs" role="tablist" aria-label="Client workspace"><button type="button" role="tab" aria-selected={!showingPipeline} className={!showingPipeline ? "active" : ""} onClick={() => onClientSectionChange?.("directory")}>Client directory</button><button type="button" role="tab" aria-selected={showingPipeline} className={showingPipeline ? "active" : ""} onClick={() => onClientSectionChange?.("pipeline")}>Pipeline</button></div>}</div>{data.permissions.canEdit && <button className="admin-primary-button" onClick={() => { setTaskNotice(""); setFormOpen((open) => !open); }}>+ New {showingPipeline ? "lead" : mode === "Clients" ? "client" : "task"}</button>}</section>
    {bookingPanel}
    {error && <p className="admin-crm-error" role="alert">{error}</p>}
    {mode === "Tasks" && taskNotice && <p className="admin-task-notice" role="status">{taskNotice}</p>}
    {mode !== "Tasks" && <section className="admin-stats admin-crm-stats"><article className="admin-stat-card"><span className="admin-stat-label">Clients</span><strong>{data?.metrics.clients ?? 0}</strong><small>Active records</small></article><article className="admin-stat-card"><span className="admin-stat-label">Open leads</span><strong>{data?.metrics.openLeads ?? 0}</strong><small>{money(data?.metrics.pipelineValue ?? 0)} total</small></article><article className="admin-stat-card"><span className="admin-stat-label">Weighted value</span><strong>{money(data?.metrics.weightedValue ?? 0)}</strong><small>Probability adjusted</small></article><article className="admin-stat-card"><span className="admin-stat-label">Overdue</span><strong>{data?.metrics.overdueFollowUps ?? 0}</strong><small>Follow-ups needing action</small></article></section>}

    {formOpen && mode === "Tasks" && <form className="admin-panel admin-crm-form admin-task-quick-form" onSubmit={createRecord}>
      <div className="admin-panel-heading"><div><span className="admin-section-kicker">Quick add</span><h3>Add a task</h3></div><button type="button" className="admin-text-button" onClick={() => setFormOpen(false)}>Close</button></div>
      <p className="admin-task-quick-help">Choose who the task is for and what needs doing. You can mark it complete from the checklist.</p>
      <label>Task<input name="title" required autoFocus maxLength={300} placeholder="What needs to be done?" /></label>
      <label>For client<select name="clientId" required defaultValue={taskClient === "internal" || data.clients.some((client) => client.id === taskClient) ? taskClient : ""}><option value="" disabled>Choose a client</option>{data.clients.map((client) => <option key={client.id} value={client.id}>{client.business_name}</option>)}<option value="internal">HBS internal</option></select></label>
      <button className="admin-primary-button" disabled={saving}>{saving ? "Saving…" : "Add task"}</button>
    </form>}
    {formOpen && mode !== "Tasks" && <form className="admin-panel admin-crm-form" onSubmit={createRecord}><div className="admin-panel-heading"><div><span className="admin-section-kicker">Create record</span><h3>New {showingPipeline ? "lead" : "client"}</h3></div><button type="button" className="admin-text-button" onClick={() => setFormOpen(false)}>Close</button></div><><label>Business name<input name="businessName" required /></label>{showingPipeline && <label>Contact name<input name="contactName" /></label>}<label>Email<input type="email" name="email" /></label><label>Phone<input name="phone" /></label>{!showingPipeline && <label>Website<input type="url" name="website" placeholder="https://example.co.uk" /></label>}{showingPipeline && <><label>Source<input name="source" placeholder="Website, referral, phone…" /></label><label>Stage<select name="status" defaultValue="New">{stages.map((stage) => <option key={stage}>{stage}</option>)}</select></label><label>Estimated value (£)<input type="number" min="0" step="1" name="estimatedValue" /></label><label>Win probability (%)<input type="number" min="0" max="100" name="probability" defaultValue="10" /></label><label>Next action<input name="nextAction" placeholder="Call, send proposal…" /></label><label>Follow-up date<input type="datetime-local" name="nextActionAt" /></label><label className="wide">What do they need?<textarea name="helpNeeded" rows={3} /></label></>}</><button className="admin-primary-button" disabled={saving}>{saving ? "Saving…" : "Save record"}</button></form>}

    <div className="admin-filter-feedback" role="status"><span>{showingPipeline ? `${filteredLeads.length} leads shown` : mode === "Tasks" ? `${filteredTasks.length} tasks shown` : `${filteredClients.length} clients shown`}</span>{(query || (showingPipeline && (stageFilter !== "All" || followUpFilter !== "all")) || (mode === "Tasks" && (taskView !== "open" || taskClient !== "all" || taskPriority !== "all"))) ? <button className="admin-text-button" type="button" onClick={() => { setQuery(""); setStageFilter("All"); setFollowUpFilter("all"); setTaskView("open"); setTaskClient("all"); setTaskPriority("all"); }}>Clear filters</button> : null}</div>
    {showingPipeline && <><section className="admin-panel admin-pipeline-toolbar"><div className="admin-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search leads…" aria-label="Search leads" /></div><label>Stage<select value={stageFilter} onChange={(event) => setStageFilter(event.target.value)}><option>All</option>{stages.map((stage) => <option key={stage}>{stage}</option>)}</select></label><label>Follow-ups<select value={followUpFilter} onChange={(event) => setFollowUpFilter(event.target.value)}><option value="all">All</option><option value="overdue">Overdue</option><option value="scheduled">Scheduled</option><option value="unscheduled">Not scheduled</option></select></label></section><section className="admin-pipeline">{stages.filter((stage) => stageFilter === "All" || stage === stageFilter).map((stage) => <div className={`admin-pipeline-column stage-${stage.toLowerCase()}`} key={stage} onDragOver={(event) => event.preventDefault()} onDrop={(event) => drop(event, stage)}><header><span>{stage}</span><b>{filteredLeads.filter((lead) => lead.status.toLowerCase() === stage.toLowerCase()).length}</b></header>{filteredLeads.filter((lead) => lead.status.toLowerCase() === stage.toLowerCase()).map((lead) => { const overdue = lead.next_action_at && new Date(lead.next_action_at).valueOf() < Date.now() && !["Won", "Lost"].includes(lead.status); return <article className="admin-lead-card" key={lead.id} draggable={data.permissions.canEdit} onDragStart={(event) => dragStart(event, lead.id)} onClick={() => setSelectedLeadId(lead.id)} tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter") setSelectedLeadId(lead.id); }}><div className="admin-lead-card-top"><span className="admin-section-kicker">{lead.source || "Direct"}</span><span>{lead.probability}%</span></div><h3>{lead.business_name}</h3><p>{lead.contact_name || lead.name}</p><strong>{money(Number(lead.estimated_value || 0))}</strong><small>{lead.help_needed || "No requirement added"}</small><div className={`admin-follow-up ${overdue ? "overdue" : ""}`}><b>{lead.next_action || "Next action not set"}</b><span>{overdue ? "Overdue · " : ""}{lead.next_action_at ? when(lead.next_action_at) : "No follow-up set"}</span></div>{data.permissions.canEdit && <select aria-label={`Stage for ${lead.business_name}`} value={lead.status} onClick={(event) => event.stopPropagation()} onChange={(event) => update("lead", lead.id, { status: event.target.value, probability: stageProbability[event.target.value] })}>{stages.map((item) => <option key={item}>{item}</option>)}</select>}</article>; })}<button className="admin-pipeline-add" onClick={() => setFormOpen(true)}>+ Add lead</button></div>)}</section></>}

    {mode === "Clients" && !showingPipeline && <>
      {portalClient && <form className="admin-panel admin-crm-form admin-portal-access-form" onSubmit={savePortalAccess}>
        <div className="admin-panel-heading"><div><span className="admin-section-kicker">Client portal access</span><h3>{portalClient.portal_enabled ? "Disable" : "Enable"} access for {portalClient.business_name}</h3></div><button type="button" className="admin-text-button" onClick={() => setPortalClient(null)}>Cancel</button></div>
        {portalClient.portal_enabled ? <p>Existing sign-in sessions will no longer show this client&apos;s data.</p> : <label>Allowed email address<input type="email" required autoFocus value={portalEmail} onChange={(event) => setPortalEmail(event.target.value)} placeholder="client@example.com" /></label>}
        <button className={portalClient.portal_enabled ? "admin-danger-button" : "admin-primary-button"} disabled={saving}>{saving ? "Saving…" : portalClient.portal_enabled ? "Disable portal access" : "Enable portal access"}</button>
      </form>}
      {editingClient && <form className="admin-panel admin-crm-form" onSubmit={saveClient}>
        <div className="admin-panel-heading"><div><span className="admin-section-kicker">Client record</span><h3>Edit contact and website</h3></div><button type="button" className="admin-text-button" onClick={() => setEditingClient(null)}>Cancel</button></div>
        <label>Business<span>{editingClient.business_name}</span></label>
        <label>Email<input type="email" name="email" defaultValue={editingClient.email || ""} /></label>
        <label>Phone<input name="phone" defaultValue={editingClient.phone || ""} /></label>
        <label>Website<input type="url" name="website" defaultValue={editingClient.website || ""} placeholder="https://example.co.uk" /></label>
        <button className="admin-primary-button" disabled={saving}>{saving ? "Saving…" : "Save client details"}</button>
      </form>}
      <section className="admin-panel"><div className="admin-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search clients…" aria-label="Search clients" /></div><div className="admin-crm-table"><div className="admin-crm-table-head"><span>Business</span><span>Contact</span><span>Website</span><span>Status & access</span></div>{filteredClients.map((client) => { const portalUsers = portalUsersByClient.get(client.id) ?? []; const latestLogin = portalUsers.find((user) => user.last_login_at); const loginCount = portalUsers.reduce((total, user) => total + Number(user.login_count || 0), 0); return <div className="admin-crm-table-row" key={client.id}><span><strong>{client.business_name}</strong><small>{client.industry || "Client"}</small></span><span>{client.email ? <a href={`mailto:${client.email}`}>{client.email}</a> : "No email"}<small>{client.phone || "No phone"}</small>{data.permissions.canEdit && <button type="button" className="admin-text-button" onClick={() => setEditingClient(client)}>Edit contact</button>}</span><span>{client.website ? <a href={client.website} target="_blank" rel="noreferrer">{client.domain || client.website}</a> : client.domain || "Not connected"}<small>{client.website ? "Open website" : "No website added"}</small>{data.permissions.canEdit && <button type="button" className="admin-text-button" onClick={() => setEditingClient(client)}>Edit website</button>}</span><span className="admin-client-access"><span className={`admin-status ${client.portal_enabled ? "live" : ""}`}><i />{client.portal_enabled ? "Portal on" : client.status || "active"}</span>{data.permissions.canManagePortal && <button type="button" className="admin-text-button" onClick={() => togglePortal(client)}>{client.portal_enabled ? "Disable portal" : "Enable portal"}</button>}<small>{client.portal_enabled ? client.portal_email : "No portal access"}</small><small>{latestLogin?.last_login_at ? `Last login ${when(latestLogin.last_login_at)} · ${loginCount} total` : "No client logins yet"}</small></span></div>; })}</div></section>
      <section className="admin-panel admin-task-activity admin-project-activity" aria-labelledby="project-activity-title"><div className="admin-panel-heading"><div><span className="admin-section-kicker">Delivery trail</span><h3 id="project-activity-title">Project activity</h3></div><span className="admin-client-analytics-count">Latest {data.projectActivities.length}</span></div><div className="admin-activity-list">{data.projectActivities.length ? data.projectActivities.map((activity) => <div className="admin-activity-row" key={activity.id}><span className="admin-activity-dot success" /><span><strong>{activity.summary}</strong><small>{activity.project_name} · {activity.source}{activity.actor ? ` · ${activity.actor}` : ""}</small></span><time>{activity.event_url ? <a href={activity.event_url} target="_blank" rel="noreferrer">{when(activity.occurred_at)}</a> : when(activity.occurred_at)}</time></div>) : <p className="admin-crm-empty">Commits, deployments and client sign-ins will appear here.</p>}</div></section>
      <section className="admin-client-analytics" aria-labelledby="client-analytics-title"><div className="admin-panel-heading"><div><span className="admin-section-kicker">Last 30 days</span><h3 id="client-analytics-title">Client website analytics</h3></div><span className="admin-client-analytics-count">{filteredClients.length} client{filteredClients.length === 1 ? "" : "s"}</span></div>{filteredClients.length ? <div className="admin-client-analytics-grid">{filteredClients.map((client) => <ClientAnalyticsCard key={client.id} client={client} analytics={analyticsByClient.get(client.id)} />)}</div> : <p className="admin-crm-empty">No clients match this search.</p>}</section>
    </>}
    {mode === "Tasks" && <>
      <section className="admin-task-summary" aria-label="Checklist summary">
        <button className={taskView === "open" ? "active" : ""} onClick={() => setTaskView("open")}><span>Open</span><strong>{taskCounts.open}</strong></button>
        <button className={taskView === "today" ? "active" : ""} onClick={() => setTaskView("today")}><span>Due today</span><strong>{taskCounts.today}</strong></button>
        <button className={taskView === "overdue" ? "active danger" : ""} onClick={() => setTaskView("overdue")}><span>Overdue</span><strong>{taskCounts.overdue}</strong></button>
        <button className={taskView === "done" ? "active" : ""} onClick={() => setTaskView("done")}><span>Completed</span><strong>{taskCounts.done}</strong></button>
      </section>
      <section className="admin-panel admin-task-panel">
        <div className="admin-task-toolbar">
          <div className="admin-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search task or client…" aria-label="Search tasks and clients" /></div>
          <label>Client<select value={taskClient} onChange={(event) => setTaskClient(event.target.value)}><option value="all">All clients</option>{data.clients.map((client) => <option key={client.id} value={client.id}>{client.business_name}</option>)}<option value="internal">HBS internal</option></select></label>
          <label>View<select value={taskView} onChange={(event) => setTaskView(event.target.value)}><option value="open">Open work</option><option value="today">Due today</option><option value="overdue">Overdue</option><option value="done">Completed</option><option value="all">All tasks</option></select></label>
          <label>Priority<select value={taskPriority} onChange={(event) => setTaskPriority(event.target.value)}><option value="all">All priorities</option>{taskPriorities.map((priority) => <option key={priority} value={priority}>{priority[0].toUpperCase() + priority.slice(1)}</option>)}</select></label>
        </div>
        <div className="admin-task-list">{taskGroups.length ? taskGroups.map((group) => <section className="admin-task-group" key={group.id} aria-labelledby={`task-group-${group.id}`}><header><span className="admin-task-group-mark">{group.id === "internal" ? "H" : group.name.slice(0, 1).toUpperCase()}</span><div><h3 id={`task-group-${group.id}`}>{group.name}</h3><small>{group.tasks.filter((task) => !task.done).length} open · {group.tasks.length} total</small></div>{data.permissions.canEdit && <button className="admin-task-group-add" type="button" aria-expanded={quickTaskClientId === group.id} aria-controls={`task-quick-add-${group.id}`} onClick={() => { setQuickTaskClientId((current) => current === group.id ? null : group.id); setQuickTaskTitle(""); setTaskNotice(""); }}>+ Add task</button>}</header>{quickTaskClientId === group.id && data.permissions.canEdit && <form id={`task-quick-add-${group.id}`} className="admin-task-group-form" onSubmit={(event) => addTaskForClient(event, group.id, group.name)}><label htmlFor={`task-quick-title-${group.id}`}>New task for {group.name}</label><div><input id={`task-quick-title-${group.id}`} autoFocus required maxLength={300} value={quickTaskTitle} onChange={(event) => setQuickTaskTitle(event.target.value)} placeholder="What needs to be done?" disabled={quickTaskSaving} /><button className="admin-primary-button" disabled={!quickTaskTitle.trim() || quickTaskSaving}>{quickTaskSaving ? "Adding…" : "Add task"}</button><button className="admin-text-button" type="button" disabled={quickTaskSaving} onClick={() => { setQuickTaskClientId(null); setQuickTaskTitle(""); }}>Cancel</button></div></form>}{!group.tasks.length && <p className="admin-task-group-empty">No tasks in this view for {group.name}.</p>}{group.tasks.map((task) => {
          const overdue = !task.done && Boolean(task.due_date) && task.due_date! < taskToday;
          const checked = taskDoneDrafts[task.id] ?? task.done;
          const needsConfirmation = checked !== task.done;
          return <article className={`admin-task-row ${task.done ? "done" : ""} ${overdue ? "overdue" : ""}`} key={task.id}>
            <label className="admin-task-check" aria-label={task.done ? `Select ${task.title} to reopen` : `Select ${task.title} as complete`}><input type="checkbox" checked={checked} disabled={!data.permissions.canEdit || confirmingTaskId === task.id} onChange={(event) => setTaskDoneDrafts((drafts) => ({ ...drafts, [task.id]: event.target.checked }))} /><span /></label>
            <div className="admin-task-copy"><div><span className={`admin-task-priority priority-${task.priority}`}>{task.priority}</span><span className="admin-task-category">{task.category}</span></div><strong>{task.title}</strong>{task.notes && <small>{task.notes}</small>}</div>
            <div className="admin-task-actions"><time className={overdue ? "overdue" : ""}>{task.due_date ? `${overdue ? "Overdue · " : ""}${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(`${task.due_date}T12:00:00`))}` : "No due date"}</time>{needsConfirmation && <button className="admin-task-confirm" type="button" disabled={confirmingTaskId === task.id} onClick={() => confirmTaskDone(task)} aria-label={checked ? `Confirm ${task.title} is complete` : `Confirm ${task.title} is reopened`}>{confirmingTaskId === task.id ? "Saving…" : checked ? "✓ Confirm done" : "✓ Confirm reopen"}</button>}{data.permissions.canEdit && <select className="admin-task-client-select" aria-label={`Client for ${task.title}`} value={task.client_id || ""} onChange={(event) => update("task", task.id, { clientId: event.target.value })}><option value="">HBS internal</option>{data.clients.map((client) => <option key={client.id} value={client.id}>{client.business_name}</option>)}</select>}{data.permissions.canEdit && <select aria-label={`Status for ${task.title}`} value={task.status} disabled={needsConfirmation} onChange={(event) => update("task", task.id, { status: event.target.value })}>{(task.done ? taskStatuses : taskStatuses.filter((status) => status.value !== "done")).map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}</select>}{data.permissions.canEdit && <button className="admin-task-delete" type="button" onClick={() => deleteTask(task)} aria-label={`Delete ${task.title}`}>×</button>}</div>
          </article>;
        })}</section>) : <div className="admin-task-empty"><strong>Nothing in this view</strong><span>{taskView === "done" ? "Completed work will appear here." : "Create a task or change the filters to see more work."}</span></div>}</div>
      </section>
      <details className="admin-history-disclosure"><summary>Recent CRM activity <span>View history</span></summary><section className="admin-panel admin-task-activity" aria-labelledby="task-activity-title"><div className="admin-panel-heading"><div><span className="admin-section-kicker">History</span><h3 id="task-activity-title">Recent activity</h3></div><span className="admin-client-analytics-count">Latest {data.activities.length}</span></div><div className="admin-activity-list">{data.activities.length ? data.activities.map((activity) => <div className="admin-activity-row" key={activity.id}><span className="admin-activity-dot success" /><span><strong>{activity.detail || activity.action.replaceAll("_", " ")}</strong><small>{activity.entity_type} · {activity.entity_id}</small></span><time>{when(activity.created_at)}</time></div>) : <p className="admin-crm-empty">CRM changes will appear here.</p>}</div></section></details>
    </>}

    {selectedLead && <div className="admin-drawer-backdrop" onClick={() => setSelectedLeadId(null)}><aside className="admin-lead-drawer" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()} aria-label={`${selectedLead.business_name} lead details`}><header><div><span className="admin-section-kicker">Lead details</span><h2>{selectedLead.business_name}</h2><p>{selectedLead.contact_name || selectedLead.name}</p></div><button className="admin-icon-button" onClick={() => setSelectedLeadId(null)} aria-label="Close lead details">×</button></header><div className="admin-lead-contact">{selectedLead.email && <a href={`mailto:${selectedLead.email}`}>Email {selectedLead.email}</a>}{selectedLead.phone && <a href={`tel:${selectedLead.phone}`}>Call {selectedLead.phone}</a>}</div><form className="admin-lead-detail-form" onSubmit={(event) => saveLead(event, selectedLead)}><label>Stage<select name="status" defaultValue={selectedLead.status}>{stages.map((stage) => <option key={stage}>{stage}</option>)}</select></label><label>Estimated value (£)<input name="estimatedValue" type="number" min="0" defaultValue={selectedLead.estimated_value ?? ""} /></label><label>Win probability (%)<input name="probability" type="number" min="0" max="100" defaultValue={selectedLead.probability} /></label><label>Follow-up date<input name="nextActionAt" type="datetime-local" defaultValue={localDateTime(selectedLead.next_action_at)} /></label><label className="wide">Next action<input name="nextAction" defaultValue={selectedLead.next_action || ""} placeholder="What needs to happen next?" /></label><label className="wide">Requirements<textarea name="helpNeeded" rows={3} defaultValue={selectedLead.help_needed || ""} /></label><label className="wide">Internal summary<textarea name="notes" rows={3} defaultValue={selectedLead.notes || ""} /></label><label className="wide">Lost reason<textarea name="lostReason" rows={2} defaultValue={selectedLead.lost_reason || ""} placeholder="Complete this if the opportunity is lost" /></label>{data.permissions.canEdit && <button className="admin-primary-button" disabled={saving}>{saving ? "Saving…" : "Save lead"}</button>}</form>{data.permissions.canEdit && !selectedLead.converted_business_id && <button className="admin-convert-button" disabled={saving} onClick={() => convertLead(selectedLead)}>Convert to client</button>}{selectedLead.converted_business_id && <p className="admin-converted-badge">✓ Converted to client</p>}<section className="admin-drawer-section"><h3>Notes</h3>{data.permissions.canEdit && <form className="admin-note-form" onSubmit={(event) => addNote(event, selectedLead.id)}><textarea name="note" rows={2} placeholder="Add a call note, decision or update…" required /><button disabled={saving}>Add note</button></form>}{selectedNotes.map((note) => <article className="admin-note" key={note.id}><p>{note.note}</p><time>{when(note.created_at)}</time></article>)}</section><section className="admin-drawer-section"><h3>History</h3>{selectedActivities.length ? selectedActivities.map((activity) => <div className="admin-drawer-activity" key={activity.id}><i /><span><b>{activity.detail || activity.action}</b><small>{when(activity.created_at)}</small></span></div>) : <p className="admin-crm-empty">No changes recorded yet.</p>}</section></aside></div>}
  </div>;
}
