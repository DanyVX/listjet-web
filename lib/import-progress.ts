export type ImportProgress<T> = { total: number; imported: number; unconfirmed: T[] };
export function beginImport<T>(rows: T[]): ImportProgress<T> {
  return { total: rows.length, imported: 0, unconfirmed: rows.slice() };
}
export function confirmChunk<T>(progress: ImportProgress<T>, confirmedCount: number): ImportProgress<T> {
  if (!Number.isInteger(confirmedCount) || confirmedCount < 0 || confirmedCount > progress.unconfirmed.length) throw new RangeError("Invalid confirmed row count");
  return { ...progress, imported: progress.imported + confirmedCount, unconfirmed: progress.unconfirmed.slice(confirmedCount) };
}
