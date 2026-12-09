import type { Metadata } from "next";
import { Instrument_Serif, Inter, JetBrains_Mono } from "next/font/google";
import { AppShell } from "@/components/layout/AppShell";
import type { SearchIndexItem } from "@/components/search/CommandPalette";
import { siteConfig } from "@/config/site";
import {
  getAllArticles,
  getAllNoteSummaries,
  getAllProjects,
} from "@/lib/content";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
  display: "swap",
  // 减少首屏关键路径 preload 字体数量，按需加载等宽字体
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: siteConfig.title,
    template: `%s · ${siteConfig.name}`,
  },
  description: siteConfig.description,
  metadataBase: new URL(siteConfig.url),
  alternates: {
    canonical: "/",
    types: {
      "application/rss+xml": "/rss.xml",
    },
  },
  openGraph: {
    type: "website",
    locale: "zh_CN",
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: siteConfig.title,
    description: siteConfig.description,
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.title,
    description: siteConfig.description,
  },
};

const themeInitScript = `(function(){try{var s=localStorage.getItem('theme');var t=(s==='light'||s==='dark')?s:(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.setAttribute('data-theme',t);}catch(e){document.documentElement.setAttribute('data-theme','light');}})();`;

function buildClientSearchIndex(): SearchIndexItem[] {
  const articles = getAllArticles().map<SearchIndexItem>((article) => ({
    type: "article",
    title: article.title,
    url: `/articles/${article.slug}`,
    summary: article.description,
    tags: article.tags,
    meta: article.pubDate,
  }));

  const projects = getAllProjects().map<SearchIndexItem>((project) => ({
    type: "project",
    title: project.title,
    url: `/projects/${project.slug}`,
    summary: project.summary,
    tags: [project.category, ...project.stack],
    meta: `${project.year} · ${project.status}`,
  }));

  const notes = getAllNoteSummaries().map<SearchIndexItem>((note) => ({
    type: "note",
    title: note.title,
    url: `/#note-${note.slug}`,
    summary: note.summary,
    tags: note.tags,
    meta: note.pubDate.slice(0, 10),
  }));

  return [...articles, ...projects, ...notes];
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const searchIndex = buildClientSearchIndex();

  return (
    <html
      lang={siteConfig.locale}
      data-theme="light"
      suppressHydrationWarning
      className={`${inter.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <AppShell searchIndex={searchIndex}>{children}</AppShell>
      </body>
    </html>
  );
}
