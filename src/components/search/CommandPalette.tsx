"use client";

import { useRouter } from "next/navigation";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ThemeMode } from "@/components/layout/Sidebar";

export interface SearchIndexItem {
  type: "article" | "project" | "note";
  title: string;
  url: string;
  summary: string;
  tags: string[];
  meta: string;
}

interface ChatSource {
  index: number;
  docId: string;
  title: string;
  url: string;
  type: "article" | "project" | "note";
}

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

type PaletteMode = "search" | "ai";
type AiStatus = "idle" | "streaming" | "done" | "aborted" | "error";

type CommandAction =
  | { type: "ask-ai"; prompt: string }
  | { type: "navigate"; url: string }
  | { type: "toggle-theme" };

interface CommandEntry {
  id: string;
  kind: "action" | "article" | "project" | "note";
  badge: string;
  title: string;
  subtitle: string;
  meta?: string;
  action: CommandAction;
}

interface CommandPaletteProps {
  searchIndex: SearchIndexItem[];
  theme: ThemeMode;
  onToggleTheme: () => void;
}

// 面试官高频预设问题（严格对应站内真实收录的项目与工程复盘）
const PRESET_QUESTIONS: readonly string[] = [
  "介绍一下 Smart Lab Booking Agent 的安全门控与并发锁设计",
  "本站的 SSE 流式问答与 Upstash 限流降级是怎么实现的",
  "查看求职意向与核心技术栈",
] as const;

