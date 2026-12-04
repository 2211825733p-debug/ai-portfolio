import { HomeFeed } from "@/components/home/HomeFeed";
import { getAllArticles, getAllNotes } from "@/lib/content";

export default async function HomePage() {
  const articles = getAllArticles();
  const notes = await getAllNotes();

  return (
    <div className="page-container-feed">
      <HomeFeed articles={articles} notes={notes} />
    </div>
  );
}
