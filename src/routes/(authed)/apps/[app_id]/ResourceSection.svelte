<script lang="ts">
  import { invalidate } from "$app/navigation";
  import EllipsisIcon from "@lucide/svelte/icons/ellipsis";
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import ShieldCheckIcon from "@lucide/svelte/icons/shield-check";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import PlusIcon from "@lucide/svelte/icons/plus";
  import {
    createAccessGrant,
    createResource,
    createResourcePolicy,
    deleteResource,
    updateResource,
    type AccessGrant,
    type AppListItem,
    type Resource,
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
  import * as Table from "#lib/components/ui/table/index.js";
  import { slugify } from "#lib/utils.js";
  import AccessRuleDialog from "./AccessRuleDialog.svelte";
  import AccessRuleSummary from "./AccessRuleSummary.svelte";
  import AccessPresetFields from "./AccessPresetFields.svelte";
  import OwnAccessHint from "./OwnAccessHint.svelte";
  import {
    AUDIENCES,
    defaultAnswers,
    type Audience,
    type PresetAnswers,
  } from "./access-rules.js";

  let {
    app,
    grants,
    onlink,
  }: {
    app: AppListItem;
    grants: AccessGrant[];
    /** Opens the link dialog for this project and one of its APIs. */
    onlink: (resourceId: string) => void;
  } = $props();

  let accessRules = $state<AccessRuleDialog | null>(null);

  let open = $state(false);
  // The resource_id being edited, or null when creating a new resource.
  let editingId = $state<string | null>(null);
  let name = $state("");
  let uri = $state("");
  // Who can use a new API.
  let answers = $state<PresetAnswers>(defaultAnswers());
  // Set once a new API exists but some of its access couldn't be set up.
  // Submitting again then retries only the steps not in `accessDone`.
  let created = $state<Resource | null>(null);
  let accessDone = $state<string[]>([]);
  let confirming = $state<ConfirmRequest | null>(null);
  const save = action();
  const remove = action();

  // Answers can't change mid-save, or once the API has been added.
  let locked = $derived(save.pending || created !== null);

  function startCreate() {
    name = "";
    uri = "";
    editingId = null;
    // A new API is linked to this project by default, for all apps.
    answers = { ...defaultAnswers(), self: true, selfAudience: "any" };
    created = null;
    accessDone = [];
    save.clear();
    open = true;
  }

  function startEdit(resource: Resource) {
    name = resource.name;
    uri = resource.uri;
    editingId = resource.resource_id;
    created = null;
    save.clear();
    open = true;
  }

  async function setUpAccess(resourceId: string) {
    const { access, audience, approval, self, selfAudience } = answers;
    const typesFor = (a: Audience | "") =>
      AUDIENCES.find((x) => x.value === a)?.types ?? [];
    // Each step is keyed by what it creates, so a retry skips the ones already done.
    const steps: { key: string; run: () => Promise<unknown> }[] = [];
    if (access !== "granted") {
      for (const access_type of typesFor(audience)) {
        const target = { resource_id: resourceId, access_type };
        steps.push({
          key: `${access}:${access_type}`,
          run: () =>
            access === "all"
              ? createAccessGrant({ any_app: true, ...target })
              : createResourcePolicy({ ...target, approval }),
        });
      }
    }
    // All projects already includes this project.
    if (self && access !== "all") {
      for (const access_type of typesFor(selfAudience)) {
        steps.push({
          key: `self:${access_type}`,
          run: () =>
            createAccessGrant({
              app_id: app.app_id,
              resource_id: resourceId,
              access_type,
            }),
        });
      }
    }
    const results = await Promise.allSettled(
      steps
        .filter((s) => !accessDone.includes(s.key))
        .map(async (s) => {
          await s.run();
          accessDone.push(s.key);
        }),
    );
    const failure = results.find((r) => r.status === "rejected");
    if (failure) {
      const { reason } = failure;
      const message = reason instanceof Error ? reason.message : String(reason);
      throw new Error(
        `The API was added, but its access wasn't fully set up. ${message}`,
      );
    }
  }

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    const target = editingId;
    const saved = await save.run(async () => {
      if (target) {
        return updateResource(app.app_id, target, { name, uri });
      }
      const resource =
        created ?? (await createResource(app.app_id, { name, uri }));
      try {
        await setUpAccess(resource.resource_id);
      } catch (e) {
        created = resource;
        // Show the API, and reopen the dialog if it was closed meanwhile.
        open = true;
        await invalidate("app:apps");
        throw e;
      }
      return resource;
    });
    if (saved) {
      open = false;
      await invalidate("app:apps");
    }
  }

  function onDelete(resource: Resource) {
    confirming = {
      title: `Delete API "${resource.name}"?`,
      description: "This cannot be undone.",
      action: "Delete API",
      confirmText: slugify(resource.name) || "delete",
      onconfirm: async () => {
        const deleted = await remove.run(async () => {
          await deleteResource(app.app_id, resource.resource_id);
          return true;
        });
        if (deleted) {
          await invalidate("app:apps");
        }
      },
    };
  }
