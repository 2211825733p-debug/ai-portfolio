"use client";

import { useEffect, useRef } from "react";

interface ProseContentProps {
  html: string;
}

async function copyCodeText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 回退至隐藏 textarea 复制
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

function resolveCodeLanguage(pre: HTMLPreElement): string {
  const direct = pre.getAttribute("data-language")?.trim();
  if (direct) return direct;

  const codeEl = pre.querySelector("code");
  if (codeEl) {
    const match = codeEl.className.match(/language-([\w+-]+)/i);
    if (match?.[1]) return match[1];
  }

  return "text";
}

export function ProseContent({ html }: ProseContentProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const cleanups: Array<() => void> = [];
    const timers: number[] = [];

    // 1. 幂等包裹 GFM 表格，确保窄屏横向可滚动
    const tables = container.querySelectorAll("table");
    tables.forEach((table) => {
      if (table.closest(".table-scroll") || !table.parentNode) return;
      const wrapper = document.createElement("div");
      wrapper.className = "table-scroll";
      table.parentNode.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    });

    // 2. 幂等包裹所有 pre 代码块，注入 DeepSeek 风格顶栏与复制按钮
    const preBlocks = container.querySelectorAll("pre");
    preBlocks.forEach((pre) => {
      if (pre.dataset.enhanced === "true" || pre.closest(".code-block")) {
        return;
      }
      const parent = pre.parentNode;
      if (!parent) return;

      const lang = resolveCodeLanguage(pre);
      const wrapper = document.createElement("div");
      wrapper.className = "code-block";

      const header = document.createElement("div");
      header.className = "code-block-header";

      const langSpan = document.createElement("span");
      langSpan.className = "code-block-lang";
      langSpan.textContent = lang;

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "code-copy-btn no-print";
      copyBtn.textContent = "复制代码";
      copyBtn.setAttribute("aria-label", `复制 ${lang} 代码`);

      let resetTimer: number | null = null;
      const onCopy = async () => {
        const codeText = pre.querySelector("code")?.textContent ?? pre.textContent ?? "";
        const ok = await copyCodeText(codeText);
        if (!ok) return;

        copyBtn.textContent = "已复制";
        copyBtn.dataset.copied = "true";

        if (resetTimer !== null) {
          window.clearTimeout(resetTimer);
        }
        resetTimer = window.setTimeout(() => {
          copyBtn.textContent = "复制代码";
          delete copyBtn.dataset.copied;
          resetTimer = null;
        }, 1600);
        timers.push(resetTimer);
      };

      copyBtn.addEventListener("click", onCopy);
      cleanups.push(() => copyBtn.removeEventListener("click", onCopy));

      header.appendChild(langSpan);
      header.appendChild(copyBtn);

      pre.dataset.enhanced = "true";
      parent.insertBefore(wrapper, pre);
      wrapper.appendChild(header);
      wrapper.appendChild(pre);
    });

    return () => {
      cleanups.forEach((fn) => fn());
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [html]);

  return (
    <div
      ref={containerRef}
      className="prose"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
