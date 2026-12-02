import type { AppListItem } from "#lib/api.js";

export interface Step {
  title: string;
  description: string;
  done: boolean;
  href: string;
  action: string;
  optional?: boolean;
}

/** Deep-link into a project tab when there's exactly one project; otherwise let the user pick. */
function projectTab(apps: AppListItem[], tab: string): string {
  return apps.length === 1 ? `/apps/${apps[0].app_id}?tab=${tab}` : "/apps";
}

/** Setup checklist; a step is done once any of the user's projects satisfies it. */
export function firstSteps(apps: AppListItem[]): Step[] {
  const has = (pred: (app: AppListItem) => boolean) => apps.some(pred);
  return [
    {
      title: "Create your first project",
      description: "A project is a group of related apps and APIs for Recurse projects.",
      done: apps.length > 0,
      href: "/apps?new",
      action: "Create project",
    },
    {
      title: "Add an app",
      description:
        "Register a website, app, or device where Recursers can access your project. You'll get OAuth credentials.",
      done: has((a) => a.clients.length > 0),
      href: projectTab(apps, "clients"),
      action: "Add app",
    },
    {
      title: "Set up Sign in with Recurse",
      description: "Let Recursers sign in to your project with their Recurse account.",
      done: has((a) => a.idps.length > 0),
      href: projectTab(apps, "authentication"),
      action: "Set up",
    },
    {
      title: "Publish an API",
      description: "Let Recursers discover and connect to APIs your project publishes.",
      done: has((a) => a.resources.length > 0),
      href: projectTab(apps, "resources"),
      action: "Add API",
      optional: true,
    },
    {
      title: "Invite a collaborator",
      description: "Share management of a project with other Recursers.",
      done: has((a) => a.owners.length > 1),
      href: projectTab(apps, "collaborators"),
      action: "Invite",
      optional: true,
    },
  ];
}
