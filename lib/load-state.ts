export type LoadState<T> = { status: "loading" } | { status: "unauthenticated" } | { status: "error"; message: string } | { status: "empty" } | { status: "loaded"; data: T };
export function resolveLoad<T>(authenticated: boolean, error: string | null, data: T | null, isEmpty: (data: T) => boolean): LoadState<T> {
  if (!authenticated) return { status: "unauthenticated" };
  if (error) return { status: "error", message: error };
  if (data === null || isEmpty(data)) return { status: "empty" };
  return { status: "loaded", data };
}
