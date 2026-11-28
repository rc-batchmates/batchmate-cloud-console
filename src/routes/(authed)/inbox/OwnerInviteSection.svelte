<script lang="ts">
  import { invalidate } from "$app/navigation";
  import {
    acceptOwnerInvite,
    declineOwnerInvite,
    describeOwner,
    type OwnerInvite,
  } from "#lib/api.js";
  import { action } from "#lib/action.svelte.js";
  import ConfirmDialog, { type ConfirmRequest } from "#lib/components/confirm-dialog.svelte";
  import ErrorAlert from "#lib/components/error-alert.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Table from "#lib/components/ui/table/index.js";

  let { invites }: { invites: OwnerInvite[] } = $props();

  let confirming = $state<ConfirmRequest | null>(null);
  const accept = action();
  const decline = action();

  let busy = $derived(accept.pending || decline.pending);

  async function onAccept(invite: OwnerInvite) {
    decline.clear();
    const accepted = await accept.run(() => acceptOwnerInvite(invite.invite_id));
    if (accepted) {
      await Promise.all([invalidate("app:inbox"), invalidate("app:apps")]);
    }
  }

  function onDecline(invite: OwnerInvite) {
    confirming = {
      title: `Decline invite to ${invite.app.name}?`,
      description: "You'll need a new invite to become an owner later.",
      action: "Decline",
      onconfirm: async () => {
        accept.clear();
        const declined = await decline.run(() => declineOwnerInvite(invite.invite_id));
        if (declined) {
          await invalidate("app:inbox");
        }
      },
    };
  }
</script>

<Card.Root>
  <Card.Header>
    <Card.Title>Owner invites</Card.Title>
    <Card.Description>Invitations to become an owner of an app.</Card.Description>
  </Card.Header>
  <Card.Content class="space-y-4">
    <ErrorAlert error={accept.error} />
    <ErrorAlert error={decline.error} />
    {#if invites.length === 0}
      <p class="text-sm text-muted-foreground">No pending invites.</p>
    {:else}
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.Head>App</Table.Head>
            <Table.Head>Invited by</Table.Head>
            <Table.Head>Sent</Table.Head>
            <Table.Head class="w-0"><span class="sr-only">Actions</span></Table.Head>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {#each invites as invite (invite.invite_id)}
            <Table.Row>
              <Table.Cell>
                {invite.app.name}
                <code class="ml-1 text-xs text-muted-foreground">{invite.app.slug}</code>
              </Table.Cell>
              <Table.Cell title={invite.invited_by.user_id}>
                {describeOwner(invite.invited_by)}
              </Table.Cell>
              <Table.Cell>{new Date(invite.created_at).toLocaleString()}</Table.Cell>
              <Table.Cell>
                <div class="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onclick={() => onDecline(invite)}
                  >
                    Decline
                  </Button>
                  <Button size="sm" disabled={busy} onclick={() => onAccept(invite)}>
                    Accept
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

<ConfirmDialog bind:request={confirming} />
