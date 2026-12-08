<script lang="ts">
  import { goto, invalidate, snapshot } from "$app/navigation";
  import { page } from "$app/state";
  import EllipsisIcon from "@lucide/svelte/icons/ellipsis";
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import {
    ApiError,
    SLUG_MAX_LENGTH,
    SLUG_PATTERN,
    deleteApp,
    describeUser,
    updateApp,
  } from "#lib/api.js";
  import { action } from "#lib/action.svelte.js";
  import ConfirmDialog, {
    type ConfirmRequest,
  } from "#lib/components/confirm-dialog.svelte";
  import CopyButton from "#lib/components/copy-button.svelte";
  import ErrorAlert from "#lib/components/error-alert.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Dialog from "#lib/components/ui/dialog/index.js";
  import * as DropdownMenu from "#lib/components/ui/dropdown-menu/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Label } from "#lib/components/ui/label/index.js";
  import * as Tabs from "#lib/components/ui/tabs/index.js";
  import { recordRecentProject } from "#lib/recent-projects.js";
  import AccessGrantSection from "./AccessGrantSection.svelte";
  import ClientSection from "./ClientSection.svelte";
  import IdpSection from "./IdpSection.svelte";
  import LinkedApiSection from "./LinkedApiSection.svelte";
  import OwnerSection from "./OwnerSection.svelte";
  import ResourceSection from "./ResourceSection.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  let app = $derived(data.app);

  // Not in `load`, which can run before the page is opened, such as on link hover.
  $effect(() => recordRecentProject(data.session.user_id, app.app_id));

  let open = $state(false);
  let name = $state("");
  let slug = $state("");
  let slugTaken = $state(false);
  let slugInput = $state<HTMLInputElement | null>(null);
  let confirming = $state<ConfirmRequest | null>(null);
  let accessGrants = $state<AccessGrantSection | null>(null);
  const save = action();
  const remove = action();

  const TABS = ["clients", "authentication", "resources", "collaborators"];
  // Underline tabs on a full-width rule, with the active underline over the rule. The rule is an
  // inset shadow rather than a border so the underline isn't clipped when the row scrolls on mobile.
  const tabTrigger =
    "h-auto flex-none whitespace-nowrap rounded-none px-2 py-2 sm:px-3 group-data-horizontal/tabs:after:bottom-0";
  let tabList = $state<HTMLElement | null>(null);
  const initialTab = page.url.searchParams.get("tab") ?? "";
  let tab = $state(TABS.includes(initialTab) ? initialTab : "clients");

  // On narrow screens the tab row scrolls sideways; keep the active tab in view (including ?tab= links).
  $effect(() => {
    void tab;
    const active = tabList?.querySelector<HTMLElement>('[data-state="active"]');
    if (!tabList || !active) return;
    const list = tabList.getBoundingClientRect();
    const rect = active.getBoundingClientRect();
    if (rect.left < list.left) tabList.scrollLeft += rect.left - list.left;
    else if (rect.right > list.right)
      tabList.scrollLeft += rect.right - list.right;
  });

  // Going back to this page loads its URL from before the tab changed (the ?tab= update is shallow),
  // so restore the tab from a snapshot of the history entry. A new entry, such as another app's
  // page reusing this component, starts from its own URL.
  snapshot<string>({
    id: "app-tab",
    capture: () => tab,
    restore: (value) => {
      // The history entry's address already has the matching ?tab=.
      if (TABS.includes(value)) {
        tab = value;
      }
    },
    // Also runs after every shallow replace (tab change), which drops this entry's snapshot. Read the address bar,
    // not page.url: page.url keeps the URL from before any shallow ?tab= change.
    reset: () => {
      const value = new URL(location.href).searchParams.get("tab") ?? "";
      tab = TABS.includes(value) ? value : "clients";
    },
  });

  function onTabChange(value: string) {
    const url = new URL(page.url.href);
    url.searchParams.set("tab", value);
    void goto(url, { state: page.state, shallow: true, replace: true });
  }

  function startEdit() {
    name = app.name;
    slug = app.slug;
    slugTaken = false;
    save.clear();
    open = true;
  }

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    slugTaken = false;
    const submitted = slug;
    const updated = await save.run(async () => {
      try {
        return await updateApp(app.app_id, { name, slug: submitted });
      } catch (e) {
        // The only conflict possible when updating a project is the slug.
        if (!(e instanceof ApiError && e.status === 409)) throw e;
        slugTaken = slug === submitted;
        if (slugTaken) slugInput?.focus();
        return undefined;
      }
    });
    if (updated) {
      open = false;
      await invalidate("app:apps");
    }
  }

  function onDelete() {
    confirming = {
      title: `Delete project "${app.name}"?`,
      description: "This also deletes its apps and APIs.",
      action: "Delete project",
      confirmText: app.slug,
      onconfirm: async () => {
        const deleted = await remove.run(async () => {
          await deleteApp(app.app_id);
          return true;
        });
        if (deleted) {
          await goto("/apps", { invalidate: ["app:apps"] });
        }
      },
    };
  }
</script>

<svelte:head>
  <title>{app.name} · My Projects · Console</title>
</svelte:head>

