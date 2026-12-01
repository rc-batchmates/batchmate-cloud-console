<script lang="ts">
  import { goto, invalidate } from "$app/navigation";
  import ChevronsUpDownIcon from "@lucide/svelte/icons/chevrons-up-down";
  import EllipsisIcon from "@lucide/svelte/icons/ellipsis";
  import UserMinusIcon from "@lucide/svelte/icons/user-minus";
  import XIcon from "@lucide/svelte/icons/x";
  import UserPlusIcon from "@lucide/svelte/icons/user-plus";
  import {
    cancelOwnerInvite,
    createOwnerInvite,
    deleteAppOwner,
    describeOwner,
    describeUser,
    searchUsers,
    type AppListItem,
    type Owner,
    type OwnerInvite,
    type User,
  } from "#lib/api.js";
  import { action } from "#lib/action.svelte.js";
  import ConfirmDialog, {
    type ConfirmRequest,
  } from "#lib/components/confirm-dialog.svelte";
  import ErrorAlert from "#lib/components/error-alert.svelte";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Command from "#lib/components/ui/command/index.js";
  import * as Dialog from "#lib/components/ui/dialog/index.js";
  import * as DropdownMenu from "#lib/components/ui/dropdown-menu/index.js";
  import { Label } from "#lib/components/ui/label/index.js";
  import * as Popover from "#lib/components/ui/popover/index.js";
  import * as Table from "#lib/components/ui/table/index.js";

  let {
    app,
    invites,
    currentUserId,
  }: { app: AppListItem; invites: OwnerInvite[]; currentUserId: string } =
    $props();

  let confirming = $state<ConfirmRequest | null>(null);
  const remove = action();
  const cancel = action();
  const invite = action();

  let lastOwner = $derived(app.owners.length <= 1);

  function onRemove(owner: User) {
    const self = owner.user_id === currentUserId;
    confirming = {
      title: self
        ? "Remove yourself as a collaborator?"
        : `Remove ${describeUser(owner)} as a collaborator?`,
      description: self
        ? `You will no longer be able to manage ${app.name}.`
        : `They will no longer be able to manage ${app.name}.`,
      action: "Remove",
      confirmText: app.slug,
      onconfirm: async () => {
        const removed = await remove.run(async () => {
          await deleteAppOwner(app.app_id, owner.user_id);
          return true;
        });
        if (!removed) {
          return;
        }
        if (self) {
          await goto("/apps", { invalidate: ["app:apps"] });
        } else {
          await invalidate("app:apps");
        }
      },
    };
  }

  function onCancel(pending: OwnerInvite) {
    confirming = {
      title: `Cancel invite for ${describeOwner(pending.invitee)}?`,
      description: "They will no longer be able to accept it.",
      action: "Cancel invite",
      onconfirm: async () => {
        const cancelled = await cancel.run(() =>
          cancelOwnerInvite(pending.invite_id),
        );
        if (cancelled) {
          await invalidate("app:apps");
        }
      },
    };
  }

  // Invite dialog state.
  let open = $state(false);
  let pickerOpen = $state(false);
  let query = $state("");
  let results = $state<Owner[]>([]);
  let searching = $state(false);
  let selected = $state<Owner | null>(null);
  let searchSeq = 0;
  let searchTimer: ReturnType<typeof setTimeout> | undefined;

  let ownerIds = $derived(new Set(app.owners.map((o) => o.user_id)));
  let invitedIds = $derived(new Set(invites.map((i) => i.invitee.user_id)));

  function unavailableReason(user: Owner): string | null {
    if (ownerIds.has(user.user_id)) {
      return "Already a collaborator";
    }
    if (invitedIds.has(user.user_id)) {
      return "Invite pending";
    }
    return null;
  }

  function onQueryInput(value: string) {
    query = value;
    clearTimeout(searchTimer);
    const seq = ++searchSeq;
    const name = value.trim();
    if (!name) {
      results = [];
      searching = false;
      return;
    }
    searching = true;
    searchTimer = setTimeout(async () => {
      try {
        const users = await searchUsers(name);
        if (seq === searchSeq) {
          results = users;
        }
      } catch {
        if (seq === searchSeq) {
          results = [];
        }
      } finally {
        if (seq === searchSeq) {
          searching = false;
        }
      }
    }, 200);
  }

  function startInvite() {
    clearTimeout(searchTimer);
    searchSeq++;
    query = "";
    results = [];
    searching = false;
    selected = null;
    invite.clear();
    open = true;
  }

  // Typing a character on the closed picker opens it with that character as the search, so the
  // keyboard flow works without clicking first.
  function onPickerKeydown(event: KeyboardEvent) {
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
    onQueryInput(event.key);
    pickerOpen = true;
  }

  function pick(user: Owner) {
    selected = user;
    pickerOpen = false;
  }

  async function onsubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!selected) {
      return;
    }
    const userId = selected.user_id;
    const created = await invite.run(() =>
      createOwnerInvite({ app_id: app.app_id, user_id: userId }),
    );
    if (created) {
      open = false;
      await invalidate("app:apps");
    }
  }
