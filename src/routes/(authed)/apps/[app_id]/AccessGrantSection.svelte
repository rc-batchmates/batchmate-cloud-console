<script lang="ts">
  import { invalidate } from "$app/navigation";
  import ChevronsUpDownIcon from "@lucide/svelte/icons/chevrons-up-down";
  import UnlinkIcon from "@lucide/svelte/icons/unlink";
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import LinkIcon from "@lucide/svelte/icons/link";
  import {
    ACCESS_TYPES,
    createAccessGrant,
    deleteAccessGrant,
    type AccessGrant,
    type AccessType,
    type App,
    type AppListItem,
  } from "#lib/api.js";
  import { action } from "#lib/action.svelte.js";
  import ConfirmDialog, {
    type ConfirmRequest,
  } from "#lib/components/confirm-dialog.svelte";
  import ErrorAlert from "#lib/components/error-alert.svelte";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import { Checkbox } from "#lib/components/ui/checkbox/index.js";
  import * as Command from "#lib/components/ui/command/index.js";
  import * as Dialog from "#lib/components/ui/dialog/index.js";
  import { Label } from "#lib/components/ui/label/index.js";
  import * as Popover from "#lib/components/ui/popover/index.js";
  import * as Select from "#lib/components/ui/select/index.js";
  import * as Table from "#lib/components/ui/table/index.js";
  import * as Tabs from "#lib/components/ui/tabs/index.js";
  import {
    AUDIENCES,
    GRANT_AUDIENCES,
    PRESET_TYPES,
    accessTypeOrder,
    audienceFor,
    type Audience,
  } from "./access-rules.js";
  import GrantAccessSummary from "./GrantAccessSummary.svelte";
  import OptionRadioGroup from "./OptionRadioGroup.svelte";

  /** Stands in for an app ID when the grant is to all projects. */
  const ALL_PROJECTS = "*";

  let {
    app,
    grants,
    apps,
  }: { app: AppListItem; grants: AccessGrant[]; apps: App[] } = $props();

  /** The grants one app (or all projects, if null) holds on one resource, shown as a single row. */
  interface GrantGroup {
    key: string;
    app: App | null;
    resource: AccessGrant["resource"];
    grants: AccessGrant[];
  }

  const groupKey = (appId: string, resourceId: string) =>
    `${appId}/${resourceId}`;

  let groups = $derived.by(() => {
    const byKey = new Map<string, GrantGroup>();
    for (const grant of grants) {
      const key = groupKey(
        grant.app?.app_id ?? ALL_PROJECTS,
        grant.resource.resource_id,
      );
      let group = byKey.get(key);
      if (!group) {
        group = { key, app: grant.app, resource: grant.resource, grants: [] };
        byKey.set(key, group);
      }
      group.grants.push(grant);
    }
    for (const group of byKey.values()) {
      group.grants.sort(
        (a, b) =>
          accessTypeOrder(a.access_type) - accessTypeOrder(b.access_type),
      );
    }
    // All-project grants come first, since they affect everyone.
    return [...byKey.values()].sort(
      (a, b) => Number(a.app !== null) - Number(b.app !== null),
    );
  });

  let open = $state(false);
  let appPickerOpen = $state(false);
  let appQuery = $state("");
  // True when editing an existing app/resource pair, which can't be changed.
  let editing = $state(false);
  let grantAppId = $state("");
  let resourceId = $state("");
  let selected = $state<AccessType[]>([]);
  // Whether the presets or the per-type checkboxes are shown.
  let mode = $state<"presets" | "custom">("presets");
  let confirming = $state<ConfirmRequest | null>(null);
  const save = action();
  const remove = action();

  const describeApp = (a: App) => `${a.name} (${a.slug})`;

  let audience = $derived(audienceFor(selected));
  let isPreset = $derived(audience === "any" || audience === "server");

  /** The preset (or custom) mode that fits a set of granted types. */
  const modeFor = (types: AccessType[]) => {
    const a = audienceFor(types);
    return types.length === 0 || a === "any" || a === "server"
      ? "presets"
      : "custom";
  };

  function pickAudience(value: Audience) {
    const types = AUDIENCES.find((a) => a.value === value)?.types ?? [];
    // Presets only cover signed-in access; keep autonomous as it is.
    selected = [...selected.filter((t) => !PRESET_TYPES.includes(t)), ...types];
  }

  let allProjects = $derived(grantAppId === ALL_PROJECTS);
  let thisProject = $derived(grantAppId === app.app_id);
  let selectedApp = $derived<App | undefined>(
    thisProject ? app : apps.find((a) => a.app_id === grantAppId),
  );
  // This project has its own entry at the top of the picker.
  let otherApps = $derived(apps.filter((a) => a.app_id !== app.app_id));
  let selectedResource = $derived(
    app.resources.find((r) => r.resource_id === resourceId),
  );

  // Grants that already exist for the chosen app/resource pair.
  let existing = $derived(
    grantAppId && resourceId
      ? (groups.find((g) => g.key === groupKey(grantAppId, resourceId))
          ?.grants ?? [])
      : [],
  );
  let toCreate = $derived(
    selected.filter((t) => !existing.some((g) => g.access_type === t)),
  );
  let toDelete = $derived(
    existing.filter((g) => !selected.includes(g.access_type)),
  );

  // Start the checkboxes from what's already granted whenever the pair changes.
  function syncSelected() {
    selected = existing.map((g) => g.access_type);
    mode = modeFor(selected);
  }

  function startCreate() {
    editing = false;
    grantAppId = "";
    appQuery = "";
    resourceId = app.resources.length === 1 ? app.resources[0].resource_id : "";
    selected = [];
    mode = "presets";
    save.clear();
    open = true;
  }

  function startEdit(group: GrantGroup) {
    editing = true;
    grantAppId = group.app?.app_id ?? ALL_PROJECTS;
    resourceId = group.resource.resource_id;
    selected = group.grants.map((g) => g.access_type);
    mode = modeFor(selected);
    save.clear();
    open = true;
  }

  /**
   * Opens the dialog to link this project to one of its own APIs, with the preset that covers its
   * apps chosen: all apps if any are public clients, otherwise only apps with a server.
   */
  export function linkThisProject(resource_id: string) {
    startCreate();
    grantAppId = app.app_id;
    resourceId = resource_id;
    syncSelected();
    pickAudience(
      app.clients.some((c) => c.client_type === "public") ? "any" : "server",
    );
    mode = "presets";
  }

  function pickResource(id: string) {
    resourceId = id;
    syncSelected();
  }

  // Typing a character on the closed picker opens it with that character as the search, so the
  // keyboard flow works without clicking first.
  function onAppPickerKeydown(event: KeyboardEvent) {
    if (
      event.key.length !== 1 ||
      event.key === " " ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    appQuery = event.key;
    appPickerOpen = true;
  }

  function pickApp(appId: string) {
    grantAppId = appId;
    appPickerOpen = false;
    appQuery = "";
    syncSelected();
  }

  function toggle(type: AccessType, checked: boolean) {
    selected = checked
      ? [...selected, type]
      : selected.filter((t) => t !== type);
  }

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!grantAppId || !resourceId) {
      return;
    }
    const appId = grantAppId;
    const resId = resourceId;
    const creates = toCreate;
    const deletes = toDelete;
    const saved = await save.run(async () => {
      try {
        await Promise.all([
          ...creates.map((access_type) =>
            createAccessGrant({
              ...(appId === ALL_PROJECTS
                ? { any_app: true as const }
                : { app_id: appId }),
              resource_id: resId,
              access_type,
            }),
          ),
          ...deletes.map((grant) => deleteAccessGrant(grant.grant_id)),
        ]);
      } finally {
        // Some changes may have landed even if another failed; show the real state.
        await invalidate("app:apps");
      }
      return true;
    });
    if (saved) {
      open = false;
    }
  }

  function onRevoke(group: GrantGroup) {
    confirming = {
      title: group.app
        ? `Unlink ${group.app.name} from ${group.resource.name}?`
        : `Remove the all-projects link to ${group.resource.name}?`,
      description: group.app
        ? `${group.app.name} will lose the access it has through this link. It may need to request access again, depending on the access policy.`
        : `Projects will no longer be able to use ${group.resource.name} unless they're linked individually.`,
      action: "Unlink",
      onconfirm: async () => {
        await remove.run(async () => {
          try {
            await Promise.all(
              group.grants.map((g) => deleteAccessGrant(g.grant_id)),
            );
          } finally {
            await invalidate("app:apps");
          }
        });
      },
    };
  }
