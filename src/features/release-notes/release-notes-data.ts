import type { ReleaseNoteImageName } from "@/features/release-notes/release-notes-images";

/** Product areas an update touches, used as tags and filters on the page. */
export const releaseNoteAreas = [
  { id: "capture", label: "Capture" },
  { id: "process-flows", label: "Process flows" },
  { id: "overviews", label: "Overviews and insights" },
  { id: "recommendations", label: "Recommendations" },
  { id: "askfabric", label: "AskFabric" },
  { id: "connected-assistants", label: "Connected assistants" },
  { id: "admin", label: "Admin" },
  { id: "workspace", label: "Workspace" },
  { id: "platform", label: "Platform" },
  { id: "security", label: "Security" },
] as const;

export type ReleaseNoteArea = (typeof releaseNoteAreas)[number]["id"];

export type ReleaseNoteItem = {
  title: string;
  areas: ReleaseNoteArea[];
  /** A feature crop from release-notes-images.ts, for some new features. */
  image?: ReleaseNoteImageName;
  description: string;
};

export type MonthlyReleaseNote = {
  id: string;
  month: string;
  shortMonth: string;
  monthNumber: string;
  year: string;
  headline: string;
  summary: string;
  newFeatures: ReleaseNoteItem[];
  enhancements: ReleaseNoteItem[];
};

