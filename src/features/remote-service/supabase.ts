import { createClient, SupabaseClient } from '@supabase/supabase-js';

let DbClient: SupabaseClient<any, "public", "public", any, any>;
export default function createDBClient(): SupabaseClient<any, "public", "public", any, any> {

  if (DbClient) return DbClient;
  DbClient = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!);
  // console.log(`@@ DB connected`, DbClient)
  return DbClient;

}