</script>

<Card.Root>
  <Card.Header>
    <Card.Title>Linked projects</Card.Title>
    <Card.Description>
      Projects that can use this project's APIs.
    </Card.Description>
    <Card.Action>
      <Button
        variant="outline"
        size="sm"
        onclick={startCreate}
        disabled={app.resources.length === 0}
      >
        <LinkIcon data-icon="inline-start" />Link project
      </Button>
    </Card.Action>
  </Card.Header>
  <Card.Content class="space-y-4">
    <ErrorAlert error={remove.error} />
    {#if app.resources.length === 0}
      <p class="text-sm text-muted-foreground">
        Add an API before linking a project to it.
      </p>
    {:else if groups.length === 0}
      <p class="text-sm text-muted-foreground">No projects are linked yet.</p>
    {:else}
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>Project</Table.Head>
            <Table.Head>API</Table.Head>
            <Table.Head>Access</Table.Head>
            <Table.Head class="w-0">
              <span class="sr-only">Actions</span>
            </Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#each groups as group (group.key)}
            <Table.Row>
              <Table.Cell>
                {#if group.app}
                  <div class="flex flex-wrap items-center gap-1.5">
                    {group.app.name}
                    {#if group.app.app_id === app.app_id}
                      <Badge variant="outline">This project</Badge>
                    {/if}
                  </div>
                  <code class="block font-mono text-xs text-muted-foreground">
                    {group.app.slug}
                  </code>
                {:else}
                  <div>All projects</div>
                {/if}
              </Table.Cell>
              <Table.Cell>
                <div>{group.resource.name}</div>
                <code class="block font-mono text-xs text-muted-foreground">
                  {group.resource.uri}
                </code>
              </Table.Cell>
              <Table.Cell>
                <GrantAccessSummary grants={group.grants} />
              </Table.Cell>
              <Table.Cell>
                <div class="flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Edit {group.app
                      ? `${group.app.name}'s`
                      : "all projects'"} access"
                    title="Edit access"
                    onclick={() => startEdit(group)}
                  >
                    <PencilIcon />
                  </Button>
                  <Button
                    variant="ghost-destructive"
                    size="icon-sm"
                    aria-label="Unlink {group.app?.name ??
                      'all projects'} from {group.resource.name}"
                    title="Unlink"
                    disabled={remove.pending}
                    onclick={() => onRevoke(group)}
                  >
                    <UnlinkIcon />
                  </Button>
                </div>
              </Table.Cell>
            </Table.Row>
          {/each}
        </Table.Body>
      </Table.Root>
    {/if}
  </Card.Content>
</Card.Root>

<Dialog.Root bind:open>
  <Dialog.Content
    onOpenAutoFocus={(event) => {
      // When editing, the project is fixed, so keep the default focus.
      if (!editing) {
        event.preventDefault();
        document.getElementById("grant-app")?.focus();
      }
    }}
  >
    <form class="grid gap-4" {onsubmit}>
      <Dialog.Header>
        <Dialog.Title>
          {#if editing && allProjects}
            Edit all projects' access
          {:else if editing && thisProject}
            Edit this project's access
          {:else if editing && selectedApp}
            Edit {selectedApp.name}'s access
          {:else if thisProject}
            Link this project
          {:else}
            Link a project
          {/if}
        </Dialog.Title>
        <Dialog.Description>
          {allProjects
            ? "Every project, including ones created later, will be able to use the API without asking."
            : "Choose which kinds of apps this project can use to call the API."}
        </Dialog.Description>
      </Dialog.Header>
      <div class="grid gap-2">
        <Label for="grant-app">Project</Label>
        <Popover.Root bind:open={appPickerOpen}>
          <Popover.Trigger disabled={editing}>
            {#snippet child({ props })}
              <Button
                {...props}
                id="grant-app"
                variant="outline"
                role="combobox"
                aria-expanded={appPickerOpen}
                class="w-full justify-between font-normal"
                onkeydown={(event: KeyboardEvent) => {
                  onAppPickerKeydown(event);
                  if (!event.defaultPrevented) {
                    (
                      props.onkeydown as
                        ((e: KeyboardEvent) => void) | undefined
                    )?.(event);
                  }
                }}
              >
                <span
                  class={selectedApp || allProjects
                    ? ""
                    : "text-muted-foreground"}
                >
                  {#if allProjects}
                    All projects
                  {:else if thisProject}
                    This project
                    <span class="text-muted-foreground">{app.name}</span>
                  {:else}
                    {selectedApp
                      ? describeApp(selectedApp)
                      : "Search projects…"}
                  {/if}
                </span>
                <ChevronsUpDownIcon class="opacity-50" />
              </Button>
            {/snippet}
          </Popover.Trigger>
          <Popover.Content
            class="w-(--bits-popover-anchor-width) p-0"
            align="start"
          >
            <Command.Root>
              <Command.Input
                placeholder="Search by name or slug…"
                bind:value={appQuery}
              />
              <Command.List>
                <Command.Empty>No projects found.</Command.Empty>
                <Command.Group>
                  <Command.Item
                    value={ALL_PROJECTS}
                    keywords={["All projects"]}
                    data-checked={allProjects}
                    onSelect={() => pickApp(ALL_PROJECTS)}
                  >
                    All projects
                  </Command.Item>
                  <Command.Item
                    value={app.app_id}
                    keywords={["This project", app.name, app.slug]}
                    data-checked={thisProject}
                    onSelect={() => pickApp(app.app_id)}
                  >
                    This project
                    <span class="text-muted-foreground">{app.name}</span>
                  </Command.Item>
                  {#each otherApps as a (a.app_id)}
                    <Command.Item
                      value={a.app_id}
                      keywords={[a.name, a.slug]}
                      data-checked={a.app_id === grantAppId}
                      onSelect={() => pickApp(a.app_id)}
                    >
                      {a.name}
                      <code class="font-mono text-muted-foreground">
                        {a.slug}
                      </code>
                    </Command.Item>
                  {/each}
                </Command.Group>
              </Command.List>
            </Command.Root>
          </Popover.Content>
        </Popover.Root>
      </div>
      <div class="grid gap-2">
        <Label for="grant-resource">API</Label>
        <Select.Root
          type="single"
          value={resourceId}
          onValueChange={pickResource}
          disabled={editing}
          required
        >
          <Select.Trigger id="grant-resource" class="w-full">
            {selectedResource?.name ?? "Select an API"}
          </Select.Trigger>
          <Select.Content>
            {#each app.resources as resource (resource.resource_id)}
              <Select.Item value={resource.resource_id} label={resource.name} />
            {/each}
          </Select.Content>
        </Select.Root>
      </div>
      <Tabs.Root bind:value={mode}>
        <Tabs.List class="w-full">
          <Tabs.Trigger value="presets">Presets</Tabs.Trigger>
          <Tabs.Trigger value="custom">Custom rules</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="presets" class="grid gap-2 pt-2">
          {#if selected.length > 0 && !isPreset}
            <p class="text-sm text-muted-foreground">
              The current access doesn't match a preset. Choose an option to
              replace it.
            </p>
          {/if}
          <span id="grant-audience-label" class="text-sm font-medium">
            What {selectedApp ? `${selectedApp.name} ` : ""}apps{allProjects
              ? " from all projects"
              : ""} can access {selectedResource?.name ?? "this API"}?
          </span>
          <OptionRadioGroup
            options={GRANT_AUDIENCES}
            value={isPreset ? (audience ?? "") : ""}
            onpick={pickAudience}
            disabled={!grantAppId || !resourceId}
            idPrefix="grant-audience"
            labelledby="grant-audience-label"
          />
        </Tabs.Content>
        <Tabs.Content value="custom" class="pt-4">
          <fieldset class="grid gap-5" disabled={!grantAppId || !resourceId}>
            <legend class="sr-only">Access types</legend>
            {#each ACCESS_TYPES as t (t.value)}
              <div class="flex items-start gap-3">
                <Checkbox
                  id={`grant-type-${t.value}`}
                  checked={selected.includes(t.value)}
                  onCheckedChange={(checked) => toggle(t.value, checked)}
                  disabled={!grantAppId || !resourceId}
                  class="mt-0.5"
                />
                <div class="grid gap-1.5">
                  <Label for={`grant-type-${t.value}`}>{t.label}</Label>
                  <span class="text-xs text-muted-foreground">
                    {t.description}
                  </span>
                </div>
              </div>
            {/each}
          </fieldset>
        </Tabs.Content>
      </Tabs.Root>
      <ErrorAlert error={save.error} />
      <Dialog.Footer>
        <Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
        <Button
          type="submit"
          disabled={save.pending ||
            !grantAppId ||
            !resourceId ||
            (toCreate.length === 0 && toDelete.length === 0)}
        >
          Save
        </Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>

<ConfirmDialog bind:request={confirming} />
