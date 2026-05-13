import { appDataDir } from "@tauri-apps/api/path";
import { Stronghold } from "@tauri-apps/plugin-stronghold";

type SecretKey = "openai-admin-key" | "anthropic-api-key";

const CLIENT = "zoneflow";
const STORAGE_KEY = "zoneflow-stronghold-passphrase";
let cachedStronghold: Stronghold | null = null;

function getPassphrase() {
  const existing = localStorage.getItem(STORAGE_KEY);
  if (existing) return existing;
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const passphrase = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  localStorage.setItem(STORAGE_KEY, passphrase);
  return passphrase;
}

async function loadStronghold() {
  if (cachedStronghold) return cachedStronghold;
  const dir = await appDataDir();
  cachedStronghold = await Stronghold.load(`${dir}zoneflow.stronghold`, getPassphrase());
  return cachedStronghold;
}

async function getStore() {
  const stronghold = await loadStronghold();
  try {
    return (await stronghold.loadClient(CLIENT)).getStore();
  } catch {
    return (await stronghold.createClient(CLIENT)).getStore();
  }
}

export async function saveSecret(key: SecretKey, value: string) {
  const store = await getStore();
  if (!value.trim()) {
    await store.remove(key);
  } else {
    await store.insert(key, Array.from(new TextEncoder().encode(value.trim())));
  }
  await cachedStronghold?.save();
}

export async function loadSecret(key: SecretKey) {
  const store = await getStore();
  const bytes = await store.get(key);
  if (!bytes) return "";
  return new TextDecoder().decode(new Uint8Array(bytes));
}

export async function hasSecret(key: SecretKey) {
  return (await loadSecret(key)).length > 0;
}