</script>

<Card.Root>
  <Card.Header>
    <Card.Title>Collaborators</Card.Title>
    <Card.Description>People who can manage this project.</Card.Description>
    <Card.Action>
      <Button variant="outline" size="sm" onclick={startInvite}>
        <UserPlusIcon data-icon="inline-start" />Invite collaborator
      </Button>
    </Card.Action>
  </Card.Header>
  <Card.Content class="space-y-6">
    <div class="space-y-4">
      <ErrorAlert error={remove.error} />
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>Name</Table.Head>
            <Table.Head class="w-0">
              <span class="sr-only">Actions</span>
            </Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#each app.owners as owner (owner.user_id)}
            <Table.Row>
              <Table.Cell title={owner.user_id}>
                {describeUser(owner)}
                {#if owner.user_id === currentUserId}
                  <Badge variant="secondary" class="ml-1">You</Badge>
                {/if}
              </Table.Cell>
              <Table.Cell>
                <div class="flex items-center justify-end gap-1">
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger>
                      {#snippet child({ props })}
                        <Button
                          {...props}
                          variant="ghost"
                          size="icon-sm"
                          aria-label="More actions for {describeUser(owner)}"
                        >
                          <EllipsisIcon />
                        </Button>
                      {/snippet}
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Content align="end">
                      <DropdownMenu.Item
                        variant="destructive"
                        disabled={remove.pending || lastOwner}
                        onSelect={() => onRemove(owner)}
                      >
                        <UserMinusIcon />
                        Remove Collaborator
                      </DropdownMenu.Item>
                      {#if lastOwner}
                        <p
                          class="max-w-56 px-2 pb-1.5 text-xs text-muted-foreground"
                        >
                          A project must have at least one collaborator.
                        </p>
                      {/if}
                    </DropdownMenu.Content>
                  </DropdownMenu.Root>
                </div>
              </Table.Cell>
            </Table.Row>
          {/each}
        </Table.Body>
      </Table.Root>
    </div>

    <div class="space-y-4">
      <h3 class="text-sm font-medium">Pending invites</h3>
      <ErrorAlert error={cancel.error} />
      {#if invites.length === 0}
        <p class="text-sm text-muted-foreground">No pending invites.</p>
      {:else}
        <Table.Root>
          <Table.Header>
            <Table.Row>
              <Table.Head>Invitee</Table.Head>
              <Table.Head>Invited by</Table.Head>
              <Table.Head>Sent</Table.Head>
              <Table.Head class="w-0">
                <span class="sr-only">Actions</span>
              </Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {#each invites as pending (pending.invite_id)}
              <Table.Row>
                <Table.Cell title={pending.invitee.user_id}>
                  {describeOwner(pending.invitee)}
                </Table.Cell>
                <Table.Cell title={pending.invited_by.user_id}>
                  {describeOwner(pending.invited_by)}
                </Table.Cell>
                <Table.Cell>
                  {new Date(pending.created_at).toLocaleString()}
                </Table.Cell>
                <Table.Cell>
                  <div class="flex items-center justify-end gap-1">
                    <Button
                      variant="ghost-destructive"
                      size="icon-sm"
                      aria-label="Cancel invite for {describeOwner(
                        pending.invitee,
                      )}"
                      title="Cancel invite"
                      disabled={cancel.pending}
                      onclick={() => onCancel(pending)}
                    >
                      <XIcon />
                    </Button>
                  </div>
                </Table.Cell>
              </Table.Row>
            {/each}
          </Table.Body>
        </Table.Root>
      {/if}
    </div>
  </Card.Content>
</Card.Root>

<Dialog.Root bind:open>
  <Dialog.Content
    onOpenAutoFocus={(event) => {
      event.preventDefault();
      document.getElementById("invite-user")?.focus();
    }}
  >
    <form class="grid gap-4" {onsubmit}>
      <Dialog.Header>
        <Dialog.Title>Invite collaborator</Dialog.Title>
        <Dialog.Description>
          The invited person becomes a collaborator on {app.name} once they accept.
        </Dialog.Description>
      </Dialog.Header>
      <div class="grid gap-2">
        <Label for="invite-user">Person</Label>
        <Popover.Root bind:open={pickerOpen}>
          <Popover.Trigger>
            {#snippet child({ props })}
              <Button
                {...props}
                id="invite-user"
                variant="outline"
                role="combobox"
                aria-expanded={pickerOpen}
                class="w-full justify-between font-normal"
                onkeydown={(event: KeyboardEvent) => {
                  onPickerKeydown(event);
                  if (!event.defaultPrevented) {
                    (
                      props.onkeydown as
                        ((e: KeyboardEvent) => void) | undefined
                    )?.(event);
                  }
                }}
              >
                <span class={selected ? "" : "text-muted-foreground"}>
                  {selected ? describeOwner(selected) : "Search people…"}
                </span>
                <ChevronsUpDownIcon class="opacity-50" />
              </Button>
            {/snippet}
          </Popover.Trigger>
          <Popover.Content
            class="w-(--bits-popover-anchor-width) p-0"
            align="start"
          >
            <Command.Root shouldFilter={false}>
              <Command.Input
                placeholder="Search by name…"
                value={query}
                oninput={(e) => onQueryInput(e.currentTarget.value)}
              />
              <Command.List>
                {#if !query.trim()}
                  <Command.Empty>Type a name to search.</Command.Empty>
                {:else if searching}
                  <Command.Loading class="py-6 text-center text-sm">
                    Searching…
                  </Command.Loading>
                {:else}
                  <Command.Empty>No people found.</Command.Empty>
                {/if}
                <Command.Group>
                  {#each results as user (user.user_id)}
                    {@const reason = unavailableReason(user)}
                    <Command.Item
                      value={user.user_id}
                      disabled={reason !== null}
                      data-checked={user.user_id === selected?.user_id}
                      onSelect={() => pick(user)}
                    >
                      <span>{describeOwner(user)}</span>
                      {#if reason}
                        <span class="ml-auto text-xs text-muted-foreground">
                          {reason}
                        </span>
                      {/if}
                    </Command.Item>
                  {/each}
                </Command.Group>
              </Command.List>
            </Command.Root>
          </Popover.Content>
        </Popover.Root>
      </div>
      <ErrorAlert error={invite.error} />
      <Dialog.Footer>
        <Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
        <Button type="submit" disabled={invite.pending || !selected}>
          Send invite
        </Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>

<ConfirmDialog bind:request={confirming} />
