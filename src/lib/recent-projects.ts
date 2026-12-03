/** Remembers which projects each user opened in this browser, as project IDs, newest first. */

// More than the dashboard shows, so deleted projects can be skipped.
const MAX_STORED = 10;

const storageKey = (userId: string) => `recent-projects:${userId}`;

export function getRecentProjects(userId: string): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey(userId)) ?? "[]");
    if (!Array.isArray(stored)) return [];
    return [...new Set(stored.filter((id): id is string => typeof id === "string"))];
  } catch {
    // Storage is blocked or its contents are invalid.
    return [];
  }
}

export function recordRecentProject(userId: string, appId: string) {
  const others = getRecentProjects(userId).filter((id) => id !== appId);
  const updated = [appId, ...others].slice(0, MAX_STORED);
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(updated));
  } catch {
    // Storage is blocked or full; recent projects are optional.
  }
}

export function clearRecentProjects(userId: string) {
  try {
    localStorage.removeItem(storageKey(userId));
  } catch {
    // Storage is blocked, so nothing was saved.
  }
}
