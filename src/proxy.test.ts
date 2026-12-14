import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { featurePageLinks } from "@/features/marketing/site-links";

// Exercise the real route matcher and proxy callback without contacting Clerk.
vi.mock("@clerk/nextjs/server", async (importOriginal) => {
  const original = await importOriginal<typeof import("@clerk/nextjs/server")>();
  return { ...original, clerkMiddleware: (handler: unknown) => handler };
});

type ProxyHandler = (
  auth: { protect: ReturnType<typeof vi.fn> },
  request: NextRequest,
) => Promise<Response | undefined>;

let handler: ProxyHandler;
const protect = vi.fn();

// Importing the proxy pulls in Next.js and Clerk; under a full parallel run
// that can exceed vitest's 10 s hook default.
beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "bizfabric.ai");
  handler = (await import("./proxy")).clerkProxy as unknown as ProxyHandler;
}, 30_000);

afterAll(() => vi.unstubAllEnvs());
beforeEach(() => protect.mockReset());

function request(host: string, path: string) {
  return new NextRequest(`https://${host}${path}`, { headers: { host } });
}

describe("public legal routes", () => {
  it.each([
    ["bizfabric.ai", "/privacy"],
    ["bizfabric.ai", "/terms"],
    ["www.bizfabric.ai", "/privacy"],
    ["acme.bizfabric.ai", "/privacy"],
    ["acme.bizfabric.ai", "/terms?source=signup"],
    ["tenants.bizfabric.ai", "/terms"],
  ])("serves %s%s without authentication or rewriting", async (host, path) => {
    expect(await handler({ protect }, request(host, path))).toBeUndefined();
    expect(protect).not.toHaveBeenCalled();
  });

  it.each(["/privacy-settings", "/terms-admin", "/privacy/private"])(
    "treats adjacent apex route %s as a missing page, not a legal page",
    async (path) => {
      const response = await handler({ protect }, request("bizfabric.ai", path));
      expect(response?.headers.get("x-middleware-rewrite")).toBe(
        "https://bizfabric.ai/site-not-found",
      );
      expect(protect).not.toHaveBeenCalled();
    },
  );

  it("still protects and rewrites a tenant workspace", async () => {
    const response = await handler({ protect }, request("acme.bizfabric.ai", "/"));
    expect(protect).toHaveBeenCalledOnce();
    expect(response?.headers.get("x-middleware-rewrite")).toBe("https://acme.bizfabric.ai/acme");
  });

  it("still protects and rewrites the tenant console", async () => {
    const response = await handler({ protect }, request("tenants.bizfabric.ai", "/"));
    expect(protect).toHaveBeenCalledOnce();
    expect(response?.headers.get("x-middleware-rewrite")).toBe("https://tenants.bizfabric.ai/tenants-console");
  });
});

