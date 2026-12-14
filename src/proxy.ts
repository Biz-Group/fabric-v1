import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { mcpProxy, oauthSignInRedirect } from "@/lib/mcp-proxy";
import {
  getTenantSubdomain,
  isPublicSiteHost,
  isTenantsConsoleHost,
} from "@/lib/subdomain";

// Auth pages live only on tenant subdomains, never on apex. Apex is pure
// marketing.
const isAuthPath = createRouteMatcher(["/sign-in(.*)", "/sign-up(.*)"]);
const isJoinOrganizationPath = createRouteMatcher([
  "/join-organization(.*)",
  "/api/join-subdomain-organization",
]);
// Legal documents must stay readable before sign-in, on every site host.
// Match only these routes so adjacent paths still follow tenant auth rules.
const isLegalPath = createRouteMatcher(["/privacy", "/terms"]);
// robots.txt is answered on every host by src/app/robots.ts, which allows the
// public site and disallows workspace and console hosts, so it must not be
// rewritten into a workspace or sent to sign-in.
const isRobotsPath = createRouteMatcher(["/robots.txt"]);
// `isPublicPath` is what middleware lets through without an auth.protect.
// Legal pages and robots.txt bypass rewriting on every host. On the apex, the
// marketing landing, its sitemap and its link-preview image are also public
// (every page's og:image resolves to the public site via `metadataBase`, and
// crawlers have no session). On a subdomain, only auth pages and the signup
// org-join handoff are public — tenant `/` stays the workspace entrypoint and
// redirects signed-out users to `/sign-in`.
//
// New marketing pages go here, in src/app/sitemap.ts and in
// RESERVED_TENANT_SLUGS (docs/marketing-site-upgrade-plan.md D3, D3b).
const isApexPublicPath = createRouteMatcher([
  "/",
  "/opengraph-image(.*)",
  "/sitemap.xml",
  // Marketing subpages (src/app/(site)). Exact paths, so `/features` itself
  // and anything unlisted under it stay a 404.
  "/contact",
  "/features/askfabric",
  "/features/recommendations",
  "/features/ai-assistants",
]);
// Marketing pages that moved: a permanent (308) redirect on the public site,
// so old links and search results land on the new page.
const MOVED_SITE_PATHS: Record<string, string> = {
  // Renamed when ChatGPT joined Claude and Copilot (2026-12).
  "/features/claude-and-copilot": "/features/ai-assistants",
};
// App routes that can be reached on the apex and keep their sign-in gate.
// Every other apex path is a public-site 404 rather than a sign-in redirect.
const isApexAppPath = createRouteMatcher(["/api(.*)", "/tenants-console(.*)"]);
// Rendered by src/app/site-not-found (a real 404, marked noindex).
const SITE_NOT_FOUND_PATH = "/site-not-found";
const isSubdomainPublicPath = createRouteMatcher([
  "/sign-in(.*)",
  "/sign-up(.*)",
]);

// Root domain, with port for local dev. Dev: "lvh.me:3000", prod: "bizfabric.ai".
// Unset = treat every request as apex (legacy single-tenant dev without subdomains).
const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "";

