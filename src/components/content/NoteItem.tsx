import { siteConfig } from "@/config/site";
import type { NoteItem as NoteData } from "@/lib/content";
import { CopyNoteLinkButton } from "./CopyNoteLinkButton";

interface NoteItemProps {
  note: NoteData;
}

export function NoteItem({ note }: NoteItemProps) {
  const authorInitial = siteConfig.author.name.slice(0, 1);

  return (
    <article
      id={`note-${note.slug}`}
      className="scroll-mt-20 py-5"
      style={{ borderBottom: "1px solid var(--border-subtle)" }}
    >
      <div className="flex items-start gap-3.5">
        {/* 左侧极简作者首字母细线圆标 */}
        <div
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-medium select-none"
          style={{
            border: "1px solid var(--border-strong)",
            backgroundColor: "var(--bg-sidebar)",
            color: "var(--text-primary)",
          }}
          aria-hidden="true"
        >
          {authorInitial}
        </div>

        {/* 右侧时间线正文 */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span
              className="text-[14px] font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              {siteConfig.author.name}
            </span>
            <span
              className="font-meta text-[12px]"
              style={{ color: "var(--text-muted)" }}
            >
              {siteConfig.author.handle}
            </span>
            <span style={{ color: "var(--border-strong)" }} aria-hidden="true">
              ·
            </span>
            <time
              dateTime={note.pubDate}
              className="font-meta text-[12px]"
              style={{ color: "var(--text-muted)" }}
            >
              {note.pubDate}
            </time>
          </div>

          <div
            className="note-body mt-2"
            dangerouslySetInnerHTML={{ __html: note.html }}
          />

          {note.quote && (
            <blockquote
              className="mt-3 py-0.5 pl-3.5 text-[13.5px] leading-[1.68]"
              style={{
                borderLeft: "2px solid var(--border-strong)",
                color: "var(--text-secondary)",
              }}
            >
              {note.quote}
            </blockquote>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {note.tags.map((tag) => (
                <span
                  key={tag}
                  className="font-meta text-[11.5px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  #{tag}
                </span>
              ))}
            </div>

            <CopyNoteLinkButton noteSlug={note.slug} />
          </div>
        </div>
      </div>
    </article>
  );
}
