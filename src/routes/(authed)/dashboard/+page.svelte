<script lang="ts">
  import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
  import CompassIcon from "@lucide/svelte/icons/compass";
  import FolderKanbanIcon from "@lucide/svelte/icons/folder-kanban";
  import InboxIcon from "@lucide/svelte/icons/inbox";
  import LibraryBigIcon from "@lucide/svelte/icons/library-big";
  import PlusIcon from "@lucide/svelte/icons/plus";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import { plural } from "#lib/utils.js";
  import FirstSteps from "./FirstSteps.svelte";
  import RecentProjects from "./RecentProjects.svelte";
  import { firstSteps } from "./first-steps.js";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  let apps = $derived(data.apps);

  // Show the setup checklist until it's complete, then recent projects instead.
  let setupDone = $derived(
    apps !== null && firstSteps(apps).every((s) => s.done),
  );

  let projectStat = $derived.by(() => {
    if (!apps) return null;
    if (apps.length === 0) return "No projects yet — create your first";
    const clients = apps.reduce((sum, app) => sum + app.clients.length, 0);
    return `${plural(apps.length, "project")} · ${plural(clients, "app")}`;
  });

  let catalogStat = $derived(
    data.catalog
      ? `${plural(data.catalog.length, "project")} in the catalog`
      : null,
  );

  let newestCatalogApp = $derived(
    (data.catalog ?? [])
      .filter((app) => !app.is_owner)
      .toSorted((a, b) => b.created_at.localeCompare(a.created_at))[0],
  );
</script>

<svelte:head>
  <title>Dashboard · Console</title>
</svelte:head>

<div>
  <h1 class="text-2xl font-semibold">Dashboard</h1>
  <p class="text-sm text-muted-foreground">
    Manage your projects, or explore what others are building.
  </p>
</div>

{#if data.inboxCount > 0}
  <section
    aria-label="Pending review"
    class="flex flex-col gap-3 rounded-lg border border-l-4 border-brand/40 border-l-brand bg-brand/10 px-4 py-3 sm:flex-row sm:items-center"
  >
    <div class="flex flex-1 items-center gap-3">
      <InboxIcon class="size-5 shrink-0 text-primary" aria-hidden="true" />
      <p class="text-sm">
        You have <span class="font-semibold">
          {plural(data.inboxCount, "pending invite")}
        </span>
        to review.
      </p>
    </div>
    <Button href="/inbox" size="sm" class="self-start sm:self-auto">
      Review<ArrowRightIcon data-icon="inline-end" />
    </Button>
  </section>
{/if}

<div class="grid gap-4 md:grid-cols-2">
  <Card.Root class="gap-4">
    <Card.Header class="gap-3">
      <span
        class="grid size-10 place-items-center rounded-md bg-primary/10 text-primary"
      >
        <FolderKanbanIcon class="size-5" />
      </span>
      <Card.Title class="text-lg">My Projects</Card.Title>
    </Card.Header>
    <Card.Content
      class="flex flex-1 flex-col gap-3 text-sm text-muted-foreground"
    >
      <p>Build apps and APIs for other Recursers.</p>
      {#if projectStat}
        <p class="mt-auto border-t pt-3 font-mono text-xs tabular-nums">
          {projectStat}
        </p>
      {/if}
    </Card.Content>
    <Card.Footer class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button href="/apps?new">
        <PlusIcon data-icon="inline-start" />Create project
      </Button>
      <a
        href="/apps"
        class="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {apps && apps.length > 0 ? "View your projects" : "Go to My Projects"}
      </a>
    </Card.Footer>
  </Card.Root>

  <Card.Root class="gap-4">
    <Card.Header class="gap-3">
      <span
        class="grid size-10 place-items-center rounded-md bg-primary/10 text-primary"
      >
        <LibraryBigIcon class="size-5" />
      </span>
      <Card.Title class="text-lg">Project Catalog</Card.Title>
    </Card.Header>
    <Card.Content
      class="flex flex-1 flex-col gap-3 text-sm text-muted-foreground"
    >
      <p>
        Browse projects built by other Recursers, and find APIs to use for your
        own projects.
      </p>
      {#if catalogStat}
        <p class="mt-auto border-t pt-3 font-mono text-xs tabular-nums">
          {catalogStat}
        </p>
      {/if}
    </Card.Content>
    <Card.Footer class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button href="/catalog" variant="outline">
        <CompassIcon data-icon="inline-start" />Browse catalog
      </Button>
      {#if newestCatalogApp}
        <a
          href="/catalog/apps/{newestCatalogApp.slug}"
          class="-mb-1 min-w-0 truncate pb-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Newest: {newestCatalogApp.name}
        </a>
      {/if}
    </Card.Footer>
  </Card.Root>
</div>

{#if apps === null}
  <p class="text-sm text-muted-foreground">
    We couldn't load your projects just now. Try reloading the page.
  </p>
{:else if !setupDone}
  <FirstSteps {apps} />
{:else if apps.length > 0}
  <RecentProjects {apps} />
{/if}
