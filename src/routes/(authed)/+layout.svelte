<script lang="ts">
  import { page } from "$app/state";
  import MenuIcon from "@lucide/svelte/icons/menu";
  import { Button } from "#lib/components/ui/button/index.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import * as DropdownMenu from "#lib/components/ui/dropdown-menu/index.js";
  import { clearRecentProjects } from "#lib/recent-projects.js";
  import type { LayoutProps } from "./$types";

  let { children, data }: LayoutProps = $props();

  let links = $derived([
    { href: "/dashboard", label: "Dashboard", count: 0 },
    { href: "/apps", label: "My Projects", count: 0 },
    { href: "/catalog", label: "Project Catalog", count: 0 },
    { href: "/inbox", label: "Inbox", count: data.inboxCount },
  ]);

  const isCurrent = (href: string) => page.url.pathname.startsWith(href);
  let totalCount = $derived(links.reduce((sum, link) => sum + link.count, 0));

  const onSignOut = () => clearRecentProjects(data.session.user_id);
</script>

{#snippet countBadge(count: number, onChrome = false)}
  {#if count > 0}
    <!-- `!`: dropdown items recolor all descendants' text on focus. -->
    <Badge
      class={[
        "ml-1.5 h-4 min-w-4 rounded-[3px] px-1 font-mono text-[11px] leading-none font-semibold tabular-nums",
        onChrome ? "bg-brand text-chrome!" : "text-primary-foreground!",
      ]}
    >
      {count}<span class="sr-only">&nbsp;pending</span>
    </Badge>
  {/if}
{/snippet}

<header class="bg-chrome text-chrome-foreground [color-scheme:dark]">
  <div class="mx-auto flex h-14 max-w-5xl items-center gap-4 px-6">
    <DropdownMenu.Root>
      <DropdownMenu.Trigger class="sm:hidden">
        {#snippet child({ props })}
          <Button
            {...props}
            variant="ghost"
            size="icon-sm"
            class="{props.class} relative text-chrome-foreground hover:bg-white/10 dark:hover:bg-white/10 hover:text-chrome-foreground aria-expanded:bg-white/10 aria-expanded:text-chrome-foreground focus-visible:ring-ring/60"
            aria-label={totalCount > 0
              ? `Menu (${totalCount} pending)`
              : "Menu"}
          >
            <MenuIcon />
            {#if totalCount > 0}
              <span class="absolute top-1 right-1 size-2 rounded-full bg-brand"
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
        <form method="post" action="/api/auth/logout" onsubmit={onSignOut}>
          <DropdownMenu.Item>
            {#snippet child({ props })}
              <button {...props} type="submit" class="{props.class} w-full">
                Sign out
              </button>
            {/snippet}
          </DropdownMenu.Item>
        </form>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
    <img
      src="/batchmate-alpha.png"
      alt=""
      class="h-8 w-auto rounded-sm [image-rendering:pixelated]"
    />
    <nav class="hidden h-full flex-1 gap-1 self-stretch sm:flex">
      {#each links as link (link.href)}
        <a
          href={link.href}
          aria-current={isCurrent(link.href) ? "page" : undefined}
          class="inline-flex items-center gap-2 border-y-3 border-transparent px-3 text-sm font-medium whitespace-nowrap text-chrome-foreground/80 transition-colors outline-none hover:bg-white/5 hover:text-chrome-foreground focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:ring-inset aria-[current=page]:border-b-brand aria-[current=page]:text-chrome-foreground"
        >
          {link.label}
          {@render countBadge(link.count, true)}
        </a>
      {/each}
    </nav>
    <form method="post" action="/api/auth/logout" onsubmit={onSignOut} class="hidden sm:block">
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        class="border-white/20 text-chrome-foreground hover:bg-white/10 dark:hover:bg-white/10 hover:text-chrome-foreground focus-visible:ring-ring/60"
      >
        Sign out
      </Button>
    </form>
  </div>
</header>

<main class="mx-auto max-w-5xl space-y-6 p-6">
  {@render children()}
</main>