describe("public site routing", () => {
  it.each([
    "bizfabric.ai",
    "www.bizfabric.ai",
    "acme.bizfabric.ai",
    "tenants.bizfabric.ai",
  ])("answers /robots.txt on %s without auth or rewriting", async (host) => {
    expect(await handler({ protect }, request(host, "/robots.txt"))).toBeUndefined();
    expect(protect).not.toHaveBeenCalled();
  });

  it.each(["bizfabric.ai", "www.bizfabric.ai"])(
    "serves the sitemap on %s",
    async (host) => {
      expect(await handler({ protect }, request(host, "/sitemap.xml"))).toBeUndefined();
      expect(protect).not.toHaveBeenCalled();
    },
  );

  it("keeps a workspace's /sitemap.xml inside the workspace, behind sign-in", async () => {
    const response = await handler({ protect }, request("acme.bizfabric.ai", "/sitemap.xml"));
    expect(protect).toHaveBeenCalledOnce();
    expect(response?.headers.get("x-middleware-rewrite")).toBe(
      "https://acme.bizfabric.ai/acme/sitemap.xml",
    );
  });

  // Every page the site links to, so a new page can't ship without its
  // allowlist entry.
  const marketingPages = [
    "/contact",
    ...featurePageLinks.map((link) => link.href),
  ];

  it.each(
    marketingPages.flatMap((path) => [
      ["bizfabric.ai", path],
      ["www.bizfabric.ai", path],
    ]),
  )("serves marketing page %s%s without auth or rewriting", async (host, path) => {
    expect(await handler({ protect }, request(host, path))).toBeUndefined();
    expect(protect).not.toHaveBeenCalled();
  });

  it.each(marketingPages)(
    "keeps a workspace's %s inside the workspace, behind sign-in",
    async (path) => {
      const response = await handler({ protect }, request("acme.bizfabric.ai", path));
      expect(protect).toHaveBeenCalledOnce();
      expect(response?.headers.get("x-middleware-rewrite")).toBe(
        `https://acme.bizfabric.ai/acme${path}`,
      );
    },
  );

  it.each(["bizfabric.ai", "www.bizfabric.ai"])(
    "permanently redirects the old assistants page on %s",
    async (host) => {
      const response = await handler({ protect }, request(host, "/features/claude-and-copilot?ref=ad"));
      expect(response?.status).toBe(308);
      expect(response?.headers.get("location")).toBe(`https://${host}/features/ai-assistants?ref=ad`);
      expect(protect).not.toHaveBeenCalled();
    },
  );

  it.each([
    "/pricing?ref=ad",
    "/features",
    "/features/unknown",
    "/contact/sales",
    "/security",
    "/whats-new",
    "/biz-group",
    "/biz-group/admin",
    "/release-notes",
    "/.well-known/oauth-authorization-server",
  ])("serves a 404 for unknown public-site path %s", async (path) => {
    const response = await handler({ protect }, request("www.bizfabric.ai", path));
    expect(response?.headers.get("x-middleware-rewrite")).toBe(
      "https://www.bizfabric.ai/site-not-found",
    );
    expect(response?.headers.get("location")).toBeNull();
    expect(protect).not.toHaveBeenCalled();
  });

  it.each(["/api/anything", "/tenants-console", "/tenants-console/usage"])(
    "keeps app route %s behind sign-in on the apex",
    async (path) => {
      const response = await handler({ protect }, request("www.bizfabric.ai", path));
      expect(protect).toHaveBeenCalledOnce();
      expect(response?.headers.get("x-middleware-rewrite") ?? null).toBeNull();
    },
  );

  it.each(["fabric-git-branch.vercel.app", "mail.bizfabric.ai", "localhost:3000"])(
    "keeps the sign-in gate, not the public 404, on non-public-site host %s",
    async (host) => {
      const response = await handler({ protect }, request(host, "/acme/admin"));
      expect(protect).toHaveBeenCalledOnce();
      expect(response?.headers.get("x-middleware-rewrite") ?? null).toBeNull();
    },
  );

  it("keeps everything behind sign-in on a single-host deployment with no root domain", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "");
    try {
      const legacy = (await import("./proxy")).clerkProxy as unknown as ProxyHandler;
      const response = await legacy({ protect }, request("localhost:3000", "/acme/admin"));
      expect(protect).toHaveBeenCalledOnce();
      expect(response?.headers.get("x-middleware-rewrite") ?? null).toBeNull();
    } finally {
      vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "bizfabric.ai");
    }
  }, 30_000);
});

describe("MCP host (M11 Option B)", () => {
  type Proxy = (req: NextRequest, event: unknown) => Promise<Response | undefined> | Response | undefined;
  const proxyFor = async () => (await import("./proxy")).default as unknown as Proxy;

  beforeEach(() => {
    vi.stubEnv("MCP_HOST", "mcp.bizfabric.ai");
    vi.stubEnv("MCP_UPSTREAM_URL", "https://prod-example.eu-west-1.convex.site/");
  });

  it.each([
    ["/mcp/acme", "https://prod-example.eu-west-1.convex.site/mcp/acme"],
    ["/.well-known/oauth-protected-resource/mcp/acme", "https://prod-example.eu-west-1.convex.site/.well-known/oauth-protected-resource/mcp/acme"],
    ["/.well-known/oauth-authorization-server", "https://prod-example.eu-west-1.convex.site/.well-known/oauth-authorization-server"],
  ])("proxies %s to Convex without Clerk", async (path, target) => {
    const proxy = await proxyFor();
    const response = await proxy(request("mcp.bizfabric.ai", path), {});
    expect(response?.headers.get("x-middleware-rewrite")).toBe(target);
    expect(protect).not.toHaveBeenCalled();
  });

  it("answers 404 for anything else on the MCP host", async () => {
    const proxy = await proxyFor();
    expect((await proxy(request("mcp.bizfabric.ai", "/"), {}))?.status).toBe(404);
    expect((await proxy(request("mcp.bizfabric.ai", "/admin"), {}))?.status).toBe(404);
  });

  it("leaves every other host, and an unconfigured deployment, to the app", async () => {
    const { mcpProxy } = await import("@/lib/mcp-proxy");
    expect(mcpProxy(request("acme.bizfabric.ai", "/mcp/acme"))).toBeNull();
    vi.stubEnv("MCP_HOST", "");
    expect(mcpProxy(request("mcp.bizfabric.ai", "/mcp/acme"))).toBeNull();
  });
});

