import {createClient} from '@supabase/supabase-js';

export function accountClient({url,publishableKey},detectSessionInUrl=false) {
  return createClient(url,publishableKey,{auth:{
    flowType:'pkce',
    storageKey:'art-atlas-account-auth-v1:'+new URL(url).host,
    persistSession:true,autoRefreshToken:true,detectSessionInUrl
  }});
}
