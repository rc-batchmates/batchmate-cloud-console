import { listApps, listCatalog } from "#lib/api.js";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ fetch, depends }) => {
  depends("app:apps");
  depends("app:catalog");
  // Everything here only enriches the dashboard; the tiles still work without it, so a failed
  // request becomes `null` instead of an error page.
  const [apps, catalog] = await Promise.all([
    listApps(fetch).catch(() => null),
    listCatalog(fetch).catch(() => null),
  ]);
  return { apps, catalog };
};
