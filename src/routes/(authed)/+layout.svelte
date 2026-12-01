<script lang="ts">
  import { page } from "$app/state";
  import MenuIcon from "@lucide/svelte/icons/menu";
  import { Button } from "#lib/components/ui/button/index.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import * as DropdownMenu from "#lib/components/ui/dropdown-menu/index.js";
  import logo from "#lib/assets/batchmate.png";
  import type { LayoutProps } from "./$types";

  let { children, data }: LayoutProps = $props();

  let links = $derived([
    { href: "/dashboard", label: "Dashboard", count: 0 },
    { href: "/apps", label: "My Projects", count: 0 },
    { href: "/catalog", label: "App Catalog", count: 0 },
    { href: "/inbox", label: "Inbox", count: data.inboxCount },
  ]);

  const isCurrent = (href: string) => page.url.pathname.startsWith(href);
  let totalCount = $derived(links.reduce((sum, link) => sum + link.count, 0));
</script>

{#snippet countBadge(count: number)}
  {#if count > 0}
    <!-- `!`: dropdown items recolor all descendants' text on focus. -->
    <Badge class="ml-1 h-4 min-w-4 px-1 text-primary-foreground! tabular-nums">
      {count}<span class="sr-only">&nbsp;pending</span>
    </Badge>
  {/if}
{/snippet}

<header class="border-b">
  <div class="mx-auto flex h-14 max-w-5xl items-center gap-4 px-6">
    <DropdownMenu.Root>
      <DropdownMenu.Trigger class="sm:hidden">
        {#snippet child({ props })}
          <Button
            {...props}
            variant="ghost"
            size="icon-sm"
            class="{props.class} relative"
            aria-label={totalCount > 0
              ? `Menu (${totalCount} pending)`
              : "Menu"}
          >
            <MenuIcon />
            {#if totalCount > 0}
              <span
                class="absolute top-1 right-1 size-2 rounded-full bg-primary"
              ></span>
            {/if}
          </Button>
        {/snippet}
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="start" class="min-w-40">
        {#each links as link (link.href)}
          <DropdownMenu.Item>
            {#snippet child({ props })}
              <a
                {...props}
                href={link.href}
                aria-current={isCurrent(link.href) ? "page" : undefined}
                class="{props.class} aria-[current=page]:font-medium"
              >
                {link.label}
                {@render countBadge(link.count)}
              </a>
            {/snippet}
          </DropdownMenu.Item>
        {/each}
        <DropdownMenu.Separator />
        <form method="post" action="/api/auth/logout">
          <DropdownMenu.Item>
            {#snippet child({ props })}
              <button {...props} type="submit" class="{props.class} w-full">Log out</button>
            {/snippet}
          </DropdownMenu.Item>
        </form>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
    <img
      src={logo}
      alt=""
      class="h-8 w-auto rounded-sm [image-rendering:pixelated]"
    />
    <nav class="hidden flex-1 gap-1 sm:flex">
      {#each links as link (link.href)}
        <Button
          variant="ghost"
          size="sm"
          href={link.href}
          aria-current={isCurrent(link.href) ? "page" : undefined}
        >
          {link.label}
          {@render countBadge(link.count)}
        </Button>
      {/each}
    </nav>
    <form method="post" action="/api/auth/logout" class="hidden sm:block">
      <Button type="submit" variant="outline" size="sm">Log out</Button>
    </form>
  </div>
</header>

<main class="mx-auto max-w-5xl space-y-6 p-6">
  {@render children()}
</main>
