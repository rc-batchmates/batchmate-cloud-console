<script lang="ts">
  import { invalidate } from "$app/navigation";
  import EllipsisIcon from "@lucide/svelte/icons/ellipsis";
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import ShieldCheckIcon from "@lucide/svelte/icons/shield-check";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import PlusIcon from "@lucide/svelte/icons/plus";
  import {
    createResource,
    deleteResource,
    updateResource,
    type AppListItem,
    type Resource,
  } from "#lib/api.js";
  import { action } from "#lib/action.svelte.js";
  import ConfirmDialog, { type ConfirmRequest } from "#lib/components/confirm-dialog.svelte";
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

  let { app }: { app: AppListItem } = $props();

  let accessRules = $state<AccessRuleDialog | null>(null);

  let open = $state(false);
  // The resource_id being edited, or null when creating a new resource.
  let editingId = $state<string | null>(null);
  let name = $state("");
  let uri = $state("");
  let confirming = $state<ConfirmRequest | null>(null);
  const save = action();
  const remove = action();

  function startCreate() {
    name = "";
    uri = "";
    editingId = null;
    save.clear();
    open = true;
  }

  function startEdit(resource: Resource) {
    name = resource.name;
    uri = resource.uri;
    editingId = resource.resource_id;
    save.clear();
    open = true;
  }

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    const target = editingId;
    const saved = await save.run(() =>
      target
        ? updateResource(app.app_id, target, { name, uri })
        : createResource(app.app_id, { name, uri }),
    );
    if (saved) {
      open = false;
      await invalidate("app:apps");
    }
  }

  function onDelete(resource: Resource) {
    confirming = {
      title: `Delete API "${resource.name}"?`,
      description: "This cannot be undone.",
      action: "Delete",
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
    <Card.Action>
      <Button variant="outline" size="sm" onclick={startCreate}>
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
                <div>{resource.name}</div>
                <div class="flex items-center gap-1">
                  <code class="font-mono text-xs text-muted-foreground">
                    {resource.uri}
                  </code>
                  <CopyButton value={resource.uri} label="Copy URI for {resource.name}" />
                </div>
              </Table.Cell>
              <Table.Cell>
                <AccessRuleSummary {resource} />
              </Table.Cell>
              <Table.Cell>
                <div class="flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Edit API {resource.name}"
                    title="Edit API"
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
                        Delete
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
  <Dialog.Content>
    <form class="grid gap-4" {onsubmit}>
      <Dialog.Header>
        <Dialog.Title>{editingId ? "Edit API" : "Add API"}</Dialog.Title>
      </Dialog.Header>
      <div class="grid gap-2">
        <Label for="resource-name">Name</Label>
        <Input id="resource-name" bind:value={name} required maxlength={200} />
      </div>
      <div class="grid gap-2">
        <Label for="resource-uri">URI</Label>
        <Input id="resource-uri" bind:value={uri} required />
      </div>
      <ErrorAlert error={save.error} />
      <Dialog.Footer>
        <Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
        <Button type="submit" disabled={save.pending}>
          {editingId ? "Save" : "Add API"}
        </Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>

<AccessRuleDialog bind:this={accessRules} />

<ConfirmDialog bind:request={confirming} />
