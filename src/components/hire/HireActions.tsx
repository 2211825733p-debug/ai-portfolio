"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface HireActionsProps {
  email: string;
  resumePath: string;
  /** 仅当 public/resume.pdf 真实存在时才渲染下载按钮，避免死链 404 */
  hasResumePdf: boolean;
}

async function copyEmailText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 回退至 textarea 复制
    }
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function HireActions({
  email,
  resumePath,
  hasResumePdf,
}: HireActionsProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopyEmail = useCallback(async () => {
    const ok = await copyEmailText(email);
    if (!ok) return;

    setCopied(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 1600);
  }, [email]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  return (
    <div className="no-print mt-6 flex flex-wrap items-center gap-2.5">
      {hasResumePdf ? (
        <a
          href={resumePath}
          download
          className="btn-primary inline-flex items-center gap-2 rounded-md px-4 py-2 text-[13.5px] font-medium"
        >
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
            <path d="M12 3v12" />
            <path d="m7 10 5 5 5-5" />
            <path d="M5 20h14" />
          </svg>
          <span>下载 PDF 简历</span>
        </a>
      ) : (
        <button
          type="button"
          onClick={handlePrint}
          className="btn-primary inline-flex items-center gap-2 rounded-md px-4 py-2 text-[13.5px] font-medium"
        >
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
            <path d="M6 9V3h12v6" />
            <rect x="4" y="9" width="16" height="9" rx="1.5" />
            <path d="M8 15h8v6H8z" />
          </svg>
          <span>打印 / 导出 A4 简历</span>
        </button>
      )}

      <button
        type="button"
        onClick={handleCopyEmail}
        className="btn-secondary inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-[13.5px] font-medium"
        style={
          copied
            ? {
                borderColor: "var(--accent)",
                color: "var(--accent)",
                backgroundColor: "var(--accent-soft)",
              }
            : undefined
        }
      >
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
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m4 7 8 6 8-6" />
        </svg>
        <span>{copied ? "已复制" : "复制邮箱"}</span>
      </button>

      {hasResumePdf && (
        <button
          type="button"
          onClick={handlePrint}
          className="btn-secondary inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-[13.5px] font-medium"
        >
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
            <path d="M6 9V3h12v6" />
            <rect x="4" y="9" width="16" height="9" rx="1.5" />
            <path d="M8 15h8v6H8z" />
          </svg>
          <span>打印 A4 简历</span>
        </button>
      )}
    </div>
  );
}
