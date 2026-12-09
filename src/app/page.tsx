import { HomeFeed } from "@/components/home/HomeFeed";
import { siteConfig } from "@/config/site";
import { getAllArticles, getAllNotes } from "@/lib/content";

export default async function HomePage() {
  const articles = getAllArticles();
  const notes = await getAllNotes();

  return (
    <div className="page-container-feed">
      {/* 供屏幕阅读器与无障碍大纲识别的首页唯一一级主标题，视觉上保持顶部 Tab 极简 */}
      <h1 className="sr-only">{siteConfig.title}</h1>
      <HomeFeed articles={articles} notes={notes} />
    </div>
  );
}
