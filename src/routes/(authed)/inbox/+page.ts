import { listOwnerInvites } from "#lib/api.js";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ fetch, depends }) => {
  depends("app:inbox");
  const invites = await listOwnerInvites(fetch);
  return { ownerInvites: invites.filter((i) => i.status === "pending") };
};
