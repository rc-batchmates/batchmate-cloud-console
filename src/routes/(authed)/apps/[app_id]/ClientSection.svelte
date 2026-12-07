<script lang="ts">
  import { invalidate } from "$app/navigation";
  import EllipsisIcon from "@lucide/svelte/icons/ellipsis";
  import ExternalLinkIcon from "@lucide/svelte/icons/external-link";
  import KeyRoundIcon from "@lucide/svelte/icons/key-round";
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import PlusIcon from "@lucide/svelte/icons/plus";
  import Trash2Icon from "@lucide/svelte/icons/trash-2";
  import TriangleAlertIcon from "@lucide/svelte/icons/triangle-alert";
  import XIcon from "@lucide/svelte/icons/x";
  import {
    createClient,
    deleteClient,
    rotateClientSecret,
    updateClient,
    type AppListItem,
    type Client,
    type ClientType,
    type ClientWithSecret,
  } from "#lib/api.js";
  import { action } from "#lib/action.svelte.js";
  import ConfirmDialog, {
    type ConfirmRequest,
  } from "#lib/components/confirm-dialog.svelte";
  import CopyButton from "#lib/components/copy-button.svelte";
  import ErrorAlert from "#lib/components/error-alert.svelte";
  import * as Alert from "#lib/components/ui/alert/index.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Dialog from "#lib/components/ui/dialog/index.js";
  import * as DropdownMenu from "#lib/components/ui/dropdown-menu/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Label } from "#lib/components/ui/label/index.js";
  import * as Select from "#lib/components/ui/select/index.js";
  import * as Table from "#lib/components/ui/table/index.js";
  import { slugify } from "#lib/utils.js";

  let { app }: { app: AppListItem } = $props();

  const clientTypes: { value: ClientType; label: string }[] = [
    { value: "confidential", label: "Confidential" },
    { value: "public", label: "Public" },
  ];

  let open = $state(false);
  // The client_id being edited, or null when creating a new client.
  let editingId = $state<string | null>(null);
  let name = $state("");
  let clientType = $state<ClientType>("confidential");
  let redirectUris = $state<string[]>([]);
  let startUrl = $state("");
  let confirming = $state<ConfirmRequest | null>(null);
  const save = action();
  const mutate = action();

  let secretOpen = $state(false);
  let revealed = $state<ClientWithSecret | null>(null);

  function startCreate() {
    name = "";
    clientType = "confidential";
    redirectUris = [""];
    startUrl = "";
    editingId = null;
    save.clear();
    open = true;
  }

  function startEdit(client: Client) {
    name = client.name;
    redirectUris = [...client.redirect_uris];
    startUrl = client.start_url ?? "";
    editingId = client.client_id;
    save.clear();
    open = true;
  }

  function showSecret(client: ClientWithSecret) {
    if (client.client_secret) {
      revealed = client;
      secretOpen = true;
    }
  }

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    const redirect_uris = redirectUris.map((uri) => uri.trim());
    const start_url = startUrl.trim() || null;
    const target = editingId;
    const saved = await save.run(async () => {
      if (target) {
        await updateClient(app.app_id, target, {
          name,
          redirect_uris,
          start_url,
        });
      } else {
        showSecret(
          await createClient(app.app_id, {
            client_type: clientType,
            name,
            redirect_uris,
            start_url,
          }),
        );
      }
      return true;
    });
    if (saved) {
      open = false;
      await invalidate("app:apps");
    }
  }

  function onRotate(client: Client) {
    confirming = {
      title: `Rotate the secret for "${client.name}"?`,
      description: "The current secret stops working immediately.",
      action: "Rotate secret",
      confirmText: slugify(client.name) || "rotate",
      onconfirm: async () => {
        const rotated = await mutate.run(() =>
          rotateClientSecret(app.app_id, client.client_id),
        );
        if (rotated) {
          showSecret(rotated);
          await invalidate("app:apps");
        }
      },
    };
  }

  function onDelete(client: Client) {
    confirming = {
      title: `Delete app "${client.name}"?`,
      description: "Anything using this app will stop working.",
      action: "Delete app",
      confirmText: slugify(client.name) || "delete",
      onconfirm: async () => {
        const deleted = await mutate.run(async () => {
          await deleteClient(app.app_id, client.client_id);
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
    <Card.Title>Apps</Card.Title>
    <Card.Action>
      <Button variant="outline" size="sm" onclick={startCreate}>
        <PlusIcon data-icon="inline-start" />Add app
      </Button>
    </Card.Action>
  </Card.Header>
  <Card.Content class="space-y-4">
    <ErrorAlert error={mutate.error} />
    {#if app.clients.length === 0}
      <p class="text-sm text-muted-foreground">No apps.</p>
    {:else}
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>Name</Table.Head>
            <Table.Head>Type</Table.Head>
            <Table.Head>Client ID</Table.Head>
            <Table.Head>Start URL</Table.Head>
            <Table.Head class="w-0">
              <span class="sr-only">Actions</span>
            </Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#each app.clients as client (client.client_id)}
            <Table.Row>
              <Table.Cell>{client.name}</Table.Cell>
              <Table.Cell>
                <Badge variant="secondary">{client.client_type}</Badge>
              </Table.Cell>
              <Table.Cell>
                <div class="flex items-center gap-1">
                  <code class="font-mono">{client.client_id}</code>
                  <CopyButton
                    value={client.client_id}
                    label="Copy client ID for {client.name}"
                  />
                </div>
              </Table.Cell>
              <Table.Cell class="max-w-64">
                {#if client.start_url}
                  <a
                    href={client.start_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex max-w-full items-center gap-1 hover:underline"
                  >
                    <span class="truncate">{client.start_url}</span>
                    <ExternalLinkIcon
                      class="size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span class="sr-only">(opens in a new tab)</span>
                  </a>
                {:else}
                  <span class="text-muted-foreground">—</span>
                {/if}
              </Table.Cell>
              <Table.Cell>
                <div class="flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Edit {client.name}"
                    title="Edit"
                    onclick={() => startEdit(client)}
                  >
                    <PencilIcon />
                  </Button>
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger>
                      {#snippet child({ props })}
                        <Button
                          {...props}
                          variant="ghost"
                          size="icon-sm"
                          aria-label="More actions for {client.name}"
                        >
                          <EllipsisIcon />
                        </Button>
                      {/snippet}
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Content align="end">
                      {#if client.client_type === "confidential"}
                        <DropdownMenu.Item
                          disabled={mutate.pending}
                          onSelect={() => onRotate(client)}
                        >
                          <KeyRoundIcon />
                          Rotate secret
                        </DropdownMenu.Item>
                        <DropdownMenu.Separator />
                      {/if}
                      <DropdownMenu.Item
                        variant="destructive"
                        disabled={mutate.pending}
                        onSelect={() => onDelete(client)}
                      >
                        <Trash2Icon />
                        Delete app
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
        <Dialog.Title>{editingId ? "Edit app" : "Add app"}</Dialog.Title>
      </Dialog.Header>
      <div class="grid gap-2">
        <Label for="client-title">Name</Label>
        <Input id="client-title" bind:value={name} required maxlength={200} />
      </div>
      {#if !editingId}
        <div class="grid gap-2">
          <Label for="client-type">Type</Label>
          <Select.Root type="single" bind:value={clientType}>
            <Select.Trigger id="client-type" class="w-full">
              {clientTypes.find((t) => t.value === clientType)?.label}
            </Select.Trigger>
            <Select.Content>
              {#each clientTypes as type (type.value)}
                <Select.Item value={type.value} label={type.label} />
              {/each}
            </Select.Content>
          </Select.Root>
        </div>
      {/if}
      <div
        class="grid gap-2"
        role="group"
        aria-labelledby="client-redirect-uris"
      >
        <Label id="client-redirect-uris">Redirect URIs</Label>
        {#each redirectUris as _, i (i)}
          <div class="flex gap-2">
            <Input
              type="url"
              bind:value={redirectUris[i]}
              required
              placeholder="https://example.com/callback"
              aria-label="Redirect URI {i + 1}"
            />
            <Button
              variant="outline"
              size="icon"
              aria-label="Remove redirect URI {i + 1}"
              onclick={() => redirectUris.splice(i, 1)}
            >
              <XIcon />
            </Button>
          </div>
        {/each}
        <Button
          variant="outline"
          size="sm"
          class="justify-self-start"
          onclick={() => redirectUris.push("")}
        >
          <PlusIcon /> Add redirect URI
        </Button>
      </div>
      <div class="grid gap-2">
        <Label for="client-start-url">
          Start URL <span class="text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id="client-start-url"
          type="url"
          bind:value={startUrl}
          maxlength={2048}
          placeholder="https://example.com"
          aria-describedby="client-start-url-hint"
        />
        <p id="client-start-url-hint" class="text-xs text-muted-foreground">
          Where to find this app (e.g. homepage, app store link). Displayed in
          the Project Catalog.
        </p>
      </div>
      <ErrorAlert error={save.error} />
      <Dialog.Footer>
        <Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
        <Button type="submit" disabled={save.pending}>
          {editingId ? "Save" : "Add app"}
        </Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={secretOpen}>
  <Dialog.Content>
    {#if revealed}
      <Dialog.Header>
        <Dialog.Title>Client secret for "{revealed.name}"</Dialog.Title>
      </Dialog.Header>
      <div class="grid gap-2">
        <Label for="revealed-client-id">Client ID</Label>
        <div class="flex gap-2">
          <Input
            id="revealed-client-id"
            class="font-mono"
            readonly
            value={revealed.client_id}
          />
          <CopyButton
            value={revealed.client_id}
            label="Copy client ID"
            variant="outline"
            size="icon"
          />
        </div>
      </div>
      <div class="grid gap-2">
        <Label for="revealed-client-secret">Client secret</Label>
        <div class="flex gap-2">
          <Input
            id="revealed-client-secret"
            class="font-mono"
            readonly
            value={revealed.client_secret}
          />
          <CopyButton
            value={revealed.client_secret ?? ""}
            label="Copy secret"
            variant="outline"
            size="icon"
          />
        </div>
      </div>
      <Alert.Root
        variant="destructive"
        class="border-destructive/50 bg-destructive/10"
      >
        <TriangleAlertIcon />
        <Alert.Description>
          Copy this secret now. It won't be shown again.
        </Alert.Description>
      </Alert.Root>
      <Dialog.Footer>
        <Button onclick={() => (secretOpen = false)}>Done</Button>
      </Dialog.Footer>
    {/if}
  </Dialog.Content>
</Dialog.Root>

<ConfirmDialog bind:request={confirming} />
