import { describe, expect, it } from "vitest";
import { clearRecoveryJob, jobRecoveryKey, readRecoveryJob, writeRecoveryJob } from "../job-recovery";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

describe("generation job recovery", () => {
  it("keeps recovery identifiers scoped to the user and store", () => {
    const storage = memoryStorage();
    const key = jobRecoveryKey("user-a", "store-a");
    const id = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
    expect(writeRecoveryJob(storage, key, id)).toBe(true);
    expect(readRecoveryJob(storage, key)).toBe(id);
    expect(readRecoveryJob(storage, jobRecoveryKey("user-a", "store-b"))).toBeNull();
    expect(readRecoveryJob(storage, jobRecoveryKey("user-b", "store-a"))).toBeNull();
    clearRecoveryJob(storage, key);
    expect(readRecoveryJob(storage, key)).toBeNull();
  });

  it("rejects malformed IDs and handles unavailable storage", () => {
    const storage = memoryStorage();
    storage.setItem("key", "../not-a-uuid");
    expect(readRecoveryJob(storage, "key")).toBeNull();
    const broken = { getItem: () => { throw Error("blocked"); }, setItem: () => { throw Error("blocked"); }, removeItem: () => { throw Error("blocked"); } };
    expect(readRecoveryJob(broken, "key")).toBeNull();
    expect(writeRecoveryJob(broken, "key", "id")).toBe(false);
    expect(() => clearRecoveryJob(broken, "key")).not.toThrow();
  });
});
