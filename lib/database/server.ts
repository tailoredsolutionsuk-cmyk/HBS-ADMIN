import 'server-only';
import { PostgrestClient } from '@supabase/postgrest-js';
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';
import { createNeonTransport, type Identity } from './neon-transport';

export const usesNeon = () => process.env.CRM_DATABASE_PROVIDER === 'neon';
export const databaseServiceReady = () => !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && (usesNeon() ? process.env.HBS_CRM_DATABASE_URL : process.env.SUPABASE_SERVICE_ROLE_KEY));
export function attachNeonDatabase(client: SupabaseClient, service = false): SupabaseClient {
  if (!usesNeon()) return client;
  const db = new PostgrestClient('https://hbs-neon.internal/rest/v1', { fetch: createNeonTransport(service ? {service:true} : {service:false,identity:async()=>{
    const {data,error}=await client.auth.getClaims();
    if(error || !data?.claims?.sub) throw new Error('AUTH_REQUIRED');
    return data.claims as Identity;
  }}) });
  client.from = db.from.bind(db) as typeof client.from;
  client.rpc = db.rpc.bind(db) as typeof client.rpc;
  return client;
}

export function createServiceDatabase(): SupabaseClient {
  if (!databaseServiceReady()) throw new Error(usesNeon()?'NEON_DATABASE_NOT_CONFIGURED':'PORTAL_NOT_CONFIGURED');
  const key = usesNeon() ? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY : process.env.SUPABASE_SERVICE_ROLE_KEY;
  const client = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,key!,{auth:{persistSession:false,autoRefreshToken:false}});
  return attachNeonDatabase(client,true);
}

