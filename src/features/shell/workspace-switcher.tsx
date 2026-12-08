"use client";

import { useOrganization, useOrganizationList } from "@clerk/nextjs";
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";
import { useEffect } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { getWorkspaceInitials } from "@/features/shell/workspace-brand-lockup";
import { tenantWorkspaceUrl } from "@/features/tenants-console/tenant-url";

type Workspace = {
  id: string;
  name: string;
  slug: string;
  imageUrl: string;
  hasImage: boolean;
};

/**
 * Lists the workspaces the user belongs to as plain links to their
 * subdomains. It deliberately doesn't change the active org here, as Clerk's
 * OrganizationSwitcher does: the Clerk session is shared by every tab, so a
 * switch made here would reach the workspace layout before the page left, and
 * the layout would read it as a switch from another tab and pause. The
 * destination's layout activates its org on arrival instead.
 *
 * Renders nothing for users with only one workspace.
 */
export function WorkspaceSwitcher({ compact = false }: { compact?: boolean }) {
  const { organization } = useOrganization();
  const { userMemberships } = useOrganizationList({
    userMemberships: { infinite: true, pageSize: 100 },
  });
  const { hasNextPage, isFetching, fetchNext } = userMemberships;

  // Platform staff are fanned out to every tenant, which can run past one
  // page. Load them all so no workspace is missing from the list.
  useEffect(() => {
    if (hasNextPage && !isFetching) fetchNext();
  }, [hasNextPage, isFetching, fetchNext]);

  const workspaces: Workspace[] = (userMemberships.data ?? [])
    .flatMap((m) =>
      m.organization.slug
        ? [
            {
              id: m.organization.id,
              name: m.organization.name,
              slug: m.organization.slug,
              imageUrl: m.organization.imageUrl,
              hasImage: m.organization.hasImage,
            },
          ]
        : [],
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  if (workspaces.length < 2) return null;

  const current = workspaces.find((w) => w.id === organization?.id);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={
          current ? `Workspace: ${current.name}. Switch workspace` : "Switch workspace"
        }
        className={cn(
          "flex min-w-0 items-center gap-1.5 font-medium transition-colors hover:bg-muted focus-ring data-popup-open:bg-muted",
          compact
            ? "h-8 max-w-36 rounded-lg px-2 text-xs pointer-coarse:h-10"
            : "h-7 rounded-md px-2 text-xs",
        )}
      >
        {current && <WorkspaceMark workspace={current} />}
        {/* On phones the compact trigger is just the workspace logo, so a
            long name can't push search off the bar. */}
        <span className={cn("truncate", compact && "hidden sm:inline")}>
          {current?.name ?? "Switch workspace"}
        </span>
        <ChevronsUpDownIcon
          aria-hidden
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground",
            compact && "hidden sm:block",
          )}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
          {workspaces.map((workspace) => {
            const isCurrent = workspace.id === current?.id;
            return (
              <DropdownMenuItem
                key={workspace.id}
                // The current workspace stays a plain item: there's nowhere to go.
                render={
                  isCurrent ? undefined : <a href={tenantWorkspaceUrl(workspace.slug)} />
                }
                aria-current={isCurrent ? "true" : undefined}
              >
                <WorkspaceMark workspace={workspace} />
                <span className="min-w-0 flex-1 truncate">{workspace.name}</span>
                {isCurrent && <CheckIcon aria-hidden className="text-muted-foreground" />}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function WorkspaceMark({ workspace }: { workspace: Workspace }) {
  if (workspace.hasImage && workspace.imageUrl.startsWith("https://")) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- Clerk-hosted logo, already sized by Clerk's CDN
      <img
        src={workspace.imageUrl}
        alt=""
        className="size-5 shrink-0 rounded-md object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex size-5 shrink-0 items-center justify-center rounded-md bg-muted text-2xs font-semibold text-muted-foreground"
    >
      {getWorkspaceInitials(workspace.name)}
    </span>
  );
}
