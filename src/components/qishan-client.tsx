"use client";

import { useEffect, useRef } from "react";

/**
 * 漆扇工坊客户端组件
 * 功能：加载 /qishan/index.html 并直接渲染到 DOM，替代 iframe 方案
 * 设计说明：
 *   - HTML 文件包含完整的 Canvas 水拓模拟和装饰系统
 *   - fetch 获取 HTML 后提取 body 内容、style、script 分别注入
 *   - script 注入到 document.head 确保全局函数可访问
 *   - 所有 vanilla JS（getElementById、onclick 等）正常工作
 *   - 使用 MutationObserver 监听 body 样式变化，防止工坊脚本覆盖页面布局
 */
export default function QishanClient() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    const injectedEls: HTMLElement[] = [];

    // 记录工坊注入前的 body 原始样式，用于后续还原
    const origBodyStyle = {
      cssText: document.body.style.cssText,
      className: document.body.className,
    };

    // MutationObserver：监听 body 内联样式变化，阻止工坊脚本修改布局
    const bodyObserver = new MutationObserver(() => {
      if (document.body.style.overflow === "hidden") document.body.style.overflow = "";
      if (document.body.style.height === "100vh") document.body.style.height = "";
      if (document.body.style.position === "fixed") document.body.style.position = "";
    });
    bodyObserver.observe(document.body, { attributes: true, attributeFilter: ["style", "class"] });

    async function load() {
      try {
        const res = await fetch("/qishan/index.html");
        if (!res.ok || cancelled) return;
        const html = await res.text();
        if (cancelled) return;

        // 提取 <style> 标签内容，剥离 body/html 全局规则后注入
        const styleMatches = html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi) || [];
        for (const tag of styleMatches) {
          let content = tag.replace(/<\/?style[^>]*>/gi, "");
          // 逐规则拆分，移除会破坏 Next.js 页面布局的 body/html 规则
          content = content.replace(/(^|[^\\])\}\s*/g, "$1}\n").split("\n").filter((rule) => {
            const trimmed = rule.trim();
            if (!trimmed || trimmed === "}" || trimmed === "{") return true;
            // 跳过 @media 等 at-rule 的开头（保留其内容）
            if (trimmed.startsWith("@")) return true;
            // 跳过纯 CSS 变量声明
            if (trimmed.startsWith("--")) return true;
            // 移除 body 或 html 选择器的规则
            if (/^\s*(html|body)\s*[\{,]/.test(trimmed)) return false;
            if (/^\s*(html|body)\s*,/.test(trimmed)) return false;
            if (/,\s*(html|body)\s*[\{]/.test(trimmed)) return false;
            return true;
          }).join("\n");
          const style = document.createElement("style");
          style.textContent = content;
          document.head.appendChild(style);
          injectedEls.push(style);
        }

        // 提取 <body> 内部内容，注入到容器 div
        const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
        if (bodyMatch && containerRef.current) {
          containerRef.current.innerHTML = bodyMatch[1];
        }

        // 隐藏工坊自带顶栏（保留 DOM 供 JS 步骤进度更新）
        if (containerRef.current) {
          const topbar = containerRef.current.querySelector(".topbar") as HTMLElement | null;
          if (topbar) topbar.style.display = "none";
          // 顶栏隐藏后：高度改为 100% 适配容器，去掉顶栏预留的 padding-top
          const fixStyle = document.createElement("style");
          fixStyle.textContent = ".step-page { height: 100% !important; padding-top: 0 !important; }";
          document.head.appendChild(fixStyle);
          injectedEls.push(fixStyle);
        }

        // 提取 <script> 标签内容并注入到 document.head
        // 检查是否已注入过（Strict Mode 下 effect 会执行两次）
        if (!document.getElementById("qishan-workshop-script")) {
          const scriptMatches = html.match(/<script[^>]*>([\s\S]*?)<\/script>/gi) || [];
          for (const tag of scriptMatches) {
            if (tag.includes("src=")) continue;
            let content = tag.replace(/<\/?script[^>]*>/gi, "");
            // 扫描所有 function 声明，注入后将它们绑定到 window 供 onclick 使用
            const fnNames = [...content.matchAll(/\bfunction\s+([a-zA-Z_$][\w$]*)\s*\(/g)].map((m) => m[1]);
            const bindings = fnNames.map((n) => `window.${n}=${n};`).join("");
            content = `(function(){${content}${bindings}})();`;
            const script = document.createElement("script");
            script.id = "qishan-workshop-script";
            script.textContent = content;
            document.head.appendChild(script);
            injectedEls.push(script);
          }
        }
      } catch {
        // 加载失败静默处理
      }
    }

    load();

    return () => {
      cancelled = true;
      bodyObserver.disconnect();
      // 还原 body 原始样式
      document.body.style.cssText = origBodyStyle.cssText;
      document.body.className = origBodyStyle.className;
      // 清理注入的 style 和 script
      for (const el of injectedEls) el.remove();
    };
  }, []);

  return <div ref={containerRef} className="h-full w-full" />;
}
