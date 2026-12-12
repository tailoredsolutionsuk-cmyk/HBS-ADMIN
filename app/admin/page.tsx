"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { AdminShell, type AdminView, Icon } from "./admin-ui";
import CrmPanel from "./crm-panel";
import IntegrationsPanel from "./integrations-panel";
import JarvisPanel from "./jarvis-panel";
import type { MetricsCrmData } from "./metrics-panel";
import { adminViewFromSlug, adminViewSlugs } from "../../lib/crm/admin-navigation";

const BuilderPanel = dynamic(() => import("./builder-panel"), { loading: () => <DashboardSkeleton label="Opening website studio" /> });
const MetricsPanel = dynamic(() => import("./metrics-panel"), { loading: () => <DashboardSkeleton label="Opening business metrics" /> });
const OutreachPanel = dynamic(() => import("./outreach-panel"), { loading: () => <DashboardSkeleton label="Opening Outreach & Follow-up" /> });
const LeadFinderPanel = dynamic(() => import("./lead-finder-panel"), { loading: () => <DashboardSkeleton label="Opening Lead Finder" /> });
const CalendarPanel = dynamic(() => import("./calendar-panel"), { loading: () => <DashboardSkeleton label="Opening calendar" /> });
const Overview = dynamic(() => import("../../components/ui/app-1"), { loading: () => <DashboardSkeleton /> });
const SalesPanel = dynamic(() => import("./sales-panel"), { loading: () => <DashboardSkeleton label="Opening sales dashboard" /> });

type Website = { name: string; domain: string; type: string; status: string; color: string; updated: string; deployment: string };
type Activity = { title: string; detail: string; time: string; tone: string };
type DashboardStats = { activeWebsites: number | string; deployments: number | string; teamMembers: number | string; uptime: string; pageViews30d?: number };
type CrmData = MetricsCrmData & { permissions?: { canEdit: boolean } };

const fallbackStats: DashboardStats = { activeWebsites: 0, deployments: "—", teamMembers: "—", uptime: "—", pageViews30d: 0 };
const fallbackCrm: CrmData = { clients: [], clientAnalytics: [], leads: [], tasks: [], portalUsers: [], projectActivities: [], metrics: { clients: 0, openLeads: 0, pipelineValue: 0, weightedValue: 0, overdueFollowUps: 0, tasksDue: 0 } };



function DashboardSkeleton({ label = "Loading workspace" }: { label?: string }) {
  return <div className="admin-dashboard-skeleton" aria-busy="true" aria-label={label}><span /><span /><span /><span /></div>;
}

export default function AdminPage() {
  const [activeView, setActiveView] = useState<AdminView>("Overview");
  const [builderStart, setBuilderStart] = useState(0);
  const [builderDirty, setBuilderDirty] = useState(false);
  const [createSignal, setCreateSignal] = useState(0);
  const [clientSection, setClientSection] = useState<"directory" | "pipeline">("directory");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [websites, setWebsites] = useState<Website[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [stats, setStats] = useState<DashboardStats>(fallbackStats);
  const [crm, setCrm] = useState<CrmData>(fallbackCrm);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  const navigate = (view: AdminView, startWebsite = false) => {
    const targetView = view === "Pipeline" ? "Clients" : view;
    if (activeView === "Websites" && targetView !== activeView && builderDirty && !window.confirm("Leave the builder and discard unsaved changes?")) return false;
    if (view === "Pipeline") {
      setClientSection("pipeline");
    } else if (targetView === "Clients") {
      setClientSection("directory");
    }
    setBuilderDirty(false);
    if (targetView === "Websites") setBuilderStart(startWebsite ? (value) => value + 1 : 0);
    setActiveView(targetView);
    window.scrollTo({ top: 0 });
    const url = new URL(window.location.href);
    url.searchParams.set("view", adminViewSlugs[view]);
    window.history.replaceState(null, "", url);
    return true;
  };

  const create = (view: "Pipeline" | "Tasks" | "Websites") => {
    if (view === "Websites") navigate("Websites", true);
    else {
      if (navigate(view)) setCreateSignal((value) => value + 1);
    }
  };

  const toggleMobile = useCallback(() => setMobileOpen((value) => !value), []);
  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { window.localStorage.setItem("hbs-sidebar-collapsed", String(next)); } catch { /* Optional preference storage. */ }
  };

  useEffect(() => {
    const requestedView = adminViewFromSlug(new URLSearchParams(window.location.search).get("view"));
    setActiveView(requestedView === "Pipeline" ? "Clients" : requestedView);
    if (requestedView === "Pipeline") setClientSection("pipeline");
    try { setCollapsed(window.localStorage.getItem("hbs-sidebar-collapsed") === "true"); } catch { /* Keep the default layout. */ }
    let mounted = true;
    Promise.all([fetch("/api/admin/overview", { cache: "no-store" }), fetch("/api/admin/crm", { cache: "no-store" })])
      .then(async ([overviewResponse, crmResponse]) => {
        if (!overviewResponse.ok || !crmResponse.ok) throw new Error("Workspace data could not be loaded.");
        const [overviewData, crmData] = await Promise.all([overviewResponse.json(), crmResponse.json()]);
        if (!mounted) return;
        setWebsites(overviewData.websites ?? []);
        setActivities(overviewData.activities ?? []);
        setStats(overviewData.stats ?? fallbackStats);
        setCrm(crmData);
        setConnected(true);
      })
      .catch(() => { if (mounted) setNotice("Some live workspace data could not be loaded."); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  const module = (() => {
    if (activeView === "Overview") return loading ? <DashboardSkeleton /> : <Overview websites={websites} activities={activities} stats={stats} crm={crm} available={connected} onNavigate={navigate} onCreate={create} />;
    if (activeView === "Websites") return <BuilderPanel startNew={builderStart} onDirty={setBuilderDirty} />;
    if (activeView === "JARVIS CEO") return <JarvisPanel />;
    if (activeView === "Integrations") return <IntegrationsPanel />;
    if (activeView === "Metrics") return <MetricsPanel data={crm} loading={loading} onNavigate={navigate} />;
    if (activeView === "Lead Finder") return <LeadFinderPanel onOpenPipeline={() => navigate("Pipeline")} />;
    if (activeView === "Outreach & Follow-up") return <OutreachPanel onOpenPipeline={() => navigate("Pipeline")} onOpenIntegrations={() => navigate("Integrations")} />;
    if (activeView === "Calendar") return <CalendarPanel tasks={crm.tasks} clients={crm.clients} onOpenTasks={() => navigate("Tasks")} />;
    if (activeView === "Sales") return <SalesPanel onOpenPipeline={() => navigate("Pipeline")} onAddLead={() => create("Pipeline")} />;
    return <CrmPanel mode={activeView as "Pipeline" | "Clients" | "Tasks"} startCreate={createSignal} clientSection={clientSection} onClientSectionChange={(section) => navigate(section === "pipeline" ? "Pipeline" : "Clients")} />;
  })();

  return <AdminShell clients={crm.clients} activeView={activeView} collapsed={collapsed} mobileOpen={mobileOpen} connected={connected} loading={loading} onNavigate={navigate} onCreateTask={crm.permissions?.canEdit ? () => create("Tasks") : undefined} onToggleCollapsed={toggleCollapsed} onToggleMobile={toggleMobile}><div className="admin-main" id="admin-main" tabIndex={-1}>{module}</div>{notice ? <div className="admin-toast" role="status"><span>!</span>{notice}<button onClick={() => setNotice("")} aria-label="Dismiss notification"><Icon name="x" size={13} /></button></div> : null}</AdminShell>;
}