describe("MCP OAuth sign-in on the apex", () => {
  const CLAUDE = "https://claude.ai/oauth/mcp-oauth-client-metadata";
  const consentFor = (clientId: string, extra = "&resource=https%3A%2F%2Fmcp.bizfabric.ai%2Fmcp%2Fbiz-group") =>
    `https://accounts.bizfabric.ai/oauth-consent?client_id=${encodeURIComponent(clientId)}${extra}&state=s`;
  let lookups: string[];

  beforeEach(() => {
    vi.stubEnv("MCP_HOST", "mcp.bizfabric.ai");
    vi.stubEnv("MCP_UPSTREAM_URL", "https://prod-example.eu-west-1.convex.site");
    lookups = [];
    // Stands in for Convex's signInWorkspace: Claude (allowlisted) with an MCP
    // resource, or the workspace's own Copilot Studio client; nothing else.
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        lookups.push(url);
        const params = new URL(url).searchParams;
        const client = params.get("client_id");
        const resource = params.get("resource") ?? "";
        if (client === CLAUDE && resource === "https://mcp.bizfabric.ai/mcp/biz-group") return Response.json({ slug: "biz-group" });
        if (client === "bCLTLloAwViNWWwT") return Response.json({ slug: "biz-group" });
        return Response.json({ error: "not_found" }, { status: 404 });
      }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  async function signIn(consent: string) {
    const response = await handler({ protect }, request("www.bizfabric.ai", `/?redirect_url=${encodeURIComponent(consent)}`));
    return response?.headers.get("location") ?? "";
  }

  it("sends an accepted client's consent sign-in to the workspace's own sign-in page", async () => {
    const consent = consentFor(CLAUDE);
    const location = new URL(await signIn(consent));
    expect(location.origin + location.pathname).toBe("https://biz-group.bizfabric.ai/sign-in");
    expect(location.searchParams.get("redirect_url")).toBe(consent);
    expect(protect).not.toHaveBeenCalled();
  });

  it("finds a Copilot Studio client's workspace even though its consent has no resource", async () => {
    const consent = consentFor("bCLTLloAwViNWWwT", "&redirect_uri=https%3A%2F%2Fglobal.consent.azure-apim.net%2Fredirect%2Fx");
    expect(await signIn(consent)).toContain("https://biz-group.bizfabric.ai/sign-in");
    expect(lookups).toEqual(["https://prod-example.eu-west-1.convex.site/mcp-oauth/client-workspace?client_id=bCLTLloAwViNWWwT&resource="]);
  });

  it.each([
    ["an unknown client, even naming our MCP resource", consentFor("https://evil.example/client.json")],
    ["an unknown client with no resource", consentFor("someoneElse123", "")],
    ["another host than the account portal", consentFor(CLAUDE).replace("accounts.bizfabric.ai", "evil.example")],
  ])("leaves %s to the marketing site", async (_label, consent) => {
    expect(await signIn(consent)).not.toContain("/sign-in");
  });

  it("leaves a plain visit alone", async () => {
    const response = await handler({ protect }, request("www.bizfabric.ai", "/"));
    expect(response?.headers.get("location") ?? "").not.toContain("/sign-in");
    expect(lookups).toEqual([]);
  });
});
