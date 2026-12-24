import { createClient } from "@/lib/supabase/server";

/** The user's first name as given by the login provider, or an empty string when it is unknown. */
export async function getFirstName(): Promise<string> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const profile = data?.claims?.user_metadata;
  const name = String(profile?.given_name ?? profile?.full_name ?? profile?.name ?? "");
  return name.trim().split(/\s+/)[0] ?? "";
}
