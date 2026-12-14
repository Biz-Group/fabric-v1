"use client";

import { Bot, ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MenuPath, OpenAppLink, Step, StepHint, Steps, ValueRow, Values } from "@/features/mcp/setup-steps";

/** Claude's own connector settings (support.claude.com, "Getting started with custom connectors"). */
export const CLAUDE_CONNECTORS_URL = "https://claude.ai/customize/connectors";
const EXAMPLE_QUESTION = "Using Fabric, where do our processes break down most often?";

/**
 * Connecting Claude, for any member. One URL per workspace (M13). Shared by
 * the member page and Admin → MCP, so the steps read the same in both places.
 */
export function ClaudeSteps({ workspaceUrl, intro }: { workspaceUrl: string | null; intro?: ReactNode }) {
  return (
    <div className="space-y-5">
      <GuideHeader intro={intro ?? "Each member connects for themselves. It takes a minute."}>
        <OpenAppLink href={CLAUDE_CONNECTORS_URL}>Open Claude</OpenAppLink>
      </GuideHeader>
      <Steps>
        <Step n={1} title="Copy your workspace's connection URL">
          {workspaceUrl ? (
            <Values>
              <ValueRow label="Connection URL" value={workspaceUrl} />
            </Values>
          ) : (
            <StepHint>This workspace has no connection URL yet. Contact Fabric support.</StepHint>
          )}
          <StepHint>It connects to this workspace only. In several workspaces? Add one connector for each.</StepHint>
        </Step>
        <Step n={2} title="Add it to Claude as a custom connector">
          <MenuPath label="In Claude:" items={["Customize", "Connectors", "+ Add", "Add custom connector"]} />
          <StepHint>
            Name it <span className="font-medium text-foreground">Fabric</span>, paste the URL, then follow the prompts and
            select Add. On Claude Team or Enterprise, an owner may need to add it under Organization settings first; you then
            select Connect next to it.
          </StepHint>
        </Step>
        <Step n={3} title="Sign in with your Fabric account">
          <StepHint>Claude opens Fabric&rsquo;s sign-in page. Use the account you use for this workspace.</StepHint>
        </Step>
        <Step n={4} title="Ask about your organisation">
          <MenuPath label="In a chat:" items={["+", "Connectors", "Fabric on"]} />
          <StepHint>Then try:</StepHint>
          <Values>
            <ValueRow label="Example question" value={EXAMPLE_QUESTION} />
          </Values>
        </Step>
      </Steps>
    </div>
  );
}

/** ChatGPT's plugin settings (help.openai.com, "Connecting custom MCP servers in ChatGPT"). */
export const CHATGPT_PLUGINS_URL = "https://chatgpt.com/plugins";
const CHATGPT_PLANS = "ChatGPT Business, Enterprise or Edu, on the web";

/**
 * Connecting ChatGPT, for the person who sets it up (Admin → MCP). Unlike
 * Claude, a ChatGPT workspace admin creates Fabric as a plugin once and
 * publishes it; members then sign in with their own Fabric account. ChatGPT
 * keeps a snapshot of the tool list, hence the refresh hint. Admitted by its
 * CIMD client id (docs/chatgpt-mcp-connector-report.md).
 */
