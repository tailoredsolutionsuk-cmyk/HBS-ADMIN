import { NextResponse } from "next/server";
import { getJarvisAIConnection } from "../../../../lib/ai/connection";
import { createClient } from "../../../../lib/supabase/server";
import { portalService } from "../../../../lib/portal/server";
import { usesNeon, databaseServiceReady } from "../../../../lib/database/server";
import { websiteSyncHealth } from "../../../../lib/database/website-sync";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });

  const { data: admin } = await supabase.from("admin_users").select("email,role").eq("user_id", userId).maybeSingle();
  if (!admin) return NextResponse.json({ error: "ADMIN_ACCESS_REQUIRED" }, { status: 403 });

  const fullAccess = ["owner", "admin"].includes(admin.role);
  const ai = getJarvisAIConnection();
  const websiteSync = await websiteSyncHealth();
  const activitySources = fullAccess
    ? await portalService().from("project_activity_sources").select("project_name,enabled,webhook_id,last_verified_at,last_error").eq("provider", "github").order("project_name")
    : { data: [], error: null };
  return NextResponse.json({
    role: admin.role,
    scopes: {
      clients: fullAccess ? "manage" : admin.role === "editor" ? "edit" : "read",
      leads: fullAccess ? "manage" : admin.role === "editor" ? "edit" : "read",
      tasks: fullAccess ? "manage" : admin.role === "editor" ? "edit" : "read",
      analytics: "read",
      integrations: fullAccess ? "manage" : "read",
      ai: fullAccess ? "use" : "none",
    },
    integrations: [
      { id: "supabase", name: "Supabase", configured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY), detail: usesNeon() ? "Existing account authentication; HBS website database" : "CRM database and authentication" },
      { id: "neon", name: "Neon", configured: usesNeon() && databaseServiceReady(), detail: usesNeon() ? "Isolated HBS Admin CRM database" : "CRM migration not enabled" },
      { id: "website_sync", name: "HBS website data", configured: websiteSync.ready, detail: websiteSync.ready ? "New enquiries and analytics sync when the CRM opens and daily" : websiteSync.error ? "Website data sync needs attention; existing CRM data remains available" : "Website data link awaits setup and verification" },
      { id: "github", name: "GitHub", configured: Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_OWNER && process.env.GITHUB_ADMIN_REPO), detail: "Source and repository operations" },
      { id: "vercel", name: "Vercel", configured: Boolean(process.env.VERCEL_TOKEN && process.env.VERCEL_TEAM_ID && process.env.VERCEL_ADMIN_PROJECT_ID), detail: "Deployment management API" },
      { id: "make", name: "Make", configured: Boolean(process.env.MAKE_API_TOKEN && process.env.MAKE_TEAM_ID), detail: "Business automations" },
      { id: "google_sheets", name: "Google Sheets", configured: Boolean(process.env.GOOGLE_SHEETS_CLIENT_ID && process.env.GOOGLE_SHEETS_CLIENT_SECRET && process.env.GOOGLE_SHEETS_REDIRECT_URI && process.env.GOOGLE_SHEETS_TOKEN_ENCRYPTION_KEY), detail: "Import HBS outreach prospects" },
      { id: "ai", name: ai.provider === "openai" ? "OpenAI API" : "Vercel AI Gateway", configured: ai.configured, detail: ai.model || "Model configuration required" },
    ],
    activityAutomation: {
      canManage: fullAccess,
      configured: Boolean(process.env.GITHUB_TOKEN && process.env.CRON_SECRET && activitySources.data?.length && activitySources.data.every((source) => source.webhook_id && !source.last_error)),
      sources: activitySources.data ?? [],
    },
  });
}

