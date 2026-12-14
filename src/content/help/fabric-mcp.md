---
id: fabric-mcp
title: Connect AI assistants to Fabric (MCP)
summary: Ask Claude, ChatGPT or Microsoft Copilot about your organisation using what you can see in Fabric; how admins switch it on, how members connect, and what the assistant can read.
audience: [viewer, contributor, admin]
tags: [mcp, claude, chatgpt, copilot, ai assistants, connector, plugin, add-on]
related: [askfabric, roles-and-permissions, admin-members-and-workspace]
verifiedAgainst:
  - src/app/(app)/[org]/admin/mcp/page.tsx
  - src/app/(app)/[org]/connect/page.tsx
  - src/features/mcp/connection-guide.tsx
  - src/features/mcp/setup-steps.tsx
  - src/features/shell/help-menu.tsx
  - convex/mcpSettings.ts
  - convex/mcp/policy.ts
  - convex/mcp/tools.ts
  - convex/mcp/limits.ts
  - convex/mcpUsage.ts
  - convex/mcpClients.ts
  - src/features/mcp/copilot-studio-card.tsx
---

Fabric can connect to AI assistants such as Claude and ChatGPT through the Model Context Protocol (MCP). The assistant can then answer questions about how your organisation works, with links back to the Fabric pages its answer comes from.

## Before you start

MCP is an add-on to your Fabric plan. Once Fabric has added it, a workspace admin switches it on under **Admin**, then **MCP**, after reading and accepting the terms. Those terms explain that data an assistant reads leaves Fabric and is handled by the assistant's provider.

## Connecting an assistant

Open the **?** menu and choose **Connect AI assistants** for step-by-step guides. Each workspace has its own connection URL; in several workspaces, add one connection for each.

In Claude, go to **Customize**, then **Connectors**, then **Add custom connector**. Name it Fabric, paste the URL, and sign in with your Fabric account. In a chat, select **+**, then **Connectors**, and switch Fabric on. On Claude Team and Enterprise, an owner may need to add it first.

ChatGPT needs Business, Enterprise or Edu, on the web. A ChatGPT admin adds Fabric once under **Plugins**, then **Add**, then **Add custom MCP server**, leaving Authentication on OAuth, and publishes it with **Settings**, then **Publish to workspace**. Members type **@** in a chat, choose Fabric, and sign in the first time. After changing what assistants can read, use the plugin's **Settings**, then **Refresh tools**.

Microsoft Copilot Studio is set up once per agent by an agent maker and a Fabric admin, from the **MCP** page. Sign-in fails until Copilot Studio's callback URL is pasted back into Fabric. Microsoft 365 Copilot in Teams and Office is coming later.

## What the assistant can read

- Only what you can see in Fabric. Your role and membership are checked on every request.
- Overviews, process flows, signals, systems, coverage and Fabric help.
- Individual contributions and transcripts, only if an admin ticks **Also individual contributions**.

The assistant can't change anything in Fabric. Heavy use is slowed down: 60 requests a minute per person, and 600 per workspace.

## If it doesn't connect

If the assistant says you signed in but it was refused, MCP is switched off for that workspace, or you aren't a member of it. Ask a workspace admin.

## For admins

The **MCP** page shows who switched it on and when, and which version of the terms was accepted. The contributions setting opens from **What assistants can read**, at the top right of **Connect an assistant**. Its **Usage** card shows calls, active members and assistants over the last 30 days. Fabric records which tool was used and when, never what was asked. Switching MCP off cuts access straight away.