export function ChatGPTSteps({ workspaceUrl, intro }: { workspaceUrl: string | null; intro?: ReactNode }) {
  return (
    <div className="space-y-5">
      <GuideHeader intro={intro ?? `Set up once by a ChatGPT workspace admin. Needs ${CHATGPT_PLANS}.`}>
        <OpenAppLink href={CHATGPT_PLUGINS_URL}>Open ChatGPT</OpenAppLink>
      </GuideHeader>
      <Steps>
        <Step n={1} title="Copy your workspace's connection URL">
          {workspaceUrl ? (
            <Values>
              <ValueRow label="Connection URL" value={workspaceUrl} />
            </Values>
          ) : (
            <StepHint>This workspace has no connection URL yet. Contact Fabric support.</StepHint>
          )}
          <StepHint>It connects to this workspace only. Each Fabric workspace needs its own plugin in ChatGPT.</StepHint>
        </Step>
        <Step n={2} title="Add it to ChatGPT as a custom MCP server">
          <MenuPath label="In ChatGPT:" items={["Plugins", "Add", "Add custom MCP server"]} />
          <StepHint>
            Set Name to <span className="font-medium text-foreground">Fabric</span> and paste the URL into Server URL.
            Leave Authentication on OAuth and leave the Advanced OAuth settings as they are: ChatGPT fills them in from
            Fabric. Tick I understand and want to continue, then select Create as a plugin. On Enterprise and Edu, a ChatGPT
            admin may first need to give your role the Create plugins with MCPs permission.
          </StepHint>
        </Step>
        <Step n={3} title="Sign in with your Fabric account">
          <StepHint>
            ChatGPT opens Fabric&rsquo;s sign-in in a pop-up window, so allow pop-ups for chatgpt.com if your browser blocks
            it. If no sign-in appears, select Connect on Fabric&rsquo;s plugin page. Use the account you use for this
            workspace.
          </StepHint>
        </Step>
        <Step n={4} title="Publish it to your ChatGPT workspace">
          <MenuPath label="On Fabric's plugin page:" items={["Settings", "Publish to workspace"]} />
          <StepHint>
            New plugins start private to you. A ChatGPT admin or owner publishes Fabric so members can use it. Each member
            signs in with their own Fabric account the first time.
          </StepHint>
        </Step>
        <Step n={5} title="Ask about your organisation">
          <MenuPath label="In a chat:" items={["@", "Fabric"]} />
          <StepHint>Or select Try in chat on Fabric&rsquo;s plugin page. Then try:</StepHint>
          <Values>
            <ValueRow label="Example question" value={EXAMPLE_QUESTION} />
          </Values>
          <StepHint>
            ChatGPT keeps its own copy of Fabric&rsquo;s tool list. After you change what assistants can read, or when Fabric
            adds new tools, open Fabric&rsquo;s plugin page and select Settings, then Refresh tools.
          </StepHint>
        </Step>
      </Steps>
    </div>
  );
}

/** One line of context for a guide, with an "Open …" link on the right. */
export function GuideHeader({ intro, children }: { intro: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">{intro}</p>
      {children}
    </div>
  );
}

/** What the assistant can see, said once under each guide. */
export function AccessNote() {
  return (
    <p className="flex items-start gap-2 text-xs text-muted-foreground">
      <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden />
      The assistant sees only what you can see in Fabric, and can&rsquo;t change anything. Signed in but refused? AI assistant
      access is off for this workspace: ask your Fabric admin.
    </p>
  );
}

/** Help → Connect AI assistants (B6): the member's guide, one tab per assistant. */
export function ConnectionGuide({
  workspaceUrl,
  isAdmin,
  adminMcpHref,
}: {
  workspaceUrl: string | null;
  isAdmin: boolean;
  adminMcpHref: string;
}) {
  return (
    <div className="space-y-5">
      <Tabs defaultValue="claude" className="gap-5">
        <TabsList>
          <TabsTrigger value="claude">Claude</TabsTrigger>
          <TabsTrigger value="chatgpt">ChatGPT</TabsTrigger>
          <TabsTrigger value="copilot">Microsoft Copilot Studio</TabsTrigger>
        </TabsList>
        <TabsContent value="claude">
          <ClaudeSteps workspaceUrl={workspaceUrl} />
        </TabsContent>
        <TabsContent value="chatgpt">
          <div className="flex items-start gap-3 rounded-md border p-4">
            <Bot className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
            <div className="space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">Set up once by a ChatGPT workspace admin</p>
                <p className="text-sm text-muted-foreground">
                  A ChatGPT admin adds Fabric as a plugin and publishes it to your ChatGPT workspace. It needs{" "}
                  {CHATGPT_PLANS}. Then, in a chat, type @ and choose Fabric. The first time, ChatGPT asks you to sign in
                  with your Fabric account.
                </p>
              </div>
              {workspaceUrl && (
                <Values>
                  <ValueRow label="Connection URL for your ChatGPT admin" value={workspaceUrl} />
                </Values>
              )}
              {isAdmin && (
                <Link href={adminMcpHref} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  See the setup steps in Admin → MCP
                </Link>
              )}
            </div>
          </div>
        </TabsContent>
        <TabsContent value="copilot">
          <div className="flex items-start gap-3 rounded-md border p-4">
            <Bot className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
            <div className="space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-medium">Set up once per agent, by an agent maker</p>
                <p className="text-sm text-muted-foreground">
                  A Copilot Studio agent maker adds Fabric as a tool, using credentials from a Fabric admin. The first time
                  the agent uses Fabric, it asks you to sign in with your Fabric account.
                </p>
              </div>
              {isAdmin && (
                <Link href={adminMcpHref} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  Set it up in Admin → MCP
                </Link>
              )}
              <p className="text-xs text-muted-foreground">Microsoft 365 Copilot in Teams and Office is coming later.</p>
            </div>
          </div>
        </TabsContent>
      </Tabs>
      <AccessNote />
    </div>
  );
}
