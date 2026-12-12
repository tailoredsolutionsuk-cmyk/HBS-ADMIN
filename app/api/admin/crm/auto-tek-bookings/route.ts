import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";
import { createClient } from "../../../../../lib/supabase/server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

export async function GET() {
  const auth = await createClient();
  const { data: claims, error: claimsError } = await auth.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (claimsError || !userId) return fail("AUTH_REQUIRED", 401);

  const { data: admin, error: roleError } = await auth.from("admin_users").select("role").eq("user_id", userId).maybeSingle();
  if (roleError || admin?.role !== "owner") return fail("OWNER_ACCESS_REQUIRED", 403);

  const url = process.env.HBS_BOOKINGS_DATABASE_URL;
  if (!url) return fail("BOOKING_DATABASE_NOT_CONFIGURED", 503);

  try {
    const sql = neon(url, { fetchOptions: { signal: AbortSignal.timeout(10000) } });
    const rows = await sql`
      select source_booking_id as id, booking_date::text as date,
             booking_time_local as time, service_names as services,
             source_status as booking_status, owner_status as owner_status,
             owner_job_status as job_status
      from crm.imported_bookings
      where client_key = 'auto-tek-mobile-mechanics' and source = 'autotek-supabase-website'
      order by booking_date desc, source_created_at desc, source_booking_id
      limit 1001
    `;
    return NextResponse.json({ bookings: rows.slice(0, 1000), truncated: rows.length > 1000 }, { headers });
  } catch {
    return fail("BOOKINGS_UNAVAILABLE", 503);
  }
}