export function CommandPalette({
  searchIndex,
  theme,
  onToggleTheme,
}: CommandPaletteProps) {
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<PaletteMode>("search");
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  // Ask AI 状态
  const [aiInput, setAiInput] = useState("");
  const [lastPrompt, setLastPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<ChatSource[]>([]);
  const [history, setHistory] = useState<ChatTurn[]>([]);
  const [aiStatus, setAiStatus] = useState<AiStatus>("idle");
  const [serviceMode, setServiceMode] = useState<"live" | "fallback" | null>(null);
  const [aiMode, setAiMode] = useState<"live" | "fallback" | null>(null);
  const [aiModel, setAiModel] = useState<string>("");
  const [ttftMs, setTtftMs] = useState<number | null>(null);
  const [totalMs, setTotalMs] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const aiInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const closePalette = useCallback(() => {
    stopGeneration();
    setOpen(false);
  }, [stopGeneration]);

  const navigateAndClose = useCallback(
    (url: string) => {
      closePalette();
      router.push(url);
    },
    [closePalette, router]
  );

  // 打开面板或切换模式时自动聚焦输入框
  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      if (mode === "search") {
        searchInputRef.current?.focus();
      } else {
        aiInputRef.current?.focus();
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, mode]);

  // 打开面板进入 Ask AI 时探测 /api/health，提前准确展示当前是模型模式还是本地检索降级模式
  useEffect(() => {
    if (!open || mode !== "ai" || serviceMode !== null) return;
    let cancelled = false;

    void fetch("/api/health", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { mode?: unknown } | null) => {
        if (cancelled || !data) return;
        if (data.mode === "live" || data.mode === "fallback") {
          setServiceMode(data.mode);
        }
      })
      .catch(() => {
        // 探测失败时静默忽略，待实际提问返回 done 帧再同步状态
      });

    return () => {
      cancelled = true;
    };
  }, [open, mode, serviceMode]);

  // 组件卸载时中止进行中的流
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  // 全局 Cmd+K / Ctrl+K、ESC 与自定义事件监听
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => {
          if (prev) {
            abortControllerRef.current?.abort();
            abortControllerRef.current = null;
          }
          return !prev;
        });
        return;
      }

      if (!open) return;

      if (event.key === "Escape") {
        event.preventDefault();
        closePalette();
        return;
      }

      if (event.key === "Tab") {
        event.preventDefault();
        setMode((prev) => (prev === "search" ? "ai" : "search"));
        setActiveIndex(0);
      }
    };

    const onOpenEvent = () => {
      setOpen(true);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("open-command-palette", onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("open-command-palette", onOpenEvent);
    };
  }, [open, closePalette]);

  // 发送 Ask AI 流式请求（解析标准 SSE 事件帧）
  const runAskAi = useCallback(
    async (rawPrompt: string) => {
      const prompt = rawPrompt.trim();
      if (!prompt) return;

      stopGeneration();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const startedAt = performance.now();
      let firstDeltaMs: number | null = null;
      let accumulated = "";

      setMode("ai");
      setAiInput("");
      setLastPrompt(prompt);
      setAnswer("");
      setSources([]);
      setAiStatus("streaming");
      setAiMode(null);
      setAiModel("");
      setTtftMs(null);
      setTotalMs(null);
      setErrorMessage(null);

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt,
            history: history.slice(-8),
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let message =
            response.status === 429
              ? "请求触发限流（HTTP 429），请稍后再试。"
              : `请求失败（HTTP ${response.status}）。`;
          try {
            const payload = (await response.json()) as { error?: string };
            if (payload.error) {
              message = payload.error;
            }
          } catch {
            // 忽略非 JSON 错误体
          }
          setErrorMessage(message);
          setAiStatus("error");
          setTotalMs(Math.round(performance.now() - startedAt));
          return;
        }

        if (!response.body) {
          setErrorMessage("服务端未返回可读 SSE 流。");
          setAiStatus("error");
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let receivedDone = false;
        let receivedError = false;

        const processEventBlock = (block: string) => {
          const lines = block.split("\n");
          let eventName = "message";
          const dataLines: string[] = [];

          for (const rawLine of lines) {
            const line = rawLine.trimEnd();
            if (line.startsWith("event:")) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith("data:")) {
              dataLines.push(line.slice(5).trim());
            }
          }

          if (dataLines.length === 0) return;
          const dataStr = dataLines.join("\n");

          try {
            const parsed: unknown = JSON.parse(dataStr);

            if (eventName === "sources" && Array.isArray(parsed)) {
              setSources(parsed as ChatSource[]);
              return;
            }

            if (
              eventName === "delta" &&
              typeof parsed === "object" &&
              parsed !== null &&
              "text" in parsed
            ) {
              const text = String((parsed as { text: unknown }).text ?? "");
              if (text) {
                if (firstDeltaMs === null) {
                  firstDeltaMs = Math.round(performance.now() - startedAt);
                  setTtftMs(firstDeltaMs);
                }
                accumulated += text;
                setAnswer(accumulated);
              }
              return;
            }

            if (
              eventName === "done" &&
              typeof parsed === "object" &&
              parsed !== null
            ) {
              const doneObj = parsed as {
                mode?: "live" | "fallback";
                latencyMs?: number;
                model?: string;
              };
              receivedDone = true;
              const resolvedMode = doneObj.mode ?? "fallback";
              setAiMode(resolvedMode);
              setServiceMode(resolvedMode);
              setAiModel(doneObj.model ?? "");
              setTotalMs(
                typeof doneObj.latencyMs === "number"
                  ? doneObj.latencyMs
                  : Math.round(performance.now() - startedAt)
              );
              setAiStatus("done");
              return;
            }

            if (
              eventName === "error" &&
              typeof parsed === "object" &&
              parsed !== null &&
              "message" in parsed
            ) {
              receivedError = true;
              setErrorMessage(
                String((parsed as { message: unknown }).message ?? "流式响应异常")
              );
              setAiStatus("error");
            }
          } catch {
            // 忽略非法 JSON 帧
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
          const blocks = buffer.split("\n\n");
          buffer = blocks.pop() ?? "";

          for (const block of blocks) {
            if (block.trim()) {
              processEventBlock(block);
            }
          }
        }

        if (buffer.trim()) {
          processEventBlock(buffer);
        }

        if (!receivedDone && !receivedError) {
          setTotalMs(Math.round(performance.now() - startedAt));
          setAiStatus("done");
        }

        if (accumulated.trim() && !receivedError) {
          setHistory((prev) => [
            ...prev.slice(-6),
            { role: "user", content: prompt },
            { role: "assistant", content: accumulated.slice(0, 900) },
          ]);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          setAiStatus("aborted");
          setTotalMs(Math.round(performance.now() - startedAt));
        } else {
          setErrorMessage(
            error instanceof Error ? error.message : "网络请求异常，请重试。"
          );
          setAiStatus("error");
          setTotalMs(Math.round(performance.now() - startedAt));
        }
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [history, stopGeneration]
  );

  // 组装检索模式结果列表（纯数据，不捕获 ref 闭包）
  const commandEntries = useMemo<CommandEntry[]>(() => {
    const trimmed = query.trim();
    const q = trimmed.toLowerCase();
    const list: CommandEntry[] = [];

    if (trimmed) {
      list.push({
        id: "action-ask-ai",
        kind: "action",
        badge: "Ask AI",
        title: `向站内问答提问：「${trimmed}」`,
        subtitle: "切换到 Ask AI 模式并流式检索站内文档回答",
        action: { type: "ask-ai", prompt: trimmed },
      });
    }

    const matchedDocs = searchIndex.filter((item) => {
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q)) ||
        item.meta.toLowerCase().includes(q)
      );
    });

    for (const item of matchedDocs) {
      list.push({
        id: `doc-${item.url}`,
        kind: item.type,
        badge:
          item.type === "article"
            ? "长文"
            : item.type === "project"
              ? "作品"
              : "动态",
        title: item.title,
        subtitle: item.summary,
        meta: item.meta,
        action: { type: "navigate", url: item.url },
      });
    }

    const quickCommands: Array<{
      id: string;
      keywords: string;
      badge: string;
      title: string;
      subtitle: string;
      action: CommandAction;
    }> = [
      {
        id: "cmd-hire",
        keywords: "hire 求职 简历 resume 岗位 联系",
        badge: "快捷",
        title: "前往求职与简历页 (/hire)",
        subtitle: "查看目标岗位、代表作品、核心技能矩阵与 A4 打印简历",
        action: { type: "navigate", url: "/hire" },
      },
      {
        id: "cmd-projects",
        keywords: "projects 作品集 项目 portfolio",
        badge: "快捷",
        title: "查看全部作品集 (/projects)",
        subtitle: "按 Agent / 工作流 / 应用 / 实测研究筛选工程作品",
        action: { type: "navigate", url: "/projects" },
      },
      {
        id: "cmd-archive",
        keywords: "archive 归档 时间线 文章",
        badge: "快捷",
        title: "查看时间归档 (/archive)",
        subtitle: "按发布年份倒序浏览全部技术文章",
        action: { type: "navigate", url: "/archive" },
      },
      {
        id: "cmd-theme",
        keywords: "theme 主题 暗色 亮色 dark light 切换",
        badge: "操作",
        title: `切换至${theme === "dark" ? "亮色" : "暗色"}主题`,
        subtitle: `当前主题：${theme === "dark" ? "Dark (#0F1115)" : "Light (#FFFFFF)"}`,
        action: { type: "toggle-theme" },
      },
    ];

    for (const cmd of quickCommands) {
      if (
        !q ||
        cmd.title.toLowerCase().includes(q) ||
        cmd.subtitle.toLowerCase().includes(q) ||
        cmd.keywords.includes(q)
      ) {
        list.push({
          id: cmd.id,
          kind: "action",
          badge: cmd.badge,
          title: cmd.title,
          subtitle: cmd.subtitle,
          action: cmd.action,
        });
      }
    }

    return list;
  }, [query, searchIndex, theme]);

  const executeCommand = useCallback(
    (action: CommandAction) => {
      switch (action.type) {
        case "ask-ai":
          void runAskAi(action.prompt);
          break;
        case "navigate":
          navigateAndClose(action.url);
          break;
        case "toggle-theme":
          onToggleTheme();
          closePalette();
          break;
      }
    },
    [runAskAi, navigateAndClose, onToggleTheme, closePalette]
  );

  const safeActiveIndex =
    commandEntries.length === 0
      ? 0
      : Math.min(activeIndex, commandEntries.length - 1);

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (commandEntries.length > 0) {
        setActiveIndex((prev) => (prev + 1) % commandEntries.length);
      }
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (commandEntries.length > 0) {
        setActiveIndex(
          (prev) => (prev - 1 + commandEntries.length) % commandEntries.length
        );
      }
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      const target = commandEntries[safeActiveIndex];
      if (target) {
        executeCommand(target.action);
      }
    }
  };

  // 将回答中的 [1]、[2] 渲染为可点击细线等宽引用角标
  const renderCitedAnswer = useCallback(
    (text: string) => {
      const sourceMap = new Map<number, ChatSource>();
      for (const s of sources) {
        sourceMap.set(s.index, s);
      }

      const parts = text.split(/(\[\d+\])/g);
      return parts.map((part, idx) => {
        const match = part.match(/^\[(\d+)\]$/);
        if (!match) {
          return <Fragment key={idx}>{part}</Fragment>;
        }
        const num = Number(match[1]);
        const source = sourceMap.get(num);
        if (!source) {
          return (
            <span
              key={idx}
              className="font-meta mx-0.5 text-[11px]"
              style={{ color: "var(--text-muted)" }}
            >
              {part}
            </span>
          );
        }

        return (
          <button
            key={idx}
            type="button"
            onClick={() => navigateAndClose(source.url)}
            title={`跳转至：${source.title}`}
            className="font-meta mx-0.5 inline-flex items-center rounded px-1 py-0 text-[11px] leading-[1.45] align-baseline transition-colors duration-150 hover:bg-[var(--accent-soft)]"
            style={{
              border: "1px solid var(--border-strong)",
              color: "var(--accent)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            [{num}]
          </button>
        );
      });
    },
    [sources, navigateAndClose]
  );

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh] sm:pt-[12vh]"
      style={{ backgroundColor: "var(--bg-scrim)" }}
      onClick={closePalette}
      role="dialog"
      aria-modal="true"
      aria-label="全局检索与站内 Ask AI 面板"
    >
      <div
        className="flex max-h-[76vh] w-full max-w-[620px] flex-col overflow-hidden"
        style={{
          backgroundColor: "var(--bg-canvas)",
          border: "1px solid var(--border-strong)",
          borderRadius: "8px",
        }}
        onClick={(event) => event.stopPropagation()}
      >
        {/* 顶部双模式切换栏 */}
        <div
          className="flex items-center justify-between gap-2 px-3.5 py-2.5"
          style={{
            backgroundColor: "var(--bg-sidebar)",
            borderBottom: "1px solid var(--border-subtle)",
          }}
        >
          <div className="flex items-center gap-1.5" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "search"}
              onClick={() => {
                setMode("search");
                setActiveIndex(0);
              }}
              className="rounded px-2.5 py-1 text-[12.5px] font-medium transition-colors duration-150"
              style={
                mode === "search"
                  ? {
                      backgroundColor: "var(--btn-primary-bg)",
                      color: "var(--btn-primary-text)",
                    }
                  : {
                      color: "var(--text-secondary)",
                    }
              }
            >
              检索
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === "ai"}
              onClick={() => setMode("ai")}
              className="rounded px-2.5 py-1 text-[12.5px] font-medium transition-colors duration-150"
              style={
                mode === "ai"
                  ? {
                      backgroundColor: "var(--btn-primary-bg)",
                      color: "var(--btn-primary-text)",
                    }
                  : {
                      color: "var(--text-secondary)",
                    }
              }
            >
              Ask AI
            </button>
          </div>

          <div className="font-meta flex items-center gap-2 text-[11px]">
            <span style={{ color: "var(--text-muted)" }}>
              <kbd
                className="rounded px-1 py-0.5"
                style={{
                  border: "1px solid var(--border-subtle)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                Tab
              </kbd>{" "}
              切换模式
            </span>
            <button
              type="button"
              onClick={closePalette}
              className="rounded px-1.5 py-0.5 transition-colors duration-150 hover:bg-[var(--bg-hover)]"
              style={{
                border: "1px solid var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
              aria-label="关闭命令面板"
            >
              ESC
            </button>
          </div>
        </div>

        {/* 模式 A：快速检索 */}
        {mode === "search" ? (
          <>
            <div
              className="flex items-center gap-2.5 px-4 py-3"
              style={{ borderBottom: "1px solid var(--border-subtle)" }}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ color: "var(--text-muted)" }}
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="检索文章、工程作品、技术标签或快捷命令..."
                className="w-full bg-transparent text-[14px] outline-none"
                style={{ color: "var(--text-primary)" }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setActiveIndex(0);
                  }}
                  className="font-meta text-[11px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  清空
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto py-1.5">
              {commandEntries.length > 0 ? (
                <ul role="listbox" aria-label="检索结果">
                  {commandEntries.map((entry, idx) => {
                    const isSelected = idx === safeActiveIndex;
                    return (
                      <li key={entry.id} role="option" aria-selected={isSelected}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => executeCommand(entry.action)}
                          className="flex w-full items-start justify-between gap-3 px-4 py-2.5 text-left transition-colors duration-150"
                          style={{
                            backgroundColor: isSelected
                              ? "var(--bg-hover)"
                              : "transparent",
                          }}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className="font-meta shrink-0 rounded px-1.5 py-0.5 text-[10.5px] leading-none"
                                style={
                                  entry.kind === "action"
                                    ? {
                                        backgroundColor: "var(--accent-soft)",
                                        color: "var(--accent)",
                                      }
                                    : {
                                        border: "1px solid var(--border-subtle)",
                                        color: "var(--text-secondary)",
                                      }
                                }
                              >
                                {entry.badge}
                              </span>
                              <span
                                className="truncate text-[13.5px] font-medium"
                                style={{
                                  color: isSelected
                                    ? "var(--accent)"
                                    : "var(--text-primary)",
                                }}
                              >
                                {entry.title}
                              </span>
                            </div>
                            <p
                              className="mt-1 truncate text-[12px]"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {entry.subtitle}
                            </p>
                          </div>

                          {entry.meta && (
                            <span
                              className="font-meta shrink-0 pt-0.5 text-[11px]"
                              style={{ color: "var(--text-muted)" }}
                            >
                              {entry.meta}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p
                  className="px-4 py-10 text-center text-[13.5px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  未找到直接匹配项，按 Tab 切换至 Ask AI 提问。
                </p>
              )}
            </div>

            <div
              className="font-meta flex items-center justify-between px-4 py-2 text-[11px]"
              style={{
                backgroundColor: "var(--bg-sidebar)",
                borderTop: "1px solid var(--border-subtle)",
                color: "var(--text-muted)",
              }}
            >
              <span>↑ / ↓ 选择 · Enter 执行</span>
              <span>{searchIndex.length} 篇已索引内容</span>
            </div>
          </>
        ) : (
          /* 模式 B：Ask AI 站内流式问答（区分模型模式与本地检索降级模式） */
          <div className="flex min-h-0 flex-1 flex-col">
            {(aiMode === "fallback" ||
              (aiMode === null && serviceMode === "fallback")) && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-[12px]"
                style={{
                  backgroundColor: "var(--bg-code)",
                  borderBottom: "1px solid var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <span>
                  当前处于<strong style={{ color: "var(--text-primary)" }}>本地检索模式</strong>
                  （未启用大模型总结），直接返回站内原文匹配片段与可点击引用，非 AI 生成内容。
                </span>
              </div>
            )}

            <form
              onSubmit={(event) => {
                event.preventDefault();
                void runAskAi(aiInput);
              }}
              className="flex items-center gap-2 px-4 py-3"
              style={{ borderBottom: "1px solid var(--border-subtle)" }}
            >
              <input
                ref={aiInputRef}
                type="text"
                value={aiInput}
                onChange={(event) => setAiInput(event.target.value)}
                disabled={aiStatus === "streaming"}
                placeholder={
                  (aiMode ?? serviceMode) === "fallback"
                    ? "输入关键词或问题，检索站内匹配片段与引用..."
                    : "输入问题，基于站内文章与作品复盘流式总结..."
                }
                className="w-full bg-transparent text-[14px] outline-none"
                style={{ color: "var(--text-primary)" }}
              />

              {aiStatus === "streaming" ? (
                <button
                  type="button"
                  onClick={stopGeneration}
                  className="btn-secondary shrink-0 rounded px-3 py-1.5 text-[12.5px] font-medium"
                >
                  {(aiMode ?? serviceMode) === "fallback" ? "停止输出" : "停止生成"}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!aiInput.trim()}
                  className="btn-primary shrink-0 rounded px-3 py-1.5 text-[12.5px] font-medium"
                >
                  {(aiMode ?? serviceMode) === "fallback" ? "检索" : "提问"}
                </button>
              )}
            </form>

            {/* 回答主区 */}
            <div className="flex-1 overflow-y-auto px-4 py-4">
              {aiStatus === "idle" && !answer ? (
                <div>
                  <p
                    className="font-meta text-[11px] tracking-[0.04em]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    RECOMMENDED QUESTIONS · 面试官高频提问
                  </p>
                  <div className="mt-2.5 space-y-2">
                    {PRESET_QUESTIONS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => void runAskAi(preset)}
                        className="flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-[13.5px] transition-colors duration-150 hover:bg-[var(--bg-hover)]"
                        style={{
                          border: "1px solid var(--border-subtle)",
                          color: "var(--text-primary)",
                        }}
                      >
                        <span>{preset}</span>
                        <svg
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          style={{ color: "var(--text-muted)" }}
                          aria-hidden="true"
                        >
                          <path d="M5 12h14" />
                          <path d="m12 5 7 7-7 7" />
                        </svg>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* 当前提问回显 */}
                  {lastPrompt && (
                    <div
                      className="flex items-baseline justify-between gap-2 pb-2.5"
                      style={{ borderBottom: "1px solid var(--border-subtle)" }}
                    >
                      <p
                        className="text-[13.5px] font-medium"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {lastPrompt}
                      </p>
                      {aiStatus !== "streaming" && (
                        <button
                          type="button"
                          onClick={() => {
                            setAnswer("");
                            setSources([]);
                            setHistory([]);
                            setLastPrompt("");
                            setErrorMessage(null);
                            setAiStatus("idle");
                            setAiMode(null);
                            setTtftMs(null);
                            setTotalMs(null);
                          }}
                          className="font-meta shrink-0 text-[11px] hover:underline"
                          style={{ color: "var(--text-muted)" }}
                        >
                          重置对话
                        </button>
                      )}
                    </div>
                  )}

                  {/* 错误或 429 限流提示 + 重试按钮 */}
                  {errorMessage && (
                    <div
                      role="alert"
                      className="flex flex-wrap items-center justify-between gap-3 rounded-md px-3 py-2.5 text-[13px]"
                      style={{
                        backgroundColor: "var(--bg-code)",
                        border: "1px solid var(--border-strong)",
                        color: "var(--text-primary)",
                      }}
                    >
                      <span>{errorMessage}</span>
                      {lastPrompt && (
                        <button
                          type="button"
                          onClick={() => void runAskAi(lastPrompt)}
                          className="btn-secondary rounded px-2.5 py-1 text-[12px]"
                        >
                          重试
                        </button>
                      )}
                    </div>
                  )}

                  {/* 实时流式回答或本地检索摘录正文（支持 [1]/[2] 可点击角标） */}
                  {answer ? (
                    <div className="space-y-2">
                      <p
                        className="font-meta text-[11px]"
                        style={{
                          color:
                            (aiMode ?? serviceMode) === "live"
                              ? "var(--accent)"
                              : "var(--text-muted)",
                        }}
                      >
                        {(aiMode ?? serviceMode) === "live"
                          ? "模型总结 · 基于站内引用"
                          : "本地检索摘录 · 非大模型生成"}
                      </p>
                      <div
                        className="whitespace-pre-wrap text-[14px] leading-[1.78]"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {renderCitedAnswer(answer)}
                      </div>
                    </div>
                  ) : aiStatus === "streaming" ? (
                    <p
                      className="font-meta text-[12.5px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {(aiMode ?? serviceMode) === "fallback"
                        ? "正在检索站内文档并整理匹配片段..."
                        : "正在检索站内文档并生成模型总结..."}
                    </p>
                  ) : null}

                  {/* 1px 分割的「引用来源」条 */}
                  {sources.length > 0 && (
                    <div
                      className="pt-3"
                      style={{ borderTop: "1px solid var(--border-subtle)" }}
                    >
                      <p
                        className="font-meta text-[11px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        引用来源 ({sources.length})
                      </p>
                      <ul className="mt-2 space-y-1.5">
                        {sources.map((src) => (
                          <li key={`${src.index}-${src.docId}`}>
                            <button
                              type="button"
                              onClick={() => navigateAndClose(src.url)}
                              className="flex w-full items-baseline justify-between gap-2 rounded px-2 py-1.5 text-left transition-colors duration-150 hover:bg-[var(--bg-hover)]"
                            >
                              <span className="flex min-w-0 items-baseline gap-2">
                                <span
                                  className="font-meta shrink-0 text-[11.5px]"
                                  style={{ color: "var(--accent)" }}
                                >
                                  [{src.index}]
                                </span>
                                <span
                                  className="truncate text-[13px]"
                                  style={{ color: "var(--text-primary)" }}
                                >
                                  {src.title}
                                </span>
                              </span>
                              <span
                                className="font-meta shrink-0 text-[11px]"
                                style={{ color: "var(--text-muted)" }}
                              >
                                {src.type === "article"
                                  ? "长文"
                                  : src.type === "project"
                                    ? "作品"
                                    : "动态"}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 底部等宽状态栏 */}
            <div
              className="font-meta flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-[11px]"
              style={{
                backgroundColor: "var(--bg-sidebar)",
                borderTop: "1px solid var(--border-subtle)",
                color: "var(--text-muted)",
              }}
            >
              <div className="flex items-center gap-2">
                <span
                  style={{
                    color:
                      (aiMode ?? serviceMode) === "live"
                        ? "var(--accent)"
                        : "var(--text-secondary)",
                  }}
                >
                  {aiMode === "live"
                    ? "LIVE · LLM"
                    : aiMode === "fallback"
                      ? "LOCAL FALLBACK · 本地检索"
                      : aiStatus === "streaming"
                        ? serviceMode === "fallback"
                          ? "LOCAL FALLBACK · 检索中"
                          : "STREAMING"
                        : aiStatus === "aborted"
                          ? "STOPPED"
                          : serviceMode === "fallback"
                            ? "LOCAL FALLBACK · 本地检索"
                            : serviceMode === "live"
                              ? "LIVE · READY"
                              : "READY"}
                </span>
                {aiModel && (
                  <>
                    <span>·</span>
                    <span>{aiModel}</span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-3">
                <span>TTFT: {ttftMs !== null ? `${ttftMs}ms` : "--"}</span>
                <span>TOTAL: {totalMs !== null ? `${totalMs}ms` : "--"}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
