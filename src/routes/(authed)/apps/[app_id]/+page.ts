import { error } from "@sveltejs/kit";
import { listAccessGrants, listApps, listCatalog, listIdps, listOwnerInvites } from "#lib/api.js";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ fetch, depends, params }) => {
  depends("app:apps");
  // Grants on this project's APIs, and grants this project holds on other projects' APIs.
  const grants = listAccessGrants(fetch, { resource_app_id: params.app_id });
  const heldGrants = listAccessGrants(fetch, { app_id: params.app_id });
  const invites = listOwnerInvites(fetch, params.app_id);
  // Grants and invites 404 for apps the user doesn't own; report that as the app missing below.
  grants.catch(() => {});
  heldGrants.catch(() => {});
  invites.catch(() => {});
  const [apps, idps, catalog] = await Promise.all([
    listApps(fetch),
    listIdps(fetch),
    listCatalog(fetch),
  ]);
  const app = apps.find((a) => a.app_id === params.app_id);
  if (!app) {
    error(404, "project not found");
  }
  const pendingInvites = (await invites).filter((i) => i.status === "pending");
  // Links to this project's own APIs already show under its linked projects.
  const otherGrants = (await heldGrants).filter((g) => g.resource_app.app_id !== params.app_id);
  return {
    app,
    idps,
    catalog,
    grants: await grants,
    heldGrants: otherGrants,
    invites: pendingInvites,
  };
};