export const monthlyReleaseNotes: MonthlyReleaseNote[] = [
  {
    id: "december-2026",
    month: "December",
    shortMonth: "Dec",
    monthNumber: "12",
    year: "2026",
    headline: "Recommendations built on what people said",
    summary:
      "Recommendations now come straight from your interviews, quote the contributors behind them, and set out what changes for people, in systems and with AI.",
    newFeatures: [
      {
        title: "What contributors said",
        areas: ["recommendations"],
        image: "rec-quotes",
        description:
          "Every recommendation quotes the contributors behind it, and each quote opens the contribution it came from. Fabric checks every quote word for word, and leaves out a recommendation it cannot back with one.",
      },
      {
        title: "People, systems and AI",
        areas: ["recommendations"],
        image: "rec-parts",
        description:
          "Each recommendation sets out what changes for people, in systems and with AI, and its tags show which of the three it touches. The change plan you copy lists the same parts.",
      },
      {
        title: "Fabric in ChatGPT",
        areas: ["connected-assistants"],
        description:
          "ChatGPT Business, Enterprise and Edu can now answer from Fabric, alongside Claude and Copilot, with Fabric's cards and charts in the chat. A ChatGPT admin adds it once, and each person signs in with their own Fabric account. Setup steps are under Admin, then MCP.",
      },
    ],
    enhancements: [
      {
        title: "Grounded in the interviews",
        areas: ["recommendations"],
        description:
          "Recommendations are now written from the interviews themselves rather than from the process flow, so they stay closer to what people described and the constraints they mentioned.",
      },
      {
        title: "Automations that really are automations",
        areas: ["recommendations", "overviews"],
        description:
          "A recommendation counts as an automation only when it changes a system or adds AI, so storing files in one place no longer shows up as an integration in Insights.",
      },
      {
        title: "Quotes stay in Fabric",
        areas: ["recommendations"],
        description:
          "Quotes appear only on the Recommendations tab. AskFabric, connected assistants, the PDF report and the change plan leave them out, and a quote disappears if its contribution is deleted or moved.",
      },
    ],
  },
  {
    id: "november-2026",
    month: "November",
    shortMonth: "Nov",
    monthNumber: "11",
    year: "2026",
    headline: "Ask about how you work, wherever you are",
    summary:
      "AskFabric, in beta, answers questions about your organisation with every claim linked to its source, and Claude or Microsoft Copilot can now answer from Fabric too.",
    newFeatures: [
      {
        title: "AskFabric (beta)",
        areas: ["askfabric"],
        image: "askfabric",
        description:
          "Ask about how your organisation works in plain words, from the AskFabric page in the sidebar. Answers say how much of the organisation they cover.",
      },
      {
        title: "Sources you can check",
        areas: ["askfabric"],
        image: "ask-source",
        description:
          "Hover over or tap a numbered source to read the quoted evidence, or follow it to the finding, flow step or transcript line it came from.",
      },
      {
        title: "AskFabric for admins",
        areas: ["askfabric", "admin"],
        description:
          "Admin, then AskFabric, shows questions, active users and answer ratings for the workspace, never the questions or answers themselves.",
      },
      {
        title: "Fabric in Claude and Copilot",
        areas: ["connected-assistants"],
        description:
          "Ask Claude or Microsoft Copilot about how your organisation works, using only what you can see in Fabric. Admins switch on this add-on under Admin, then MCP, with step-by-step setup and a 30-day usage view.",
      },
      {
        title: "Cards, charts and flow steps in answers",
        areas: ["askfabric"],
        image: "ask-chart",
        description:
          "Answers can end with cards for the processes they cover, a flow step with the steps around it, or a chart you can switch to a table. When a name matches several things, pick the one you meant.",
      },
      {
        title: "Ask about this",
        areas: ["askfabric"],
        image: "ask-about",
        description:
          "Start an AskFabric thread from any process, department or function page, with suggested questions, or choose Ask Fabric in Ctrl+K search.",
      },
      {
        title: "Listen, copy and follow up",
        areas: ["askfabric"],
        description:
          "Play an answer aloud, copy it with its sources, or ask one of up to three suggested follow-up questions in one click.",
      },
      {
        title: "Move a contribution",
        areas: ["admin", "capture"],
        description:
          "Admins can move a contribution recorded under the wrong process, see what will change first, and keep a record of the move on its transcript.",
      },
    ],
    enhancements: [
      {
        title: "Private threads",
        areas: ["askfabric"],
        description:
          "Your AskFabric threads are visible only to you. Rename, pin, archive or delete them from the thread list.",
      },
      {
        title: "Daily limits during the beta",
        areas: ["askfabric"],
        description:
          "Each person can ask 10 questions a day and each workspace 100, resetting at midnight Gulf time.",
      },
      {
        title: "A refreshed AskFabric",
        areas: ["askfabric"],
        description:
          "Answers say what they drew on, sources are grouped by type, threads are grouped by day, and your daily allowance sits in the header. Long answers now say what is happening while you wait.",
      },
      {
        title: "More AskFabric can answer",
        areas: ["askfabric"],
        description:
          "Ask about a single flow step in full or about Fabric's recommendations. Admins can also ask who has contributed and which processes have no contributions yet.",
      },
      {
        title: "Reasons for deletions",
        areas: ["admin"],
        description:
          "Deleting a contribution now needs a reason, and admins can review a log of deleted contributions.",
      },
      {
        title: "Evidence labels that count people",
        areas: ["overviews", "process-flows"],
        description:
          "\"Corroborated\", agreements, step confidence and recommendation value now count the people behind them, not the number of contributions. One person interviewed twice is one account, and that is worth confirming with someone else.",
      },
      {
        title: "Greeted by name",
        areas: ["capture"],
        description:
          "The AI interviewer now greets you by your first name.",
      },
      {
        title: "Process pages on smaller screens",
        areas: ["workspace"],
        description:
          "Process tabs fit phones and landscape screens, and the process flow gets more room in narrow panels.",
      },
      {
        title: "Flows that include every interview",
        areas: ["process-flows"],
        description:
          "If a flow leaves out an interview that described steps, Fabric rebuilds it once. \"New evidence available\" no longer appears after an automatic refresh.",
      },
      {
        title: "Tidier recommendations",
        areas: ["recommendations"],
        description:
          "A recommendation that builds on another is now valued below the change it depends on, and system names that were run together are split into separate systems.",
      },
      {
        title: "Small but noticeable fixes",
        areas: ["overviews", "capture"],
        description:
          "Overviews and flows no longer assume a contributor's gender, and replies you type during an AI interview now appear in the live transcript.",
      },
    ],
  },
  {
    id: "october-2026",
    month: "October",
    shortMonth: "Oct",
    monthNumber: "10",
    year: "2026",
    headline: "Everyone in the right place",
    summary:
      "Recommendations replace Automations, members get a Home and their department in each workspace, and newcomers are guided through their first visit.",
    newFeatures: [
      {
        title: "Recommendations",
        areas: ["recommendations"],
        image: "recs",
        description:
          "The Recommendations tab replaces Automations, suggesting changes to each process, technical or not, with change plans, build briefs and a place to record decisions.",
      },
      {
        title: "Workspace Home",
        areas: ["workspace"],
        image: "home",
        description:
          "Start from a Home page with your own interviews and recently opened processes. On a phone, Home and Browse make it easier to find your way.",
      },
      {
        title: "Guided first steps",
        areas: ["workspace"],
        image: "first-steps",
        description:
          "New members are welcomed with the tour and a short walkthrough, and new admins get a Getting started checklist. Anyone can choose Show me around from the help menu.",
      },
      {
        title: "Your department in each workspace",
        areas: ["workspace"],
        description:
          "Members choose their function and department separately in each workspace they belong to.",
      },
      {
        title: "Departments in the members list",
        areas: ["admin"],
        description:
          "Admins can see each member's department and function in the members table.",
      },
      {
        title: "Two-minute product tour",
        areas: ["workspace"],
        description:
          "Watch a captioned walkthrough of Fabric from the workspace header.",
      },
    ],
    enhancements: [
      {
        title: "Placements that keep up",
        areas: ["admin"],
        description:
          "Renaming or moving a function or department updates everyone placed in it, without changing anyone's profile.",
      },
      {
        title: "Process volume in flows",
        areas: ["process-flows", "capture"],
        description:
          "When people mention how many requests or cases a process handles, voice notes and audio uploads now capture it for process flows.",
      },
      {
        title: "Clearer findings",
        areas: ["overviews"],
        description:
          "Insights open with key findings, overviews lead with key facts and an On this page list, and confidence is capped when it rests on a single contributor.",
      },
      {
        title: "Faster admin work",
        areas: ["admin"],
        description:
          "Search every contribution in the workspace, change roles or remove several members at once, invite several people in one go, and restore your previous theme.",
      },
      {
        title: "Smoother capture",
        areas: ["capture"],
        description:
          "Uploads show their progress, meeting videos are accepted, microphone problems come with clearer guidance, and a searchable picker links speakers to members.",
      },
    ],
  },
  {
    id: "september-2026",
    month: "September",
    shortMonth: "Sep",
    monthNumber: "09",
    year: "2026",
    headline: "Faster from capture to context",
    summary:
      "Capture choices are visible at a glance, process maps now open at the first step, and audio, uploads, and AI processing gained tighter protections.",
    newFeatures: [
      {
        title: "Direct capture actions",
        areas: ["capture"],
        image: "capture-actions",
        description:
          "Start an AI interview, record a voice note, or upload files directly from the process header.",
      },
    ],
    enhancements: [
      {
        title: "Process maps start at the beginning",
        areas: ["process-flows"],
        description:
          "Horizontal and vertical flows now open around their entry step instead of centering the full graph.",
      },
      {
        title: "Shorter-lived audio links",
        areas: ["security"],
        description:
          "Playback links now expire within minutes and stop working as soon as someone leaves the workspace, without interrupting playback.",
      },
      {
        title: "Safer audio uploads",
        areas: ["security", "capture"],
        description:
          "Uploaded files are checked to confirm they are real audio, with limits of 100 MB and four hours per file.",
      },
      {
        title: "Stronger AI safeguards",
        areas: ["security"],
        description:
          "Fabric's AI now treats conversation content as evidence only, which lowers the chance of instructions inside it affecting summaries.",
      },
      {
        title: "Verified interview imports",
        areas: ["capture", "security"],
        description:
          "AI interview recordings are checked against the interview they belong to before being imported.",
      },
    ],
  },
  {
    id: "august-2026",
    month: "August",
    shortMonth: "Aug",
    monthNumber: "08",
    year: "2026",
    headline: "Evidence you can follow",
    summary:
      "Overviews now connect every important finding to its source, while process flows are easier to explore and trust.",
    newFeatures: [
      {
        title: "Evidence-backed overviews",
        areas: ["overviews"],
        image: "overview",
        description:
          "See clear findings, key facts, and source links for every process, department, and function.",
      },
      {
        title: "Connected source trails",
        areas: ["overviews"],
        description:
          "Jump from an overview or PDF report to the source conversation or process-flow step.",
      },
      {
        title: "More flexible process flows",
        areas: ["process-flows"],
        image: "flow-lanes",
        description:
          "Use owner lanes, layout controls, spotlights, keyboard navigation, and a resizable details panel.",
      },
      {
        title: "Automation build briefs",
        areas: ["recommendations"],
        description:
          "Review analysed automation opportunities and copy an evidence-grounded brief into Microsoft Copilot Studio.",
      },
      {
        title: "Light, dark, and system themes",
        areas: ["workspace"],
        image: "theme-menu",
        description:
          "Choose an appearance that stays with the device while keeping workspace colours legible.",
      },
      {
        title: "Workspace usage metering",
        areas: ["admin"],
        description:
          "The platform team can now understand AI and voice usage and cost by workspace.",
      },
      {
        title: "A new public website",
        areas: ["platform"],
        description:
          "Explore Fabric's product journey, capabilities, common uses, and frequently asked questions.",
      },
    ],
    enhancements: [
      {
        title: "Staged flow generation",
        areas: ["process-flows"],
        description:
          "Progress appears sooner, and interrupted flow generation can recover safely.",
      },
      {
        title: "Automatic knowledge updates",
        areas: ["overviews", "process-flows"],
        description:
          "Summary and flow updates begin when a conversation finishes without blocking each other.",
      },
      {
        title: "Smarter rebuild controls",
        areas: ["overviews", "process-flows"],
        description:
          "Build and rebuild controls appear only when usable sources or new information exist, with guidance when evidence is missing.",
      },
      {
        title: "Daily and cumulative cost trends",
        areas: ["platform"],
        description:
          "Platform usage pages now compare daily AI cost with the running total for the selected period.",
      },
      {
        title: "Duplicate-safe invitations",
        areas: ["admin"],
        description:
          "Admins receive clear feedback when someone is already a member or has a pending invitation.",
      },
      {
        title: "Foundry-only AI processing",
        areas: ["platform", "security"],
        description:
          "Fabric-owned AI requests now stay within Microsoft Foundry, with the former external rollback path retired.",
      },
      {
        title: "Clearer executive briefs",
        areas: ["overviews"],
        description:
          "Important facts stand out, while status and rebuild details take up less space.",
      },
      {
        title: "More reliable roll-ups",
        areas: ["overviews", "platform"],
        description:
          "Large summaries, usage reports, insight counts, and workspace branding are clearer and steadier.",
      },
    ],
  },
  {
    id: "july-2026",
    month: "July",
    shortMonth: "Jul",
    monthNumber: "07",
    year: "2026",
    headline: "A stronger foundation for growth",
    summary:
      "Workspace creation, joining, and administration became easier to manage as Fabric prepared for more organisations and contributors.",
    newFeatures: [
      {
        title: "Tenant management console",
        areas: ["platform", "admin"],
        description:
          "Create and manage workspaces, invitations, email domains, logos, and staff access in one place.",
      },
      {
        title: "Approved workspace joining",
        areas: ["workspace"],
        description:
          "Join through an invitation or an allowed company email domain.",
      },
      {
        title: "Record on someone's behalf",
        areas: ["capture", "admin"],
        image: "on-behalf",
        description:
          "Admins can capture the subject, submitter, and consent as separate, clear details.",
      },
      {
        title: "Meaningful conversation titles",
        areas: ["capture"],
        description:
          "Conversation lists now describe what was discussed instead of only showing the recording type.",
      },
    ],
    enhancements: [
      {
        title: "Contributor access by default",
        areas: ["admin"],
        description:
          "New workspace members can begin capturing knowledge right away.",
      },
      {
        title: "Accurate workspace totals",
        areas: ["admin"],
        description:
          "Member, admin, and pending-invitation counts remain correct for new and existing workspaces.",
      },
      {
        title: "More dependable workspace loading",
        areas: ["platform"],
        description:
          "Joining, conversation lists, media playback, and error recovery are more resilient.",
      },
      {
        title: "Unified AI processing",
        areas: ["platform"],
        description:
          "Provider monitoring, rollback options, and timeout handling are now managed consistently.",
      },
      {
        title: "Platform maintenance",
        areas: ["platform", "security"],
        description:
          "Core libraries and install safeguards were refreshed for security and compatibility.",
      },
    ],
  },
  {
    id: "june-2026",
    month: "June",
    shortMonth: "Jun",
    monthNumber: "06",
    year: "2026",
    headline: "A new way to move through Fabric",
    summary:
      "The redesigned workbench made process knowledge faster to find, easier to share, and ready to take offline.",
    newFeatures: [
      {
        title: "Redesigned app shell and workbench",
        areas: ["workspace"],
        description:
          "Move more easily between the process tree, overviews, conversations, flows, and insights.",
      },
      {
        title: "Search and shareable views",
        areas: ["workspace"],
        image: "search",
        description:
          "Press Ctrl+K to search the hierarchy and share a link to the same selection and tab.",
      },
      {
        title: "Installable Fabric app",
        areas: ["workspace"],
        description:
          "Install Fabric on your device and keep basic access when you are offline.",
      },
      {
        title: "Complete process PDFs",
        areas: ["overviews"],
        description:
          "Download overviews, insights, conversations, and readable process-flow cards in one report.",
      },
      {
        title: "Admin recovery tools",
        areas: ["admin"],
        description:
          "Choose invitation roles and retry failed audio transcription or analysis.",
      },
    ],
    enhancements: [
      {
        title: "Consistent workspace colours",
        areas: ["workspace"],
        description:
          "Organisation colours now carry across navigation, controls, conversations, flows, and insights.",
      },
      {
        title: "Predictable hierarchy navigation",
        areas: ["workspace"],
        description:
          "Ordering, direct links, deleted selections, long names, and responsive layouts behave more reliably.",
      },
      {
        title: "Cleaner overview actions",
        areas: ["overviews"],
        description:
          "Edit and delete controls moved into headers, while long summaries can expand and collapse.",
      },
      {
        title: "Safer delete guidance",
        areas: ["admin"],
        description:
          "Dialogs explain what can be removed and guide admins through required cleanup.",
      },
      {
        title: "Resilient process-flow generation",
        areas: ["process-flows"],
        description:
          "More response formats are supported, cut-off results are detected, and failures are clearer.",
      },
      {
        title: "Interaction polish",
        areas: ["workspace"],
        description:
          "Audio, waveforms, profile editing, keyboard access, and responsive layouts received a broad refinement pass.",
      },
    ],
  },
  {
    id: "may-2026",
    month: "May",
    shortMonth: "May",
    monthNumber: "05",
    year: "2026",
    headline: "More ways to bring conversations in",
    summary:
      "Teams gained flexible audio capture, speaker review, and workspace theming without giving up privacy or control.",
    newFeatures: [
      {
        title: "Workspace accent themes",
        areas: ["workspace", "admin"],
        image: "accent",
        description:
          "Create a theme from the organisation logo or choose and approve a colour manually.",
      },
      {
        title: "Speaker-label review",
        areas: ["capture"],
        description:
          "Identify speakers in voice recordings before their conversation is analysed.",
      },
      {
        title: "Audio file uploads",
        areas: ["capture"],
        description:
          "Process existing audio through the same transcription and analysis flow as a live recording.",
      },
    ],
    enhancements: [
      {
        title: "Private audio playback",
        areas: ["security"],
        description:
          "Signed playback links keep workspace audio protected when it is streamed or revisited.",
      },
      {
        title: "Safer descriptions",
        areas: ["security"],
        description:
          "Checks reduce the chance of unsafe or instruction-like text affecting AI results.",
      },
      {
        title: "Clean recording abandonment",
        areas: ["capture"],
        description:
          "Closing an unfinished recording removes its temporary conversation and audio safely.",
      },
      {
        title: "Clear conversation types",
        areas: ["capture"],
        description:
          "Badges distinguish AI interviews, voice recordings, and audio uploads at a glance.",
      },
    ],
  },
  {
    id: "april-2026",
    month: "April",
    shortMonth: "Apr",
    monthNumber: "04",
    year: "2026",
    headline: "From conversations to a living process map",
    summary:
      "Fabric expanded from captured conversations into structured knowledge, interactive flows, and complete workspace administration.",
    newFeatures: [
      {
        title: "Manage the full hierarchy",
        areas: ["admin"],
        description:
          "Create, rename, move, and manage functions, departments, and processes in the workspace.",
      },
      {
        title: "Structured AI overviews",
        areas: ["overviews"],
        description:
          "Summaries now cover processes, departments, and functions with clear refresh controls.",
      },
      {
        title: "Interactive process-flow maps",
        areas: ["process-flows"],
        image: "flow-map",
        description:
          "Visualise steps, decisions, handoffs, tools, and issues found in conversations.",
      },
      {
        title: "Workspace roles",
        areas: ["admin"],
        description:
          "Viewer, contributor, and admin roles control who can view, capture, edit, and manage content.",
      },
      {
        title: "Protected organisation workspaces",
        areas: ["security", "workspace"],
        description:
          "Each organisation has its own subdomain with guided joining and workspace switching.",
      },
      {
        title: "Conversation administration",
        areas: ["admin", "capture"],
        description:
          "Admins can invite members and review, export, retry, or remove conversations.",
      },
      {
        title: "Standalone voice recordings",
        areas: ["capture"],
        description:
          "Capture a voice recording as an alternative to an AI-guided interview.",
      },
    ],
    enhancements: [
      {
        title: "Automatic summary freshness",
        areas: ["overviews"],
        description:
          "Overviews ask for attention only after their source material changes.",
      },
      {
        title: "Hierarchy safeguards",
        areas: ["admin"],
        description:
          "Delete checks protect child records, while repair tools preserve content if a link is lost.",
      },
      {
        title: "Richer audio controls",
        areas: ["capture"],
        description:
          "Seek, skip, change speed, use a mini-player, and click through a synced transcript.",
      },
      {
        title: "Clear recording progress",
        areas: ["capture"],
        description:
          "Background voice processing now shows processing, success, and failure states.",
      },
      {
        title: "More resilient workspace access",
        areas: ["platform"],
        description:
          "Routing, sign-in, tenant isolation, audio access, and organisation activation are steadier.",
      },
      {
        title: "Consistent organisation branding",
        areas: ["workspace"],
        description:
          "Logos or initials now appear across sign-in, headers, and the workspace shell.",
      },
    ],
  },
  {
    id: "march-2026",
    month: "March",
    shortMonth: "Mar",
    monthNumber: "03",
    year: "2026",
    headline: "Fabric takes shape",
    summary:
      "The first release established a secure workspace for capturing how an organisation really works through conversation.",
    newFeatures: [
      {
        title: "A clear process hierarchy",
        areas: ["workspace"],
        description:
          "Organise company knowledge into functions, departments, and processes.",
      },
      {
        title: "Secure account setup",
        areas: ["security"],
        description:
          "Sign in, complete guided onboarding, and create a Fabric profile.",
      },
      {
        title: "AI-guided process interviews",
        areas: ["capture"],
        description:
          "Turn recorded interviews into conversation records and early process summaries.",
      },
    ],
    enhancements: [
      {
        title: "Guided recording setup",
        areas: ["capture"],
        description:
          "Microphone access and consent are confirmed before a session begins.",
      },
      {
        title: "Conversation playback foundations",
        areas: ["capture"],
        description:
          "Playback includes transcripts, waveforms, and essential audio controls.",
      },
      {
        title: "Authenticated workspace data",
        areas: ["security"],
        description:
          "Workspace information and backend actions are protected from the first release.",
      },
    ],
  },
];
