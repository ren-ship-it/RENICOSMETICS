/**
 * Sidekick is the one explicit AI workspace for protected admin assistance.
 *
 * It is intentionally explicit: nothing runs on navigation, and every resulting
 * draft or proposal remains human reviewed before it can affect a record.
 *
 * Features:
 *   - Mode switcher (tabs) — switching clears conversation history
 *   - Suggested prompts per mode (clickable chips)
 *   - Chat interface with message history (session-scoped, localStorage persistence)
 *   - Context window selector (7d / 30d / 90d) — relevant for Intelligence, Action, Behaviour
 *   - Action cards rendered inline with "Create as Proposal", "Copy" buttons
 */
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { trpc } from "@/lib/trpc";
import { useState, useRef, useEffect } from "react";
import {
  Sparkles,
  Send,
  Copy,
  Check,
  Zap,
  BarChart2,
  MousePointer2,
  PenLine,
  ChevronDown,
  RefreshCw,
  ClipboardCheck,
  ArrowRight,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type Mode = "creative" | "intelligence" | "action" | "behaviour";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
  actionCards?: ActionCard[];
}

interface ActionCard {
  type: string;
  label: string;
  [key: string]: unknown;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const MODES: {
  id: Mode;
  label: string;
  icon: React.ReactNode;
  description: string;
}[] = [
  {
    id: "creative",
    label: "Creative",
    icon: <PenLine size={14} />,
    description:
      "Brand-voice copywriting for products, SEO, blog, email, and social.",
  },
  {
    id: "intelligence",
    label: "Intelligence",
    icon: <BarChart2 size={14} />,
    description:
      "Data analysis grounded in live sales, conversion, and customer data.",
  },
  {
    id: "action",
    label: "Action",
    icon: <Zap size={14} />,
    description:
      "Structured proposals: bundles, discounts, SEO fixes, pricing changes.",
  },
  {
    id: "behaviour",
    label: "Behaviour",
    icon: <MousePointer2 size={14} />,
    description:
      "Recommendation engine analysis, co-purchase pairs, abandonment friction.",
  },
];

const SUGGESTED_PROMPTS: Record<Mode, string[]> = {
  creative: [
    "Write a product description for our best-selling serum — results-focused, luxury tone.",
    "Draft a meta title and description for the DERMASHIELD product page.",
    "Write a 3-email post-purchase welcome sequence for new customers.",
    "Create 3 Instagram caption options for a new product launch.",
  ],
  intelligence: [
    "What products are performing best this month?",
    "Where are customers dropping off in the funnel?",
    "Explain our measured checkout journey and what we cannot infer from it.",
    "What does our repeat-order share mean, and what could we test?",
  ],
  action: [
    "Which stock and demand signals should I investigate first?",
    "Suggest a small test for the biggest measured journey drop.",
    "What do the optional feedback answers suggest we should investigate?",
    "How could I test improving basket value without assuming more profit?",
  ],
  behaviour: [
    "What do search topics and no-result counts tell us?",
    "Which products have high views but low add-to-cart rates?",
    "How is the recommendation block performing across the store?",
    "Where in the checkout flow are customers abandoning most?",
  ],
};

const WINDOW_OPTIONS = [
  { label: "7d", value: 7 },
  { label: "30d", value: 30 },
  { label: "90d", value: 90 },
];

const STORAGE_KEY = "reni_copilot_history";

// ─── Action Card Component ────────────────────────────────────────────────────

function ActionCardWidget({
  card,
  onCreateProposal,
}: {
  card: ActionCard;
  onCreateProposal: (card: ActionCard) => void;
}) {
  const [copied, setCopied] = useState(false);

  const copyContent = () => {
    const text =
      typeof card.content === "string"
        ? card.content
        : typeof card.proposal === "string"
          ? card.proposal
          : typeof card.insight === "string"
            ? card.insight
            : JSON.stringify(card, null, 2);
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const impactColor: Record<string, string> = {
    HIGH: "text-amber-700 bg-amber-400/10 border-amber-400/20",
    MEDIUM: "text-blue-700 bg-blue-400/10 border-blue-400/20",
    LOW: "text-gray-600 bg-gray-400/10 border-gray-400/20",
  };

  const typeLabel: Record<string, string> = {
    copy_insert: "Copy",
    admin_action: "Action",
    behaviour_insight: "Insight",
  };

  const impact = typeof card.impact === "string" ? card.impact : null;
  const summary =
    typeof card.summary === "string"
      ? card.summary
      : typeof card.label === "string"
        ? card.label
        : "";
  const bodyText =
    typeof card.content === "string"
      ? card.content
      : typeof card.proposal === "string"
        ? card.proposal
        : typeof card.insight === "string"
          ? card.insight
          : null;
  const rationale = typeof card.rationale === "string" ? card.rationale : null;
  const recommendation =
    typeof card.recommendation === "string" ? card.recommendation : null;

  return (
    <div className="mt-2 rounded-none border border-[#6B7A3E]/25 bg-[#2D2C2C]/5 p-4">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#586633] bg-[#2D2C2C]/10 border border-[#6B7A3E]/20 rounded px-1.5 py-0.5">
            {typeLabel[card.type] ?? card.type}
          </span>
          {impact && (
            <span
              className={`text-[10px] font-semibold uppercase tracking-wider rounded border px-1.5 py-0.5 ${impactColor[impact] ?? impactColor.LOW}`}
            >
              {impact}
            </span>
          )}
          <span className="text-xs font-medium text-[#2D2C2C]">
            {card.label}
          </span>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            onClick={copyContent}
            title="Copy content"
            className="flex items-center gap-1 px-2 py-1 text-[11px] rounded-md bg-[#EAEADF]/5 text-gray-600 hover:text-[#2D2C2C] hover:bg-[#EAEADF]/10 transition-colors"
          >
            {copied ? (
              <Check size={11} className="text-green-700" />
            ) : (
              <Copy size={11} />
            )}
            {copied ? "Copied" : "Copy"}
          </button>
          {(card.type === "admin_action" || card.type === "copy_insert") && (
            <button
              onClick={() => onCreateProposal(card)}
              title="Create as AI Proposal"
              className="flex items-center gap-1 px-2 py-1 text-[11px] rounded-md bg-[#2D2C2C]/15 text-[#586633] hover:bg-[#2D2C2C]/25 transition-colors border border-[#6B7A3E]/20"
            >
              <ClipboardCheck size={11} />
              Create Proposal
            </button>
          )}
        </div>
      </div>
      <p className="text-[12px] text-gray-700 mb-1">{summary}</p>
      {bodyText && (
        <div className="mt-2 text-[12px] text-gray-600 bg-black/20 rounded-sm p-3 whitespace-pre-wrap leading-relaxed border border-[#2D2C2C]/5">
          {bodyText}
        </div>
      )}
      {rationale && (
        <p className="mt-2 text-[11px] text-gray-600 italic leading-relaxed">
          <span className="text-gray-600 not-italic font-medium">
            Rationale:
          </span>{" "}
          {rationale}
        </p>
      )}
      {recommendation && (
        <p className="mt-2 text-[11px] text-gray-600 leading-relaxed">
          <span className="font-medium text-[#2D2C2C]">Recommendation:</span>{" "}
          {recommendation}
        </p>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AdminCoPilot() {
  const [mode, setMode] = useState<Mode>("intelligence");
  const [windowDays, setWindowDays] = useState<7 | 30 | 90>(30);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const ask = trpc.copilot.ask.useMutation();
  const propose = trpc.aiEdits.propose.useMutation();
  const utils = trpc.useUtils();

  // Private conversation stays in memory and is discarded on sign-out/reload.
  useEffect(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, []);

  // Auto-scroll on new messages
  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, ask.isPending]);

  const switchMode = (newMode: Mode) => {
    if (newMode === mode) return;
    setMode(newMode);
    setMessages([]);
    setInput("");
    // Load history for new mode (handled by useEffect above)
  };

  const clearConversation = () => {
    setMessages([]);
  };

  const send = (overrideMessage?: string) => {
    const q = (overrideMessage ?? input).trim();
    if (!q || ask.isPending) return;
    const history = messages
      .slice(-10)
      .map(m => ({ role: m.role, content: m.content }));
    const newMessages: ChatMsg[] = [...messages, { role: "user", content: q }];
    setMessages(newMessages);
    setInput("");

    ask.mutate(
      { mode, message: q, history, windowDays },
      {
        onSuccess: r => {
          const updated: ChatMsg[] = [
            ...newMessages,
            {
              role: "assistant",
              content: r.reply,
              actionCards: r.actionCards as ActionCard[],
            },
          ];
          setMessages(updated);
        },
        onError: () => {
          const updated: ChatMsg[] = [
            ...newMessages,
            {
              role: "assistant",
              content:
                "Co-Pilot is temporarily unavailable. Please try again in a moment.",
            },
          ];
          setMessages(updated);
        },
      }
    );
  };

  const handleCreateProposal = (card: ActionCard) => {
    const description =
      typeof card.proposal === "string"
        ? card.proposal
        : typeof card.content === "string"
          ? card.content
          : (card.summary ?? "Co-Pilot generated proposal");
    propose.mutate(
      { instruction: String(description) },
      {
        onSuccess: () => {
          utils.aiEdits.list.invalidate();
          alert("Proposal created. Review it in AI Proposals.");
        },
        onError: () => alert("Failed to create proposal. Please try again."),
      }
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const currentMode = MODES.find(m => m.id === mode)!;
  const showWindowSelector =
    mode === "intelligence" || mode === "action" || mode === "behaviour";

  return (
    <AdminLayout sidekickPanel={false}>
      <div className="flex flex-col h-[calc(100dvh-120px)] lg:h-[calc(100vh-64px)] max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-start justify-between flex-wrap gap-3 pb-4 border-b border-[#2D2C2C]/8">
          <div>
            <AdminPageHeader
              title="Sidekick workspace"
              description="Private, staff-reviewed assistance for the work in front of you"
              backHref="/admin"
              backLabel="Back to Dashboard"
              breadcrumbs={[{ label: "AI Hub" }]}
            />
            <p className="text-sm text-gray-600 mt-1">
              Sidekick uses the selected mode and approved evidence. It never sends customer communications or changes a record from a response.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {showWindowSelector && (
              <div className="flex items-center gap-1 bg-[#EAEADF]/5 rounded-sm p-1">
                {WINDOW_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    disabled={ask.isPending}
                    onClick={() => setWindowDays(opt.value as 7 | 30 | 90)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors ${
                      windowDays === opt.value
                        ? "bg-[#2D2C2C] text-[#FAFAF7]"
                        : "text-gray-600 hover:text-[#2D2C2C]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
            {messages.length > 0 && (
              <button
                onClick={clearConversation}
                className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] rounded-sm bg-[#EAEADF]/5 text-gray-600 hover:text-[#2D2C2C] hover:bg-[#EAEADF]/10 transition-colors"
              >
                <RefreshCw size={11} /> Clear
              </button>
            )}
          </div>
        </div>

        {/* Mode tabs — horizontally scrollable on mobile */}
        <div className="flex gap-1 pt-3 pb-2 border-b border-[#2D2C2C]/8 overflow-x-auto scrollbar-none">
          {MODES.map(m => (
            <button
              key={m.id}
              disabled={ask.isPending}
              onClick={() => switchMode(m.id)}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs rounded-t-md transition-colors ${
                mode === m.id
                  ? "bg-[#2D2C2C]/15 text-[#586633] border-b-2 border-[#6B7A3E]"
                  : "text-gray-600 hover:text-gray-700"
              }`}
            >
              {m.icon} {m.label}
            </button>
          ))}
        </div>

        {/* Chat area */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto py-4 space-y-4 pr-1"
        >
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full min-h-[200px] text-center">
              <div className="w-12 h-12 rounded-full bg-[#2D2C2C]/10 border border-[#6B7A3E]/20 flex items-center justify-center mb-4">
                {currentMode.icon}
              </div>
              <p className="text-sm font-medium text-[#2D2C2C] mb-1">
                {currentMode.label} Mode
              </p>
              <p className="text-xs text-gray-600 mb-6 max-w-sm">
                {currentMode.description}
              </p>
              <div className="flex flex-wrap gap-2 justify-center max-w-xl">
                {SUGGESTED_PROMPTS[mode].map(prompt => (
                  <button
                    key={prompt}
                    onClick={() => send(prompt)}
                    className="flex items-center gap-1.5 text-[12px] px-3.5 py-2 rounded-full bg-[#EAEADF]/5 text-gray-700 hover:bg-[#EAEADF]/10 border border-[#2D2C2C]/10 hover:border-[#6B7A3E]/30 transition-colors text-left"
                  >
                    <ArrowRight
                      size={11}
                      className="text-[#586633] flex-shrink-0"
                    />
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] ${
                  msg.role === "user"
                    ? "bg-[#2D2C2C] text-[#FAFAF7] rounded-2xl rounded-tr-sm px-4 py-2.5 text-[13px] leading-relaxed"
                    : "bg-white border border-[#2D2C2C]/8 rounded-2xl rounded-tl-sm px-4 py-3 text-[13px] text-[#2D2C2C] leading-relaxed"
                }`}
              >
                {msg.role === "assistant" ? (
                  <>
                    <div className="prose prose-sm max-w-none text-[#2D2C2C] [&_p]:mb-2 [&_ul]:mb-2 [&_ol]:mb-2 [&_li]:mb-0.5 [&_h1]:text-base [&_h2]:text-sm [&_h3]:text-sm [&_strong]:text-[#2D2C2C] [&_code]:text-[#586633] [&_code]:bg-[#EAEADF]/5 [&_code]:px-1 [&_code]:rounded">
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                    </div>
                    {msg.actionCards && msg.actionCards.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {msg.actionCards.map((card, ci) => (
                          <ActionCardWidget
                            key={ci}
                            card={card}
                            onCreateProposal={handleCreateProposal}
                          />
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <span className="whitespace-pre-wrap">{msg.content}</span>
                )}
              </div>
            </div>
          ))}

          {ask.isPending && (
            <div className="flex justify-start">
              <div className="bg-white border border-[#2D2C2C]/8 rounded-2xl rounded-tl-sm px-4 py-3 text-[13px] text-gray-600">
                <div className="flex items-center gap-2">
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 bg-[#2D2C2C]/60 rounded-full animate-bounce [animation-delay:0ms]" />
                    <span className="w-1.5 h-1.5 bg-[#2D2C2C]/60 rounded-full animate-bounce [animation-delay:150ms]" />
                    <span className="w-1.5 h-1.5 bg-[#2D2C2C]/60 rounded-full animate-bounce [animation-delay:300ms]" />
                  </div>
                  <span className="text-[11px] text-gray-600">
                    {mode === "creative" && "Crafting copy…"}
                    {mode === "intelligence" && "Analysing live data…"}
                    {mode === "action" && "Identifying opportunities…"}
                    {mode === "behaviour" && "Analysing behaviour patterns…"}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Suggested prompts (shown when conversation has started) */}
        {messages.length > 0 && !ask.isPending && (
          <div className="flex gap-2 overflow-x-auto pb-2 pt-1 scrollbar-none">
            {SUGGESTED_PROMPTS[mode].slice(0, 3).map(prompt => (
              <button
                key={prompt}
                onClick={() => send(prompt)}
                className="flex-shrink-0 text-[11px] px-3 py-1.5 rounded-full bg-[#EAEADF]/5 text-gray-600 hover:text-[#2D2C2C] hover:bg-[#EAEADF]/10 border border-[#2D2C2C]/8 transition-colors whitespace-nowrap"
              >
                {prompt.length > 50 ? prompt.slice(0, 50) + "…" : prompt}
              </button>
            ))}
          </div>
        )}

        {/* Input area */}
        <div className="pt-3 pb-2 border-t border-[#2D2C2C]/8">
          <div className="flex gap-2 items-end">
            <div className="flex-1 relative">
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={2}
                placeholder={
                  mode === "creative"
                    ? "Ask for copy, descriptions, emails, social captions…"
                    : mode === "intelligence"
                      ? "Ask about sales, conversion, customers, stock…"
                      : mode === "action"
                        ? "Ask for bundle ideas, discount strategies, SEO fixes…"
                        : "Ask about co-purchase patterns, abandonment, recommendations…"
                }
                className="w-full bg-[#F4F4F0] border border-[#2D2C2C]/10 rounded-none px-4 py-3 text-sm text-[#2D2C2C] placeholder-gray-600 focus:outline-none focus:border-[#6B7A3E]/50 resize-none leading-relaxed"
              />
              <div className="absolute bottom-2 right-3 text-[10px] text-gray-600">
                Shift+Enter for new line
              </div>
            </div>
            <button
              aria-label="Send question to Sidekick"
              onClick={() => send()}
              disabled={ask.isPending || !input.trim()}
              className="flex-shrink-0 w-10 h-10 rounded-none bg-[#2D2C2C] text-[#FAFAF7] disabled:opacity-40 hover:bg-[#4A4949] transition-colors flex items-center justify-center"
            >
              <Send size={15} />
            </button>
          </div>
          <p className="text-[10px] text-gray-600 mt-1.5 text-center">
            Use business questions only. Do not paste customer identities,
            health information or secrets. Sidekick sends your question and
            aggregate evidence to the configured AI provider. All proposals
            require explicit admin approval before any changes are applied.
          </p>
        </div>
      </div>
    </AdminLayout>
  );
}