</script>

<Card.Root>
  <Card.Header>
    <Card.Title>APIs</Card.Title>
    <Card.Description>
      APIs this project offers to other projects.
    </Card.Description>
    <Card.Action>
      <Button
        variant="outline"
        size="sm"
        disabled={save.pending}
        onclick={startCreate}
      >
        <PlusIcon data-icon="inline-start" />Add API
      </Button>
    </Card.Action>
  </Card.Header>
  <Card.Content class="space-y-4">
    <ErrorAlert error={remove.error} />
    {#if app.resources.length === 0}
      <p class="text-sm text-muted-foreground">No APIs.</p>
    {:else}
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>API</Table.Head>
            <Table.Head>Access policy</Table.Head>
            <Table.Head class="w-0">
              <span class="sr-only">Actions</span>
            </Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#each app.resources as resource (resource.resource_id)}
            <Table.Row>
              <Table.Cell>
                <div class="flex flex-wrap items-center gap-1.5">
                  {resource.name}
                  <OwnAccessHint {app} {resource} {grants} {onlink} />
                </div>
                <div class="flex items-center gap-1">
                  <code class="font-mono text-xs text-muted-foreground">
                    {resource.uri}
                  </code>
                  <CopyButton
                    value={resource.uri}
                    label="Copy URI for {resource.name}"
                  />
                </div>
              </Table.Cell>
              <Table.Cell>
                <AccessRuleSummary {resource} {grants} />
              </Table.Cell>
              <Table.Cell>
                <div class="flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Edit API {resource.name}"
                    title="Edit API"
                    disabled={save.pending}
                    onclick={() => startEdit(resource)}
                  >
                    <PencilIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Edit access policy for {resource.name}"
                    title="Edit access policy"
                    onclick={() => accessRules?.edit(resource)}
                  >
                    <ShieldCheckIcon />
                  </Button>
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger>
                      {#snippet child({ props })}
                        <Button
                          {...props}
                          variant="ghost"
                          size="icon-sm"
                          aria-label="More actions for {resource.name}"
                        >
                          <EllipsisIcon />
                        </Button>
                      {/snippet}
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Content align="end">
                      <DropdownMenu.Item
                        variant="destructive"
                        disabled={remove.pending}
                        onSelect={() => onDelete(resource)}
                      >
                        <Trash2Icon />
                        Delete API
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Root>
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
  <Dialog.Content class="max-h-[90vh] overflow-y-auto">
    <form class="grid gap-4" {onsubmit}>
      <Dialog.Header>
        <Dialog.Title>{editingId ? "Edit API" : "Add API"}</Dialog.Title>
      </Dialog.Header>
      <div class="grid gap-2">
        <Label for="resource-title">Name</Label>
        <Input
          id="resource-title"
          bind:value={name}
          required
          maxlength={200}
          disabled={locked}
        />
      </div>
      <div class="grid gap-2">
        <Label for="resource-uri">URI</Label>
        <Input id="resource-uri" bind:value={uri} required disabled={locked} />
      </div>
      {#if !editingId}
        <AccessPresetFields
          value={answers}
          onchange={(next) => (answers = next)}
          disabled={locked}
          idPrefix="resource"
        />
      {/if}
      <ErrorAlert error={save.error} />
      <Dialog.Footer>
        <Button variant="outline" onclick={() => (open = false)}>
          {created ? "Close" : "Cancel"}
        </Button>
        <Button type="submit" disabled={save.pending}>
          {editingId ? "Save" : created ? "Try again" : "Add API"}
        </Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>

<AccessRuleDialog
  bind:this={accessRules}
  appId={app.app_id}
  resources={app.resources}
  {grants}
/>

<ConfirmDialog bind:request={confirming} />
