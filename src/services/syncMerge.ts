// Pure local-first merge helpers used by sync.ts. No browser or Supabase imports,
// so scripts/check-sync.mjs can run them under plain Node.

/** A local change not yet pushed. `deleted` holds the last copy of a removed row. */
export interface PendingEntry<T> {
  at: string;
  deleted?: T;
}
export type Pending<T> = Record<string, PendingEntry<T>>;

export interface RemoteRow {
  id: string;
  updated_at: string;
  deleted_at: string | null;
  [column: string]: unknown;
}

export function markChanged<T>(pending: Pending<T>, ids: string[], at: string): Pending<T> {
  if (ids.length === 0) return pending;
  const next = { ...pending };
  for (const id of ids) next[id] = { at };
  return next;
}

export function markDeleted<T extends { id: string }>(pending: Pending<T>, row: T, at: string): Pending<T> {
  return { ...pending, [row.id]: { at, deleted: row } };
}

/** Marks every row dirty (first sync for an account pushes all local records). */
export function markAllDirty<T extends { id: string }>(rows: T[], pending: Pending<T>, at: string): Pending<T> {
  return markChanged(pending, rows.filter((r) => !pending[r.id]).map((r) => r.id), at);
}

/** Rows to upsert: live dirty rows plus tombstones. */
export function pushQueue<T extends { id: string }>(
  rows: T[],
  pending: Pending<T>
): { row: T; deletedAt: string | null }[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const queue: { row: T; deletedAt: string | null }[] = [];
  for (const [id, entry] of Object.entries(pending)) {
    if (entry.deleted) queue.push({ row: entry.deleted, deletedAt: entry.at });
    else {
      const row = byId.get(id);
      if (row) queue.push({ row, deletedAt: null });
    }
  }
  return queue;
}

/** Drops entries that were pushed and not changed again since the push snapshot. */
export function clearPushed<T>(pending: Pending<T>, pushed: Pending<T>): Pending<T> {
  const ids = Object.keys(pushed).filter((id) => pending[id]?.at === pushed[id].at);
  if (ids.length === 0) return pending;
  const next = { ...pending };
  for (const id of ids) delete next[id];
  return next;
}

/**
 * Applies remote rows: deleted -> removed, otherwise upserted. Rows with a pending
 * local change are left alone; the local version will be pushed.
 */
export function applyRemote<T extends { id: string }>(
  rows: T[],
  pending: Pending<T>,
  remote: RemoteRow[],
  fromRemote: (row: RemoteRow) => T
): T[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const r of remote) {
    if (pending[r.id]) continue;
    if (r.deleted_at) byId.delete(r.id);
    else byId.set(r.id, fromRemote(r));
  }
  return [...byId.values()];
}

/**
 * Cursor after a page ordered by updated_at: the last row's value, kept as the exact
 * server string (microsecond precision) so paging with `gt` never skips or repeats.
 */
export function nextCursor(page: RemoteRow[], current: string | undefined): string | undefined {
  return page.length ? page[page.length - 1].updated_at : current;
}

const normName = (name: unknown) => String(name ?? "").trim().toLowerCase();

/**
 * First sync for an account: local rows not on the server that share a name
 * (trimmed, case-insensitive) with a live remote row adopt that row's id, so
 * default workspaces aren't duplicated. Returns local id -> remote id.
 */
export function matchByName<T extends { id: string; name: string }>(
  local: T[],
  remote: RemoteRow[]
): Record<string, string> {
  const remoteIds = new Set(remote.map((r) => r.id));
  const available = new Map<string, string>();
  for (const r of remote) {
    if (!r.deleted_at && !available.has(normName(r.name))) available.set(normName(r.name), r.id);
  }
  const remap: Record<string, string> = {};
  for (const l of local) {
    if (remoteIds.has(l.id)) continue;
    const remoteId = available.get(normName(l.name));
    if (!remoteId) continue;
    remap[l.id] = remoteId;
    available.delete(normName(l.name)); // each remote row is adopted at most once
  }
  return remap;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Gives rows with non-UUID ids a fresh UUID. `remap` maps old id -> new id. */
export function migrateIds<T extends { id: string }>(rows: T[]): { rows: T[]; remap: Record<string, string> } {
  const remap: Record<string, string> = {};
  const next = rows.map((r) => {
    if (UUID_RE.test(r.id)) return r;
    remap[r.id] = crypto.randomUUID();
    return { ...r, id: remap[r.id] };
  });
  return { rows: next, remap };
}
