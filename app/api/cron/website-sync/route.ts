import { timingSafeEqual } from 'node:crypto';
import { syncWebsiteData } from '../../../../lib/database/website-sync';
export const dynamic='force-dynamic';
export const maxDuration=300;
export async function GET(request:Request) {
  const secret=process.env.CRON_SECRET;
  const actual=Buffer.from(request.headers.get('authorization')||'');
  const expected=Buffer.from(`Bearer ${secret||''}`);
  if(!secret||secret.length<32||actual.length!==expected.length||!timingSafeEqual(actual,expected)) return new Response('Unauthorized',{status:401});
  try { await syncWebsiteData(); return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}}); }
  catch { return Response.json({error:'Website data sync needs attention.'},{status:503}); }
}
