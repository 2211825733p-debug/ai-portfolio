"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  CommandPalette,
  type SearchIndexItem,
} from "@/components/search/CommandPalette";
import { siteConfig } from "@/config/site";
import { Sidebar, type ThemeMode } from "./Sidebar";

interface AppShellProps {
  searchIndex: SearchIndexItem[];
  children: React.ReactNode;
}

function subscribeTheme(onStoreChange: () => void): () => void {
  if (typeof document === "undefined") {
    return () => {};
  }

  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  const onStorage = (event: StorageEvent) => {
    if (
      event.key === "theme" &&
      (event.newValue === "light" || event.newValue === "dark")
    ) {
      document.documentElement.setAttribute("data-theme", event.newValue);
    }
  };

  window.addEventListener("storage", onStorage);
  return () => {
    observer.disconnect();
    window.removeEventListener("storage", onStorage);
  };
}

function getThemeSnapshot(): ThemeMode {
  if (typeof document === "undefined") {
    return "light";
  }
  return document.documentElement.getAttribute("data-theme") === "dark"
    ? "dark"
    : "light";
}

function getServerThemeSnapshot(): ThemeMode {
  return "light";
}

export function AppShell({ searchIndex, children }: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  const toggleTheme = useCallback(() => {
    const current = getThemeSnapshot();
    const next: ThemeMode = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("theme", next);
    } catch {
      // 忽略隐私模式下 localStorage 写入受限
    }
  }, []);

  const openCommandPalette = useCallback(() => {
    setDrawerOpen(false);
    window.dispatchEvent(new CustomEvent("open-command-palette"));
  }, []);

  // 监听 ESC 关闭移动端抽屉
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && drawerOpen) {
        setDrawerOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  return (
    <div className="app-shell">
      {/* 键盘无障碍直达正文链接 */}
      <a href="#main-content" className="skip-link">
        跳至正文内容
      </a>

      {/* 桌面端 248px 固定左侧栏 */}
      <aside className="app-sidebar-desktop" aria-label="站点侧边栏">
        <Sidebar
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenCommandPalette={openCommandPalette}
        />
      </aside>

      {/* 移动端 (< 820px) 精简顶栏 */}
      <header className="app-mobile-header">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="sidebar-icon-btn"
            aria-label="打开导航抽屉"
            aria-expanded={drawerOpen}
            aria-controls="mobile-nav-drawer"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 7h16" />
              <path d="M4 12h16" />
              <path d="M4 17h16" />
            </svg>
          </button>

          <Link
            href="/"
            className="flex items-baseline gap-2"
            style={{ color: "var(--text-primary)" }}
          >
            <span className="text-[14.5px] font-semibold tracking-tight">
              {siteConfig.author.name}
            </span>
            <span
              className="font-meta text-[11px]"
              style={{ color: "var(--text-muted)" }}
            >
              {siteConfig.author.handle}
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={openCommandPalette}
            className="sidebar-icon-btn"
            aria-label="打开站内检索与 Ask AI"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </button>

          <Link
            href={siteConfig.hire.href}
            className="font-meta flex items-center gap-1.5 rounded px-2 py-1 text-[11px]"
            style={{
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent)",
            }}
          >
            <span
              className="inline-block h-[5px] w-[5px] rounded-full"
              style={{ backgroundColor: "var(--accent)" }}
              aria-hidden="true"
            />
            <span>{siteConfig.hire.status}</span>
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            className="sidebar-icon-btn"
            aria-label={theme === "dark" ? "切换至亮色主题" : "切换至暗色主题"}
          >
            {theme === "dark" ? (
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 3v2" />
                <path d="M12 19v2" />
                <path d="M3 12h2" />
                <path d="M19 12h2" />
              </svg>
            ) : (
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z" />
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* 移动端侧滑抽屉遮罩与面板 */}
      <div
        className="app-drawer-overlay"
        data-open={drawerOpen ? "true" : "false"}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside
        id="mobile-nav-drawer"
        className="app-drawer-panel"
        data-open={drawerOpen ? "true" : "false"}
        aria-label="移动端导航抽屉"
        aria-hidden={!drawerOpen}
      >
        <div
          className="flex h-[52px] items-center justify-between px-4"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <span
            className="font-meta text-[12px]"
            style={{ color: "var(--text-muted)" }}
          >
            NAVIGATION
          </span>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="sidebar-icon-btn"
            aria-label="关闭导航抽屉"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12" />
              <path d="M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="h-[calc(100%-52px)]">
          <Sidebar
            theme={theme}
            onToggleTheme={toggleTheme}
            onOpenCommandPalette={openCommandPalette}
            onNavigate={() => setDrawerOpen(false)}
          />
        </div>
      </aside>

      {/* 主舞台：由各页面自行选择单栏 700px 或宽屏 680+200 双栏容器 */}
      <main id="main-content" tabIndex={-1} className="app-main main-stage">
        <div className="main-stage-body">{children}</div>

        {/* 克制 1px 细线页脚（打印简历时自动隐藏） */}
        <footer className="site-footer no-print">
          <div className="font-meta flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[11.5px]">
            <span style={{ color: "var(--text-muted)" }}>
              © 2026 {siteConfig.author.name} · {siteConfig.author.handle}
            </span>
            <div
              className="flex flex-wrap items-center gap-x-4 gap-y-1"
              style={{ color: "var(--text-secondary)" }}
            >
              <Link
                href="/hire"
                className="transition-colors duration-150 hover:text-[var(--accent)]"
              >
                求职与简历
              </Link>
              <a
                href="/rss.xml"
                className="transition-colors duration-150 hover:text-[var(--accent)]"
              >
                RSS
              </a>
              <a
                href="/sitemap.xml"
                className="transition-colors duration-150 hover:text-[var(--accent)]"
              >
                Sitemap
              </a>
              <a
                href={siteConfig.author.github}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors duration-150 hover:text-[var(--accent)]"
              >
                GitHub
              </a>
            </div>
          </div>
        </footer>
      </main>

      {/* 全局 Cmd+K 检索与 Ask AI 面板 */}
      <CommandPalette
        searchIndex={searchIndex}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    </div>
  );
}
