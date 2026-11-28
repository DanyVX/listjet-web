/** Only a job identifier is stored; job contents remain behind authenticated APIs. */
export function jobRecoveryKey(userId: string, storeId: string): string {
  return `lj_generation_job_v1:${encodeURIComponent(userId)}:${encodeURIComponent(storeId)}`;
}

export type JobStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function readRecoveryJob(storage: JobStorage, key: string): string | null {
  try {
    const id = storage.getItem(key);
    return id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function writeRecoveryJob(storage: JobStorage, key: string, id: string): boolean {
  try { storage.setItem(key, id); return true; } catch { return false; }
}

export function clearRecoveryJob(storage: JobStorage, key: string): void {
  try { storage.removeItem(key); } catch { /* Storage may be unavailable. */ }
}
