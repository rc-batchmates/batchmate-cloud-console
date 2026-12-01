<script lang="ts">
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
</script>

<svelte:head>
  <title>Dashboard · Console</title>
</svelte:head>

<h1 class="text-2xl font-semibold">Dashboard</h1>

<Card.Root>
  <Card.Header>
    <Card.Title>My Projects</Card.Title>
    <Card.Description>Configure apps, identity providers, and resources.</Card.Description>
    <Card.Action>
      <Button variant="outline" href="/apps">Manage projects</Button>
    </Card.Action>
  </Card.Header>
</Card.Root>

<Card.Root>
  <Card.Header>
    <Card.Title>App Catalog</Card.Title>
    <Card.Description>Browse projects and the resources they provide.</Card.Description>
    <Card.Action>
      <Button variant="outline" href="/catalog">Browse catalog</Button>
    </Card.Action>
  </Card.Header>
</Card.Root>
