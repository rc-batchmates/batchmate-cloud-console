import { redirect } from "@sveltejs/kit";
import { listOwnerInvites } from "#lib/api.js";
import { getSession } from "#lib/session.js";
import type { LayoutLoad } from "./$types";

export const load: LayoutLoad = async ({ fetch, depends }) => {
  depends("app:inbox");
  const session = await getSession(fetch);
  if (!session) {
    redirect(307, "/");
  }
  // The nav badge is best-effort: a failure here shouldn't take down every page.
  const inboxCount = await listOwnerInvites(fetch)
    .then((invites) => invites.filter((i) => i.status === "pending").length)
    .catch(() => 0);
  return { session, inboxCount };
};
