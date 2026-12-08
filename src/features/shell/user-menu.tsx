"use client";

import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Settings } from "lucide-react";
import { useWorkspaceRoutes } from "@/features/shell/use-workspace-routes";
import { WorkspaceSwitcher } from "@/features/shell/workspace-switcher";
import { ThemeToggle } from "@/features/theming/theme-toggle";

export function UserMenu({ compact = false }: { compact?: boolean }) {
  const membership = useQuery(api.users.getMyMembership);
  const role = membership?.role ?? "viewer";
  const routes = useWorkspaceRoutes();

  return (
    <div className={compact ? "flex min-w-0 items-center gap-1.5" : "flex items-center gap-2"}>
      {/* Only users with somewhere to switch to (staff fanned out across
          tenants) see it; it renders nothing for single-workspace users. */}
      <WorkspaceSwitcher compact={compact} />
      {/* Compact (the top bar): phones reach Admin and the theme from the
          navigation sheet instead. */}
      {role === "admin" && (
        <Link
          href={routes.adminHref}
          aria-label="Admin settings"
          className={
            compact
              ? "hidden size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-ring pointer-coarse:size-10 sm:flex"
              : "flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-ring pointer-coarse:h-10"
          }
        >
          <Settings className="size-3.5" />
          <span className={compact ? "sr-only" : "hidden sm:inline"}>Admin</span>
        </Link>
      )}
      <span className={compact ? "hidden" : "rounded-full bg-muted px-2 py-0.5 text-2xs font-medium capitalize text-muted-foreground"}>
        {role}
      </span>
      <ThemeToggle className={compact ? "hidden sm:inline-flex" : undefined} />
      <UserButton />
    </div>
  );
}
