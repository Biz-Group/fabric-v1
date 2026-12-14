import { FeaturePage } from "@/features/marketing/feature-page";
import { assistantsContent } from "@/features/marketing/feature-pages-content";
import { sitePageMetadata } from "@/lib/site-page-metadata";

export const metadata = sitePageMetadata({
  path: "/features/ai-assistants",
  title: "Fabric in Claude, ChatGPT and Copilot",
  description:
    "An add-on that lets Claude, ChatGPT and Microsoft Copilot Studio answer how your organisation works from Fabric: read-only, and limited to what each person can see.",
});

export default function AssistantsFeature() {
  return <FeaturePage content={assistantsContent} />;
}
