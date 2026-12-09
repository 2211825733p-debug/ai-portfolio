export interface NavItem {
  label: string;
  href: string;
  icon: "feed" | "projects" | "archive" | "about";
}

export interface SiteConfig {
  name: string;
  title: string;
  description: string;
  url: string;
  locale: string;
  author: {
    name: string;
    handle: string;
    role: string;
    bio: string;
    email: string;
    github: string;
    githubUsername: string;
  };
  hire: {
    targetRole: string;
    status: "Open" | "Closed";
    cities: readonly string[];
    availability: string;
    resumePath: string;
    href: string;
  };
  navigation: readonly NavItem[];
}

const resolvedSiteUrl = (
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000")
).replace(/\/+$/, "");

export const siteConfig: SiteConfig = {
  name: "林深 · AI Full-Stack",
  title: "林深 — AI 全栈开发与 AI 应用工程笔记",
  description:
    "AI 全栈开发工程师个人站：记录 FastAPI、LangGraph、ChromaDB RAG、MySQL 并发治理、Next.js / Vue 3、SSE 流式交互与分布式限流的真实工程实践。",
  url: resolvedSiteUrl,
  locale: "zh-CN",
  author: {
    name: "林深",
    handle: "@linshen_dev",
    role: "AI 全栈开发工程师",
    bio: "聚焦 Python / FastAPI、LangGraph Agent 安全门控、ChromaDB RAG、Next.js / Vue 3 与 SSE 流式交互的全栈工程落地。",
    email: "2211825733p-debug@users.noreply.github.com",
    github: "https://github.com/2211825733p-debug",
    githubUsername: "2211825733p-debug",
  },
  hire: {
    targetRole: "AI 全栈开发工程师 / AI 应用开发工程师",
    status: "Open",
    cities: ["上海", "杭州", "北京", "远程"],
    availability: "随时到岗",
    resumePath: "/resume.pdf",
    href: "/hire",
  },
  navigation: [
    {
      label: "首页信息流",
      href: "/",
      icon: "feed",
    },
    {
      label: "作品集",
      href: "/projects",
      icon: "projects",
    },
    {
      label: "时间归档",
      href: "/archive",
      icon: "archive",
    },
    {
      label: "关于",
      href: "/about",
      icon: "about",
    },
  ],
} as const;
