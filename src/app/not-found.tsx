import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page-container">
      <div
        className="py-16"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <p
          className="font-meta text-[13px] font-medium tracking-[0.06em]"
          style={{ color: "var(--accent)" }}
        >
          404 · NOT FOUND
        </p>

        <h1 className="mt-3 text-[34px] leading-[1.18] sm:text-[42px]">
          页面不存在或已迁移
        </h1>

        <p
          className="mt-3 max-w-[48ch] text-[15px] leading-[1.75]"
          style={{ color: "var(--text-secondary)" }}
        >
          当前访问的路径未匹配到任何已发布文章、动态或工程复盘，可以从首页信息流或作品集重新进入。
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="btn-primary rounded-md px-4 py-2 text-[13.5px] font-medium"
          >
            返回首页
          </Link>
          <Link
            href="/projects"
            className="btn-secondary rounded-md px-4 py-2 text-[13.5px] font-medium"
          >
            查看作品集
          </Link>
        </div>
      </div>
    </div>
  );
}
