"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { siteConfig, type NavItem } from "@/config/site";

export type ThemeMode = "light" | "dark";

const subscribeNoop = () => () => {};

/**
 * 按客户端运行平台返回对应快捷键标签（macOS/iOS 显示 ⌘K，Windows/Linux 显示 Ctrl+K）
 */
function getShortcutSnapshot(): string {
  if (typeof navigator === "undefined") {
    return "Ctrl+K";
  }
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } })
      .userAgentData?.platform ||
    navigator.platform ||
    navigator.userAgent;
  return /mac|iphone|ipad|ipod/i.test(platform) ? "⌘K" : "Ctrl+K";
}

function getServerShortcutSnapshot(): string {
  return "Ctrl+K";
}

interface SidebarProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenCommandPalette: () => void;
  onNavigate?: () => void;
}

function NavIcon({ icon }: { icon: NavItem["icon"] }) {
  switch (icon) {
    case "feed":
      return (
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
          <path d="M4 6h16" />
          <path d="M4 12h12" />
          <path d="M4 18h16" />
        </svg>
      );
    case "projects":
      return (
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
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 10h18" />
          <path d="M9 10v10" />
        </svg>
      );
    case "archive":
      return (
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
          <path d="M4 6h16v4H4z" />
          <path d="M6 10v9h12v-9" />
          <path d="M10 14h4" />
        </svg>
      );
    case "about":
      return (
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
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 19.5c1.5-3.2 4-4.5 7-4.5s5.5 1.3 7 4.5" />
        </svg>
      );
  }
}

export function Sidebar({
  theme,
  onToggleTheme,
  onOpenCommandPalette,
  onNavigate,
}: SidebarProps) {
  const pathname = usePathname();
  const shortcutLabel = useSyncExternalStore(
    subscribeNoop,
    getShortcutSnapshot,
    getServerShortcutSnapshot
  );

  const isRouteActive = (href: string) => {
    if (href === "/") {
      return pathname === "/";
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const hireActive = isRouteActive(siteConfig.hire.href);

  return (
    <div className="flex h-full flex-col justify-between px-4 py-5 select-none">
      <div>
        {/* 作者身份区 */}
        <div
          className="pb-4"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <Link
            href="/"
            onClick={onNavigate}
            className="block rounded-md px-2 py-1 ui-transition hover:bg-[var(--bg-hover)]"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span
                className="text-[15px] font-semibold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                {siteConfig.author.name}
              </span>
              <span
                className="font-meta text-[11px]"
                style={{ color: "var(--text-muted)" }}
              >
                {siteConfig.author.handle}
              </span>
            </div>
            <p
              className="mt-1 text-[12.5px] leading-[1.5]"
              style={{ color: "var(--text-secondary)" }}
            >
              {siteConfig.author.role}
            </p>
          </Link>
        </div>

        {/* 主导航（4 项） */}
        <nav aria-label="主导航" className="mt-4 space-y-1">
          {siteConfig.navigation.map((item) => {
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                data-active={active ? "true" : "false"}
                aria-current={active ? "page" : undefined}
                className="nav-row"
              >
                <NavIcon icon={item.icon} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* 1px 细线独立分隔的「求职 /hire」入口 */}
        <div
          className="mt-4 pt-4"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <Link
            href={siteConfig.hire.href}
            onClick={onNavigate}
            data-active={hireActive ? "true" : "false"}
            aria-current={hireActive ? "page" : undefined}
            className="nav-row justify-between"
          >
            <span className="flex items-center gap-2.5">
              {/* 静止强调蓝小圆点（严格禁止呼吸/闪烁动效） */}
              <span
                className="inline-block h-[6px] w-[6px] shrink-0 rounded-full"
                style={{ backgroundColor: "var(--accent)" }}
                aria-hidden="true"
              />
              <span>求职</span>
            </span>
            <span
              className="font-meta rounded px-1.5 py-0.5 text-[11px] leading-none"
              style={{
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent)",
              }}
            >
              {siteConfig.hire.status}
            </span>
          </Link>
        </div>
      </div>

      {/* 底部工具区：⌘K 预留触发按钮、亮暗切换与外链 */}
      <div
        className="pt-4"
        style={{ borderTop: "1px solid var(--border-subtle)" }}
      >
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[12.5px] ui-transition hover:bg-[var(--bg-hover)]"
          style={{
            border: "1px solid var(--border-subtle)",
            color: "var(--text-secondary)",
          }}
          aria-label="打开全局检索与 Ask AI 命令面板"
        >
          <span className="flex items-center gap-2">
            <svg
              width="14"
              height="14"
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
            <span>快速跳转 / Ask AI</span>
          </span>
          <kbd
            className="font-meta rounded px-1.5 py-0.5 text-[11px] leading-none"
            style={{
              backgroundColor: "var(--bg-canvas)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-muted)",
            }}
          >
            {shortcutLabel}
          </kbd>
        </button>

        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-center gap-1">
            <a
              href={siteConfig.author.github}
              target="_blank"
              rel="noopener noreferrer"
              className="sidebar-icon-btn"
              aria-label="GitHub 主页"
              title="GitHub"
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
                aria-hidden="true"
              >
                <path d="M9 19c-4.5 1.5-4.5-2.5-6-3m12 6v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V22" />
              </svg>
            </a>

            <a
              href={`mailto:${siteConfig.author.email}`}
              className="sidebar-icon-btn"
              aria-label="发送邮件"
              title={siteConfig.author.email}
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
                aria-hidden="true"
              >
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m4 7 8 6 8-6" />
              </svg>
            </a>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="sidebar-icon-btn gap-1.5 text-[12px]"
            aria-label={theme === "dark" ? "切换至亮色主题" : "切换至暗色主题"}
            title={theme === "dark" ? "切换至亮色主题" : "切换至暗色主题"}
          >
            {theme === "dark" ? (
              <svg
                width="15"
                height="15"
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
                <path d="M4.93 4.93l1.41 1.41" />
                <path d="M17.66 17.66l1.41 1.41" />
                <path d="M3 12h2" />
                <path d="M19 12h2" />
                <path d="M4.93 19.07l1.41-1.41" />
                <path d="M17.66 6.34l1.41-1.41" />
              </svg>
            ) : (
              <svg
                width="15"
                height="15"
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
            <span className="font-meta text-[11px]">
              {theme === "dark" ? "Dark" : "Light"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