export const clerkProxy = clerkMiddleware(
  async (auth, req) => {
    if (isLegalPath(req) || isRobotsPath(req)) return;

    const host = req.headers.get("host");
    const subdomain = getTenantSubdomain(host, ROOT_DOMAIN);

    // Platform tenant-management console (tenants.<root>) — Biz Group staff
    // only. Auth pages render directly; the org-join handoff is meaningless
    // here (there's no tenant org), so it bounces to `/`, and everything else
    // is rewritten into the `src/app/(app)/tenants-console` tree behind auth.
    // Authorization (super-admin) is enforced by the console layout + every
    // Convex function it calls; middleware only guarantees authentication.
    if (isTenantsConsoleHost(host, ROOT_DOMAIN)) {
      if (isAuthPath(req)) return;
      if (isJoinOrganizationPath(req)) {
        const url = req.nextUrl.clone();
        url.pathname = "/";
        return NextResponse.redirect(url);
      }
      const url = req.nextUrl.clone();
      if (
        url.pathname === "/tenants-console" ||
        url.pathname.startsWith("/tenants-console/")
      ) {
        // Defensive — path already rewritten; don't double-prefix.
        await auth.protect();
        return;
      }
      url.pathname = `/tenants-console${url.pathname === "/" ? "" : url.pathname}`;
      await auth.protect();
      return NextResponse.rewrite(url);
    }

    // Apex request — public marketing routes. Anyone hitting /sign-in or
    // /sign-up on the apex gets redirected to the marketing page (sign-in is
    // a per-tenant flow, not a global one).
    if (!subdomain) {
      // An MCP client's OAuth sign-in lands here (Clerk's sign-in URL is the
      // apex); send it to the workspace's own sign-in (src/lib/mcp-proxy.ts).
      const oauth = await oauthSignInRedirect(req, ROOT_DOMAIN);
      if (oauth) return oauth;
      if (isAuthPath(req) || isJoinOrganizationPath(req)) {
        const url = req.nextUrl.clone();
        url.pathname = "/";
        return NextResponse.redirect(url);
      }
      const moved = MOVED_SITE_PATHS[req.nextUrl.pathname];
      if (moved) {
        const url = req.nextUrl.clone();
        url.pathname = moved;
        return NextResponse.redirect(url, 308);
      }
      if (isApexPublicPath(req)) return;
      // Keep the sign-in gate for app routes, for legacy single-host dev (no
      // root domain: every route, the `[org]` workspace included, lives on
      // one host), and for hosts that aren't the public site itself (Vercel
      // previews, reserved subdomains), where `/<org>/…` paths still work.
      if (
        !ROOT_DOMAIN ||
        isApexAppPath(req) ||
        !isPublicSiteHost(host, ROOT_DOMAIN)
      ) {
        await auth.protect();
        return;
      }
      // Anything else on the public site doesn't exist. Without this, the
      // `[org]` route would catch it and send the visitor to sign-in, which
      // lands back on `/` — every unknown URL looked like the homepage.
      const url = req.nextUrl.clone();
      url.pathname = SITE_NOT_FOUND_PATH;
      url.search = "";
      return NextResponse.rewrite(url);
    }

    // Subdomain request → rewrite internally to /<subdomain>/<path> so the
    // Next.js `src/app/(app)/[org]/...` tree resolves. Auth pages and the signup
    // org-join handoff are NOT rewritten — they live at top-level routes and
    // render directly on each subdomain.
    if (isAuthPath(req) || isJoinOrganizationPath(req)) return;

    const url = req.nextUrl.clone();
    if (
      url.pathname === `/${subdomain}` ||
      url.pathname.startsWith(`/${subdomain}/`)
    ) {
      // Defensive — path already rewritten; don't double-prefix.
      if (!isSubdomainPublicPath(req)) await auth.protect();
      return;
    }
    url.pathname = `/${subdomain}${url.pathname}`;

    if (!isSubdomainPublicPath(req)) await auth.protect();
    return NextResponse.rewrite(url);
  },
  // No organizationSyncOptions: Clerk matches organization patterns against
  // the incoming (pre-rewrite) request path, but this app carries the org in
  // the subdomain — so `/:slug` patterns would misread ordinary path segments
  // (`/sign-in`, `/processes`, ...) as org slugs and could never activate the
  // right org. Activation is handled client-side by the `setActive` fallback
  // in `[org]/layout` instead.
);

/**
 * The MCP host (mcp.<root>) is proxied to Convex before Clerk sees it: it is
 * not a tenant subdomain, and MCP clients authenticate with OAuth bearer
 * tokens, not Clerk sessions (src/lib/mcp-proxy.ts).
 */
export default function proxy(req: NextRequest, event: NextFetchEvent) {
  return mcpProxy(req) ?? clerkProxy(req, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|mp4|webm|vtt)).*)",
    "/(api|trpc)(.*)",
  ],
};
