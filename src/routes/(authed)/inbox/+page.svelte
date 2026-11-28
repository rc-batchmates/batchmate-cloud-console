<script lang="ts">
  import OwnerInviteSection from "./OwnerInviteSection.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:head>
  <title>Inbox · Console</title>
</svelte:head>

<div>
  <h1 class="text-2xl font-semibold">Inbox</h1>
  <p class="text-sm text-muted-foreground">Things that need your attention.</p>
</div>

<OwnerInviteSection invites={data.ownerInvites} />
