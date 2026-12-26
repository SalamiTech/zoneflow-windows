import { invoke } from "@tauri-apps/api/core";

// Secrets live in the OS credential store (Windows Credential Manager / macOS Keychain)
// via the secret_* commands in lib.rs. Never write them to localStorage.

export async function saveSecret(key: string, value: string) {
  const trimmed = value.trim();
  if (trimmed) {
    await invoke("secret_set", { key, value: trimmed });
  } else {
    await invoke("secret_delete", { key });
  }
}

export async function loadSecret(key: string): Promise<string> {
  try {
    return (await invoke<string | null>("secret_get", { key })) ?? "";
  } catch {
    return "";
  }
}

export async function hasSecret(key: string) {
  return (await loadSecret(key)).length > 0;
}

/** One-time migration: move a plaintext localStorage value into the credential store. */
export async function migrateFromLocalStorage(storageKey: string, secretKey: string) {
  const legacy = localStorage.getItem(storageKey);
  if (legacy === null) return;
  if (legacy.trim()) await saveSecret(secretKey, legacy);
  localStorage.removeItem(storageKey);
}
