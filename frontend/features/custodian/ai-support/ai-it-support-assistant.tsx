"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  ChevronDown,
  Laptop,
  Minus,
  Send,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { MaintenanceRequest } from "@/entities/maintenance/model/maintenance.types";
import { useAuth } from "@/features/authentication/hooks/use-auth";
import { resolveErrorMessage } from "@/features/dashboards/shared/format-error";
import { maintenanceServiceClient } from "@/services/maintenance-service";
import { useAssetsQuery } from "@/shared/hooks/use-dashboard-queries";
import {
  ASSISTANT_NAME,
  SUGGESTED_QUESTIONS,
  buildMaintenanceDraftFromSession,
  createWelcomeMessage,
} from "./ai-support.constants";
import type { ChatMessage, SupportAssetOption } from "./ai-support.types";
import { MaintenanceDraftPanel } from "./maintenance-draft-panel";

type WindowMode = "closed" | "minimized" | "open";

export function AiItSupportAssistant() {
  const { user } = useAuth();
  const [mode, setMode] = useState<WindowMode>("closed");
  const assetsQuery = useAssetsQuery(
    { custodianSubjectId: user?.id, page: 0, size: 50 },
    Boolean(user?.id) && mode !== "closed",
  );

  const assetOptions: readonly SupportAssetOption[] = useMemo(
    () =>
      (assetsQuery.data?.content ?? []).map((a) => ({
        id: a.id,
        name: a.name,
        assetTag: a.assetTag,
        deviceType: a.categoryName || a.model || "Hardware",
        status: a.status,
      })),
    [assetsQuery.data],
  );

  const [selectedAssetId, setSelectedAssetId] = useState<string>("");
  const [changingAsset, setChangingAsset] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(),
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastPrompt, setLastPrompt] = useState<string | null>(null);
  const [draftOpen, setDraftOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const messageSeqRef = useRef(1);

  const nextMessageId = (prefix: string) => {
    messageSeqRef.current += 1;
    return `${prefix}-${messageSeqRef.current}`;
  };

  const selectedAsset = useMemo(() => {
    if (selectedAssetId) {
      const match = assetOptions.find((a) => String(a.id) === selectedAssetId);
      if (match) return match;
    }
    return assetOptions[0] ?? null;
  }, [assetOptions, selectedAssetId]);

  useEffect(() => {
    if (mode === "open" && !draftOpen) {
      messagesEndRef.current?.scrollIntoView?.({ behavior: "smooth" });
    }
  }, [messages, isTyping, mode, draftOpen]);

  useEffect(() => {
    if (mode === "open" && !draftOpen) {
      inputRef.current?.focus();
    }
  }, [mode, draftOpen]);

  const handleEscape = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "Escape") {
      setMode("minimized");
    }
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isTyping) return;

    const historyForApi = messages
      .filter((m) => m.id !== "welcome" && (m.role === "user" || m.role === "assistant"))
      .map((m) => ({
        role: m.role,
        content: [
          m.content,
          m.steps && m.steps.length > 0
            ? m.steps.map((s, idx) => `${idx + 1}. ${s}`).join("\n")
            : "",
          m.followUpPrompt ?? "",
        ]
          .filter(Boolean)
          .join("\n"),
      }));

    const userMsg: ChatMessage = {
      id: nextMessageId("user"),
      role: "user",
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLastError(null);
    setLastPrompt(trimmed);
    setIsTyping(true);
    setDraftOpen(false);

    try {
      const res = await maintenanceServiceClient.aiSupportChat({
        assetId: selectedAsset?.id,
        message: trimmed,
        history: historyForApi,
      });
      const reply = res.data;

      const assistantMsg: ChatMessage = {
        id: nextMessageId("ai"),
        role: "assistant",
        content: reply.content,
        steps: reply.steps?.length ? reply.steps : undefined,
        followUpPrompt: reply.followUpPrompt ?? undefined,
        model: reply.model,
        timestamp: new Date().toISOString(),
        showResolutionActions: reply.showResolutionActions,
        resolutionState: reply.showResolutionActions ? "pending" : undefined,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setLastError(resolveErrorMessage(err));
    } finally {
      setIsTyping(false);
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleComposerKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const handleResolution = (
    messageId: string,
    state: "solved" | "unresolved",
  ) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, resolutionState: state } : m,
      ),
    );
  };

  const handleClearConversation = () => {
    setMessages([createWelcomeMessage()]);
    setInput("");
    setLastError(null);
    setLastPrompt(null);
    setDraftOpen(false);
  };

  const handleMaintenanceSubmitted = (req: MaintenanceRequest) => {
    setMessages((prev) => [
      ...prev,
      {
        id: nextMessageId("maint-created"),
        role: "assistant",
        content: `Maintenance request ${req.requestReference} has been created for ${req.assetTagSnapshot} with status ${req.status}. A System Administrator will assign an available Workshop Technician.`,
        timestamp: new Date().toISOString(),
        showResolutionActions: false,
      },
    ]);
  };

  const hasUserMessages = messages.some((m) => m.role === "user");
  const maintenanceDraft = useMemo(
    () => buildMaintenanceDraftFromSession(selectedAsset, messages),
    [selectedAsset, messages],
  );

  // Floating launcher button
  if (mode === "closed") {
    return (
      <div className="fixed right-4 bottom-4 z-40 sm:right-6 sm:bottom-6">
        <Button
          type="button"
          size="lg"
          onClick={() => setMode("open")}
          aria-label={`Open ${ASSISTANT_NAME}`}
          className="h-12 gap-2 rounded-[20px] bg-[#04264A] px-4 text-white shadow-lg ring-2 ring-white/80 hover:bg-[#06325F]"
        >
          <span className="relative flex size-6 items-center justify-center rounded-full bg-white/15">
            <Sparkles className="size-3.5 text-[#F58220]" aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold">AI IT Support</span>
        </Button>
      </div>
    );
  }

  // Minimized pill bar
  if (mode === "minimized") {
    return (
      <div className="fixed right-4 bottom-4 z-40 flex items-center gap-1 rounded-[20px] border border-[#04264A]/30 bg-card p-1.5 pl-3 shadow-lg sm:right-6 sm:bottom-6">
        <button
          type="button"
          onClick={() => setMode("open")}
          aria-label={`Restore ${ASSISTANT_NAME}`}
          className="flex items-center gap-2 pr-2 text-left text-xs font-semibold text-foreground hover:text-primary"
        >
          <Bot className="size-4 text-[#04264A]" aria-hidden="true" />
          <span>{ASSISTANT_NAME}</span>
          {hasUserMessages ? (
            <span className="rounded-full bg-[#F58220]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#b85704]">
              Active
            </span>
          ) : null}
        </button>
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          onClick={() => setMode("closed")}
          aria-label={`Close ${ASSISTANT_NAME}`}
        >
          <X className="size-3.5" aria-hidden="true" />
        </Button>
      </div>
    );
  }

  return (
    <section
      role="dialog"
      aria-label={ASSISTANT_NAME}
      onKeyDown={handleEscape}
      className="fixed inset-x-3 bottom-3 z-50 flex h-[min(39rem,calc(100dvh-1.5rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[25rem] sm:max-w-[calc(100vw-2rem)]"
    >
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between gap-2 bg-[#04264A] px-3.5 py-2.5 text-white">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/15">
            <Bot className="size-4 text-white" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold leading-tight">
              {ASSISTANT_NAME}
            </h2>
            <p className="flex items-center gap-1.5 text-[11px] text-white/80">
              <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              <span>Connected to OpenRouter AI</span>
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            onClick={handleClearConversation}
            title="Clear conversation"
            aria-label="Clear conversation"
            className="text-white/90 hover:bg-white/15 hover:text-white"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            onClick={() => setMode("minimized")}
            title="Minimize chat"
            aria-label={`Minimize ${ASSISTANT_NAME}`}
            className="text-white/90 hover:bg-white/15 hover:text-white"
          >
            <Minus className="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            onClick={() => setMode("closed")}
            title="Close chat"
            aria-label={`Close ${ASSISTANT_NAME}`}
            className="text-white/90 hover:bg-white/15 hover:text-white"
          >
            <X className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </header>

      {/* Live Hardware Asset Context Bar */}
      <div className="shrink-0 border-b bg-muted/40 px-3 py-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Laptop
              className="size-4 shrink-0 text-[#04264A]"
              aria-hidden="true"
            />
            {assetsQuery.isLoading ? (
              <p className="text-muted-foreground">Loading assigned assets...</p>
            ) : selectedAsset ? (
              <div className="min-w-0">
                <p className="truncate font-semibold text-foreground">
                  {selectedAsset.name}
                </p>
                <p className="truncate font-mono text-[11px] text-muted-foreground">
                  {selectedAsset.assetTag} · {selectedAsset.deviceType}
                </p>
              </div>
            ) : (
              <p className="text-muted-foreground">
                No hardware assets assigned yet
              </p>
            )}
          </div>
          {assetOptions.length > 0 ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => setChangingAsset((prev) => !prev)}
              aria-expanded={changingAsset}
              aria-label="Change selected hardware asset"
            >
              <span>{changingAsset ? "Done" : "Change"}</span>
              <ChevronDown className="size-3" aria-hidden="true" />
            </Button>
          ) : null}
        </div>

        {assetsQuery.isError ? (
          <p className="mt-1 text-[10px] text-destructive">
            Unable to load assigned assets. You can still ask general IT support questions.
          </p>
        ) : null}

        {changingAsset && assetOptions.length > 0 ? (
          <div className="mt-2">
            <Select
              value={selectedAsset ? String(selectedAsset.id) : ""}
              onValueChange={(value) => {
                if (value) {
                  setSelectedAssetId(value);
                  setChangingAsset(false);
                }
              }}
            >
              <SelectTrigger
                aria-label="Select assigned hardware asset"
                className="h-8 bg-card text-xs"
              >
                <SelectValue placeholder="Choose hardware asset" />
              </SelectTrigger>
              <SelectContent>
                {assetOptions.map((asset) => (
                  <SelectItem
                    key={asset.id}
                    value={String(asset.id)}
                    className="text-xs"
                  >
                    {asset.name} ({asset.assetTag}) — {asset.deviceType}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </div>

      {/* Body: Either Chat Stream or Real Maintenance Request Form */}
      {draftOpen ? (
        <MaintenanceDraftPanel
          initialDraft={maintenanceDraft}
          onBack={() => setDraftOpen(false)}
          onSubmitted={handleMaintenanceSubmitted}
        />
      ) : (
        <>
          <div
            aria-live="polite"
            className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3"
          >
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={
                    isUser ? "flex justify-end" : "flex items-start gap-2"
                  }
                >
                  {!isUser ? (
                    <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#04264A]/10 text-[#04264A]">
                      <Bot className="size-3.5" aria-hidden="true" />
                    </div>
                  ) : null}
                  <div
                    className={
                      isUser
                        ? "max-w-[85%] rounded-2xl rounded-br-sm bg-[#04264A] px-3 py-2 text-xs leading-relaxed text-white shadow-xs"
                        : "max-w-[88%] space-y-2 rounded-2xl rounded-tl-sm border border-border bg-muted/40 px-3 py-2 text-xs leading-relaxed text-foreground shadow-2xs"
                    }
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                    {msg.steps && msg.steps.length > 0 ? (
                      <ol className="list-decimal space-y-1 pl-4 text-foreground/95">
                        {msg.steps.map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ol>
                    ) : null}
                    {msg.followUpPrompt ? (
                      <p className="font-medium text-foreground">
                        {msg.followUpPrompt}
                      </p>
                    ) : null}

                    {msg.model ? (
                      <p className="truncate font-mono text-[10px] text-muted-foreground">
                        Model: {msg.model}
                      </p>
                    ) : null}

                    {msg.showResolutionActions ? (
                      <div className="space-y-2 border-t border-border/70 pt-2">
                        {msg.resolutionState === "solved" ? (
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-success">
                            <CheckCircle2 className="size-3.5" aria-hidden="true" />
                            <span>Marked as solved — glad it&apos;s working!</span>
                          </div>
                        ) : msg.resolutionState === "unresolved" ? (
                          <div className="space-y-2">
                            <p className="text-[11px] font-medium text-[#b85704]">
                              Still unresolved. You can submit a maintenance request to IT Support:
                            </p>
                            <Button
                              type="button"
                              size="xs"
                              variant="accent"
                              onClick={() => setDraftOpen(true)}
                            >
                              <Wrench className="size-3" aria-hidden="true" />
                              <span>Report Issue</span>
                            </Button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => handleResolution(msg.id, "solved")}
                            >
                              <CheckCircle2 className="size-3 text-success" aria-hidden="true" />
                              <span>Solved</span>
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() =>
                                handleResolution(msg.id, "unresolved")
                              }
                            >
                              <AlertCircle
                                className="size-3 text-[#F58220]"
                                aria-hidden="true"
                              />
                              <span>Still Unresolved</span>
                            </Button>
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}

            {/* Suggested questions shown before user sends first message */}
            {!hasUserMessages && !isTyping ? (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Suggested questions
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_QUESTIONS.map((question) => (
                    <button
                      key={question}
                      type="button"
                      onClick={() => void sendMessage(question)}
                      className="rounded-[20px] border border-[#04264A]/25 bg-card px-2.5 py-1.5 text-left text-[11px] font-medium text-[#04264A] transition-colors hover:border-[#04264A] hover:bg-[#04264A]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Typing indicator */}
            {isTyping ? (
              <div
                className="flex items-center gap-2 text-xs text-muted-foreground"
                role="status"
                aria-label="Assistant is typing"
              >
                <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#04264A]/10 text-[#04264A]">
                  <Bot className="size-3.5" aria-hidden="true" />
                </div>
                <div className="flex items-center gap-1 rounded-2xl border bg-muted/40 px-3 py-2">
                  <span className="size-1.5 animate-bounce rounded-full bg-[#04264A] [animation-delay:-0.3s]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-[#04264A] [animation-delay:-0.15s]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-[#04264A]" />
                  <span className="ml-1.5 text-[11px]">Consulting AI…</span>
                </div>
              </div>
            ) : null}

            {/* Inline Error State */}
            {lastError ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-[11px] text-destructive">
                <span>{lastError}</span>
                {lastPrompt ? (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => void sendMessage(lastPrompt)}
                  >
                    Retry
                  </Button>
                ) : null}
              </div>
            ) : null}

            <div ref={messagesEndRef} />
          </div>

          {/* Message Input Footer */}
          <form
            onSubmit={handleFormSubmit}
            className="shrink-0 border-t bg-card p-2.5"
          >
            <div className="flex items-end gap-2">
              <Textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder="Describe your IT problem..."
                aria-label="Describe your IT problem"
                disabled={isTyping}
                className="min-h-9 max-h-24 resize-none text-xs"
              />
              <Button
                type="submit"
                size="icon"
                disabled={isTyping || !input.trim()}
                aria-label="Send message"
                className="size-9 shrink-0 rounded-[20px]"
              >
                <Send className="size-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground">
              <span>Enter to send · Shift+Enter for new line</span>
              {hasUserMessages ? (
                <button
                  type="button"
                  onClick={handleClearConversation}
                  className="font-medium text-primary hover:underline"
                >
                  Clear chat
                </button>
              ) : null}
            </div>
          </form>
        </>
      )}
    </section>
  );
}
