/**
 * Server-side access to `options`. Plain settings are ordinary rows; secret
 * settings (API keys) live in Supabase Vault and are only ever read here,
 * never sent to the browser.
 */

export async function getSetting(key: string): Promise<string | null> {
  const { data, error } = await useServiceSupabase()
    .from("options")
    .select("value")
    .eq("key", key)
    .eq("is_secret", false)
    .maybeSingle();
  if (error) throw error;
  return data?.value ?? null;
}

export async function setSetting(
  key: string,
  value: string,
  description: string,
): Promise<void> {
  const { error } = await useServiceSupabase()
    .from("options")
    .upsert(
      { key, value, description, access_level: "superadmin_only" },
      { onConflict: "key" },
    );
  if (error) throw error;
}

export async function getSecretSetting(key: string): Promise<string | null> {
  const { data, error } = await useServiceSupabase().rpc("get_secret_option", {
    p_key: key,
  });
  if (error) throw error;
  return (data as string | null) ?? null;
}

export async function setSecretSetting(
  key: string,
  value: string,
  description: string,
): Promise<void> {
  const { error } = await useServiceSupabase().rpc("set_secret_option", {
    p_key: key,
    p_value: value,
    p_description: description,
  });
  if (error) throw error;
}

export async function deleteSecretSetting(key: string): Promise<void> {
  const { error } = await useServiceSupabase().rpc("delete_secret_option", {
    p_key: key,
  });
  if (error) throw error;
}

/** Whether a secret is set, its last 4 characters and when it changed */
export async function secretSettingStatus(key: string) {
  const supabase = useServiceSupabase();
  const { data: row, error } = await supabase
    .from("options")
    .select("updated_at")
    .eq("key", key)
    .eq("is_secret", true)
    .maybeSingle();
  if (error) throw error;
  if (!row) return { isSet: false };
  const value = await getSecretSetting(key);
  return {
    isSet: !!value,
    last4: value && value.length > 8 ? value.slice(-4) : undefined,
    updatedAt: row.updated_at as string | undefined,
  };
}