<div class="space-y-2">
  <nav aria-label="Breadcrumb">
    <ol class="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
      <li>
        <a href="/apps" class="hover:text-foreground hover:underline">
          My Projects
        </a>
      </li>
      <li aria-hidden="true">/</li>
      <li aria-current="page" class="truncate text-foreground">{app.name}</li>
    </ol>
  </nav>
  <div class="flex items-center justify-between gap-4">
    <h1 class="text-2xl font-semibold">{app.name}</h1>
    <div class="flex gap-2">
      <Button
        variant="outline"
        size="icon"
        aria-label="Edit project"
        title="Edit project"
        onclick={startEdit}
      >
        <PencilIcon />
      </Button>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          {#snippet child({ props })}
            <Button
              {...props}
              variant="outline"
              size="icon"
              aria-label="More actions"
            >
              <EllipsisIcon />
            </Button>
          {/snippet}
        </DropdownMenu.Trigger>
        <DropdownMenu.Content align="end">
          <DropdownMenu.Item
            variant="destructive"
            disabled={remove.pending}
            onSelect={onDelete}
          >
            <Trash2Icon />
            Delete project
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </div>
  </div>
</div>

<ErrorAlert error={remove.error} />

<Card.Root>
  <Card.Header>
    <Card.Title>Overview</Card.Title>
  </Card.Header>
  <Card.Content>
    <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
      <dt class="text-muted-foreground">Slug</dt>
      <dd><code class="font-mono">{app.slug}</code></dd>
      <dt class="text-muted-foreground">Project ID</dt>
      <dd class="flex items-center gap-1">
        <code class="font-mono">{app.app_id}</code>
        <CopyButton value={app.app_id} label="Copy project ID" />
      </dd>
      <dt class="text-muted-foreground">Collaborators</dt>
      <dd>
        <ul>
          {#each app.owners as owner (owner.user_id)}
            <li title={owner.user_id}>{describeUser(owner)}</li>
          {/each}
        </ul>
      </dd>
    </dl>
  </Card.Content>
</Card.Root>

<Tabs.Root bind:value={tab} onValueChange={onTabChange}>
  <Tabs.List
    bind:ref={tabList}
    variant="line"
    class="h-auto w-full justify-start overflow-x-auto overflow-y-hidden p-0 shadow-[inset_0_-1px_0_var(--border)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
  >
    <Tabs.Trigger value="clients" class={tabTrigger}>Apps</Tabs.Trigger>
    <Tabs.Trigger value="authentication" class={tabTrigger}>
      Sign in with Recurse
    </Tabs.Trigger>
    <Tabs.Trigger value="resources" class={tabTrigger}>APIs</Tabs.Trigger>
    <Tabs.Trigger value="collaborators" class={tabTrigger}>
      Collaborators
    </Tabs.Trigger>
  </Tabs.List>
  <Tabs.Content value="clients" class="space-y-6 pt-4">
    <ClientSection {app} />
  </Tabs.Content>
  <Tabs.Content value="authentication" class="space-y-6 pt-4">
    <IdpSection {app} idps={data.idps} />
  </Tabs.Content>
  <Tabs.Content value="resources" class="space-y-8 pt-4">
    <section class="space-y-4" aria-labelledby="own-apis-heading">
      <!-- <h2 id="own-apis-heading" class="text-lg font-semibold">This project's APIs</h2> -->
      <ResourceSection
        {app}
        grants={data.grants}
        onlink={(resourceId) => accessGrants?.linkThisProject(resourceId)}
      />
      <AccessGrantSection
        bind:this={accessGrants}
        {app}
        grants={data.grants}
        apps={data.catalog}
      />
      {#if data.heldGrants.length > 0}
        <LinkedApiSection {app} grants={data.heldGrants} />
      {/if}
    </section>
  </Tabs.Content>
  <Tabs.Content value="collaborators" class="space-y-6 pt-4">
    <OwnerSection
      {app}
      invites={data.invites}
      currentUserId={data.session.user_id}
    />
  </Tabs.Content>
</Tabs.Root>

<Dialog.Root bind:open>
  <Dialog.Content>
    <form class="grid gap-4" {onsubmit}>
      <Dialog.Header>
        <Dialog.Title>Edit project</Dialog.Title>
      </Dialog.Header>
      <div class="grid gap-2">
        <Label for="app-title">Name</Label>
        <Input
          id="app-title"
          bind:value={name}
          required
          maxlength={200}
          aria-describedby="app-title-description"
        />
        <p id="app-title-description" class="text-xs text-muted-foreground">
          The name Recursers will see in the Project Catalog.
        </p>
      </div>
      <div class="grid gap-2">
        <Label for="app-slug">Slug</Label>
        <Input
          id="app-slug"
          bind:ref={slugInput}
          bind:value={slug}
          oninput={() => (slugTaken = false)}
          aria-invalid={slugTaken}
          required
          maxlength={SLUG_MAX_LENGTH}
          pattern={SLUG_PATTERN}
          title="Lowercase letters, numbers, and single hyphens"
          aria-describedby="app-slug-description app-slug-status"
        />
        <p id="app-slug-description" class="text-xs text-muted-foreground">
          A unique, readable ID used in your project's catalog link. Use
          lowercase letters, numbers, and single hyphens. Changing it breaks
          existing catalog links.
        </p>
        <p
          id="app-slug-status"
          role="status"
          class="text-xs text-destructive empty:hidden"
        >
          {#if slugTaken}This slug is already in use. Choose another.{/if}
        </p>
      </div>
      <ErrorAlert error={save.error} />
      <Dialog.Footer>
        <Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
        <Button type="submit" disabled={save.pending}>Save</Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>

<ConfirmDialog bind:request={confirming} />
