"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { ArticleRow } from "@/components/content/ArticleRow";
import { NoteItem } from "@/components/content/NoteItem";
import type { ArticleMeta, NoteItem as NoteData } from "@/lib/content";

type FeedTab = "articles" | "notes";

interface HomeFeedProps {
  articles: ArticleMeta[];
  notes: NoteData[];
}

function readTabFromHash(): FeedTab {
  if (typeof window === "undefined") {
    return "articles";
  }
  const hash = window.location.hash.toLowerCase();
  if (hash === "#notes" || hash.startsWith("#note-")) {
    return "notes";
  }
  return "articles";
}

function subscribeHash(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener("hashchange", onStoreChange);
  window.addEventListener("popstate", onStoreChange);
  return () => {
    window.removeEventListener("hashchange", onStoreChange);
    window.removeEventListener("popstate", onStoreChange);
  };
}

function getServerTab(): FeedTab {
  return "articles";
}

export function HomeFeed({ articles, notes }: HomeFeedProps) {
  const activeTab = useSyncExternalStore(
    subscribeHash,
    readTabFromHash,
    getServerTab
  );

  // 若通过 #note-xxx 深链进入，切换到动态后定位对应锚点
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.startsWith("#note-")) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }, [activeTab]);

  const handleSelectTab = useCallback((nextTab: FeedTab) => {
    const nextHash = nextTab === "notes" ? "#notes" : "#articles";
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, "", nextHash);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  }, []);

  const countText =
    activeTab === "articles"
      ? `${articles.length} 篇长文`
      : `${notes.length} 条动态`;

  return (
    <div>
      {/* 顶部粘性双 Tab 栏 */}
      <div
        className="sticky z-20 -mx-3 flex items-center justify-between px-3 pt-4"
        style={{
          top: "var(--sticky-top)",
          backgroundColor: "var(--bg-sticky)",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <div
          role="tablist"
          aria-label="首页信息流切换"
          className="flex items-center gap-6"
        >
          <button
            type="button"
            role="tab"
            id="tab-articles"
            aria-selected={activeTab === "articles"}
            aria-controls="panel-articles"
            onClick={() => handleSelectTab("articles")}
            className="relative pb-3 text-[14.5px] transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] hover:text-[var(--text-primary)]"
            style={{
              color:
                activeTab === "articles"
                  ? "var(--text-primary)"
                  : "var(--text-secondary)",
              fontWeight: activeTab === "articles" ? 600 : 450,
            }}
          >
            <span>文章</span>
            {activeTab === "articles" && (
              <span
                className="absolute right-0 bottom-0 left-0 h-[2px]"
                style={{ backgroundColor: "var(--accent)" }}
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            role="tab"
            id="tab-notes"
            aria-selected={activeTab === "notes"}
            aria-controls="panel-notes"
            onClick={() => handleSelectTab("notes")}
            className="relative pb-3 text-[14.5px] transition-colors duration-150 [transition-timing-function:var(--ease-editorial)] hover:text-[var(--text-primary)]"
            style={{
              color:
                activeTab === "notes"
                  ? "var(--text-primary)"
                  : "var(--text-secondary)",
              fontWeight: activeTab === "notes" ? 600 : 450,
            }}
          >
            <span>动态</span>
            {activeTab === "notes" && (
              <span
                className="absolute right-0 bottom-0 left-0 h-[2px]"
                style={{ backgroundColor: "var(--accent)" }}
                aria-hidden="true"
              />
            )}
          </button>
        </div>

        <span
          className="font-meta pb-3 text-[12px]"
          style={{ color: "var(--text-muted)" }}
        >
          {countText}
        </span>
      </div>

      {/* 内容列表区 */}
      {activeTab === "articles" ? (
        <div
          role="tabpanel"
          id="panel-articles"
          aria-labelledby="tab-articles"
          className="pt-2"
        >
          {articles.length > 0 ? (
            articles.map((article) => (
              <ArticleRow key={article.slug} article={article} />
            ))
          ) : (
            <p
              className="py-12 text-[14px]"
              style={{ color: "var(--text-muted)" }}
            >
              暂无已发布文章。
            </p>
          )}
        </div>
      ) : (
        <div
          role="tabpanel"
          id="panel-notes"
          aria-labelledby="tab-notes"
          className="pt-1"
        >
          {notes.length > 0 ? (
            notes.map((note) => <NoteItem key={note.slug} note={note} />)
          ) : (
            <p
              className="py-12 text-[14px]"
              style={{ color: "var(--text-muted)" }}
            >
              暂无短动态记录。
            </p>
          )}
        </div>
      )}
    </div>
  );
}
