/**
 * 发帖页面 - 创建新帖子
 *
 * 真正的 WYSIWYG（所见即所得）富文本编辑器，类似语雀：
 * 1. 紧凑头部：返回链接 + 标题
 * 2. 分类选择：内联 pill 按钮（非大卡片），轻量快捷
 * 3. 标题输入：无边框大字输入，聚焦内容本身
 * 4. 正文编辑区：contentEditable div，图片直接内联嵌入文字流中
 * 5. 格式工具栏：加粗 / 斜体 / 标题 / 列表 / 链接 / 图片 / 代码（document.execCommand）
 * 6. 底部工具栏：小尺寸按钮，字数统计纯文字
 *
 * 图片处理：粘贴或上传图片压缩后在光标位置插入 <img>，所见即所得；
 * 提交时取 contentEditable 的 innerHTML 直接存储为 HTML。
 *
 * 全部使用寻迹配色方案，不使用任何 emoji，图标均为内联 SVG。
 */

"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/layout/navbar";
import { useAuth } from "@/components/auth-context";

/* ────────────────────────────  SVG 图标  ──────────────────────────── */

const IconDiscussion = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

const IconShare = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
  </svg>
);

const IconQA = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

const IconNews = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2" />
    <path d="M18 14h-8M15 18h-5M10 6h8v4h-8V6z" />
  </svg>
);

const IconArrowLeft = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 12H5M12 19l-7-7 7-7" />
  </svg>
);

const IconSend = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
  </svg>
);

const IconLock = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const IconAlert = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <path d="M12 8v4M12 16h.01" />
  </svg>
);

const IconBold = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z" />
    <path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z" />
  </svg>
);

const IconItalic = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="19" y1="4" x2="10" y2="4" />
    <line x1="14" y1="20" x2="5" y2="20" />
    <line x1="15" y1="4" x2="9" y2="20" />
  </svg>
);

const IconHeading = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 12h8" />
    <path d="M6 4v16" />
    <path d="M14 4v16" />
  </svg>
);

const IconList = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="8" y1="6" x2="21" y2="6" />
    <line x1="8" y1="12" x2="21" y2="12" />
    <line x1="8" y1="18" x2="21" y2="18" />
    <line x1="3" y1="6" x2="3.01" y2="6" />
    <line x1="3" y1="12" x2="3.01" y2="12" />
    <line x1="3" y1="18" x2="3.01" y2="18" />
  </svg>
);

const IconLink = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
  </svg>
);

const IconImage = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <polyline points="21 15 16 10 5 21" />
  </svg>
);

const IconCode = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="16 18 22 12 16 6" />
    <polyline points="8 6 2 12 8 18" />
  </svg>
);

/* ────────────────────────────  常量配置  ──────────────────────────── */

/** 分类选项（带 SVG 图标组件） */
const CATEGORIES = [
  { value: "讨论", label: "讨论", Icon: IconDiscussion },
  { value: "分享", label: "分享", Icon: IconShare },
  { value: "问答", label: "问答", Icon: IconQA },
  { value: "资讯", label: "资讯", Icon: IconNews },
];

/** 标题最大字数 */
const TITLE_MAX = 100;
/** 内容最大字数（纯文本字数，不含 HTML 标签与 base64 数据） */
const CONTENT_MAX = 5000;

/* ────────────────────────────  辅助函数  ──────────────────────────── */

/**
 * 压缩图片到合理大小，避免 base64 过大撑爆内容字数限制
 * 通过 canvas 缩放（最长边不超过 maxDim）并重新编码为 data URL
 *
 * 注意：PNG 输出时 canvas 默认保留透明通道（toDataURL 对 PNG 忽略 quality 参数），
 * 因此 PNG 仅靠尺寸缩放压缩，质量参数只对 JPEG 生效。
 */
function compressImage(file: File, maxDim = 800, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("无法获取 canvas 上下文"));
          return;
        }
        // PNG 保留透明度：canvas 默认透明背景，直接绘制即可保留 alpha 通道；
        // 其余格式统一 JPEG 压缩以获得更小体积
        const isPng = file.type === "image/png";
        const mime = isPng ? "image/png" : "image/jpeg";
        if (!isPng) {
          // JPEG 不支持透明，先填充白底避免透明区域变黑
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL(mime, quality));
      };
      img.onerror = () => reject(new Error("图片加载失败"));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error("图片读取失败"));
    reader.readAsDataURL(file);
  });
}

/* ────────────────────────────  主组件  ──────────────────────────── */

/**
 * 发帖页面组件（WYSIWYG 富文本编辑器）
 */
export default function CreatePostPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("讨论");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // 编辑器状态：字数与空内容判定（用于占位符与提交校验）
  const [charCount, setCharCount] = useState(0);
  const [isEmpty, setIsEmpty] = useState(true);

  // 链接弹窗状态
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");

  // contentEditable 编辑器 ref（非受控，内容不通过 React state 管理）
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // 保存当前选区：图片上传 / 链接弹窗会令编辑器失焦，需在插入前恢复选区
  const savedSelection = useRef<Range | null>(null);

  /**
   * 根据编辑器 DOM 实时更新字数与空内容状态
   * 字数取 innerText（自动排除 HTML 标签与 base64 图片数据）
   */
  function updateEditorState() {
    const editor = editorRef.current;
    if (!editor) return;
    const text = editor.innerText || "";
    setCharCount(text.length);
    const hasText = text.replace(/[\s\u200b]/g, "").length > 0;
    const hasImg = editor.querySelectorAll("img").length > 0;
    setIsEmpty(!hasText && !hasImg);
  }

  /**
   * 保存当前编辑器内选区（用于失焦后恢复光标位置）
   */
  function saveSelection() {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (editorRef.current && editorRef.current.contains(range.commonAncestorContainer)) {
      savedSelection.current = range.cloneRange();
    }
  }

  /**
   * 在当前光标位置插入图片（data URL），图片以 <img> 内联嵌入正文
   * 若存在已保存选区（文件上传流程）则优先恢复，否则追加到末尾
   */
  function insertImage(dataUrl: string) {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const sel = window.getSelection();
    if (!sel) return;

    // 恢复保存的选区（图片按钮触发文件选择时编辑器会失焦）
    if (savedSelection.current) {
      sel.removeAllRanges();
      try {
        sel.addRange(savedSelection.current);
      } catch {
        /* 选区已失效，忽略 */
      }
      savedSelection.current = null;
    }

    let range: Range;
    if (sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
      range = sel.getRangeAt(0);
    } else {
      range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
    }
    range.deleteContents();

    const img = document.createElement("img");
    img.src = dataUrl;
    img.alt = "图片";
    // 插入图片后追加一个 <br>，便于在新行继续写作
    const br = document.createElement("br");
    const frag = document.createDocumentFragment();
    frag.appendChild(img);
    frag.appendChild(br);
    range.insertNode(frag);

    // 将光标移至图片之后
    const newRange = document.createRange();
    newRange.setStartAfter(br);
    newRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(newRange);

    updateEditorState();
  }

  /**
   * 执行 document.execCommand 格式化命令（加粗 / 斜体 / 列表等）
   */
  function execFormat(command: string, value?: string) {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    document.execCommand(command, false, value);
    updateEditorState();
  }

  /**
   * 切换标题：当前为 h2 则还原为段落，否则转为 h2
   */
  function toggleHeading() {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    let current = "";
    try {
      current = (document.queryCommandValue("formatBlock") || "").toLowerCase();
    } catch {
      /* 忽略 */
    }
    const isHeading = current === "h2" || current === "h1" || current === "h3";
    document.execCommand("formatBlock", false, isHeading ? "p" : "h2");
    updateEditorState();
  }

  /**
   * 切换行内代码：选中文本包裹 <code>，无选区则插入占位“代码”
   */
  function toggleCode() {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    const code = document.createElement("code");
    if (range.collapsed) {
      code.textContent = "代码";
      range.insertNode(code);
      const newRange = document.createRange();
      newRange.selectNodeContents(code);
      sel.removeAllRanges();
      sel.addRange(newRange);
    } else {
      const frag = range.extractContents();
      code.appendChild(frag);
      range.insertNode(code);
      const newRange = document.createRange();
      newRange.selectNodeContents(code);
      sel.removeAllRanges();
      sel.addRange(newRange);
    }
    updateEditorState();
  }

  /**
   * 打开链接弹窗（先保存选区，弹窗输入会令编辑器失焦）
   */
  function openLinkModal() {
    saveSelection();
    setLinkUrl("");
    setLinkModalOpen(true);
  }

  /**
   * 确认插入链接：选中文本包裹 <a>，无选区则插入以 URL 为文本的链接
   */
  function applyLink(url: string) {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const sel = window.getSelection();
    if (!sel) return;
    if (savedSelection.current) {
      sel.removeAllRanges();
      try {
        sel.addRange(savedSelection.current);
      } catch {
        /* 选区已失效，忽略 */
      }
      savedSelection.current = null;
    }
    if (sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);

    // 自动补全协议
    let normalized = url;
    if (!/^(https?:|mailto:|\/|#)/i.test(normalized)) {
      normalized = "https://" + normalized;
    }

    const a = document.createElement("a");
    a.href = normalized;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    if (range.collapsed) {
      a.textContent = normalized;
      range.insertNode(a);
      const newRange = document.createRange();
      newRange.setStartAfter(a);
      newRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(newRange);
    } else {
      const frag = range.extractContents();
      a.appendChild(frag);
      range.insertNode(a);
      const newRange = document.createRange();
      newRange.selectNodeContents(a);
      sel.removeAllRanges();
      sel.addRange(newRange);
    }
    updateEditorState();
  }

  function confirmLink() {
    const url = linkUrl.trim();
    setLinkModalOpen(false);
    if (!url) return;
    applyLink(url);
    setLinkUrl("");
  }

  /**
   * 提交发帖
   * 直接取 contentEditable 的 innerHTML 作为正文存储（HTML 格式）
   */
  async function handleSubmit() {
    setError("");

    if (!title.trim()) {
      setError("标题不能为空");
      return;
    }
    if (title.trim().length > TITLE_MAX) {
      setError("标题不能超过100字");
      return;
    }
    const editor = editorRef.current;
    const html = editor?.innerHTML ?? "";
    const text = editor?.innerText ?? "";
    const hasImg = (editor?.querySelectorAll("img").length ?? 0) > 0;
    if (!text.trim() && !hasImg) {
      setError("内容不能为空");
      return;
    }
    if (text.length > CONTENT_MAX) {
      setError("内容不能超过5000字");
      return;
    }
    if (submitting) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/community/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          content: html,
          category,
        }),
      });
      const json = await res.json();
      if (json.code === 200) {
        router.push(`/community/post/${json.data.id}`);
      } else {
        setError(json.error?.message ?? "发帖失败");
      }
    } catch {
      setError("网络错误，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  }

  /**
   * 处理粘贴事件：剪贴板含图片时，压缩后在光标位置插入 <img>
   * 非图片内容走浏览器默认行为
   */
  async function handlePaste(e: React.ClipboardEvent) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item || !item.type.startsWith("image/")) continue;
      e.preventDefault();
      // 保存粘贴位置选区，压缩完成（异步）后恢复
      saveSelection();
      const file = item.getAsFile();
      if (!file) continue;
      try {
        const dataUrl = await compressImage(file);
        insertImage(dataUrl);
      } catch {
        /* 压缩失败时静默忽略 */
      }
      break;
    }
  }

  /**
   * 处理图片工具栏按钮触发的文件选择
   * 支持多选，所选图片压缩后在光标位置依次插入
   */
  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files) return;
    (async () => {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) continue;
        try {
          const dataUrl = await compressImage(file);
          insertImage(dataUrl);
        } catch {
          /* 压缩失败时静默忽略 */
        }
      }
    })();
    // 重置 input，便于重复选择同一文件
    e.target.value = "";
  }

  /**
   * 处理编辑器内图片点击：选中后高亮，再次点击或按 Delete/Backspace 删除
   * 点击图片时自动清除其他图片的选中状态
   */
  function handleEditorClick(e: React.MouseEvent) {
    const target = e.target as HTMLElement;
    if (target.tagName === "IMG") {
      e.preventDefault();
      const editor = editorRef.current;
      if (!editor) return;
      // 清除其他图片的选中状态
      editor.querySelectorAll("img.xunji-img-selected").forEach((img) => {
        if (img !== target) img.classList.remove("xunji-img-selected");
      });
      // 切换当前图片的选中状态
      if (target.classList.contains("xunji-img-selected")) {
        // 已选中 → 删除
        target.remove();
        updateEditorState();
      } else {
        target.classList.add("xunji-img-selected");
      }
    } else {
      // 点击非图片区域时清除所有图片选中
      const editor = editorRef.current;
      if (editor) {
        editor.querySelectorAll("img.xunji-img-selected").forEach((img) => {
          img.classList.remove("xunji-img-selected");
        });
      }
    }
  }

  /**
   * 处理编辑器键盘事件：Delete/Backspace 删除选中的图片
   */
  function handleEditorKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Delete" || e.key === "Backspace") {
      const editor = editorRef.current;
      if (!editor) return;
      const selected = editor.querySelector("img.xunji-img-selected");
      if (selected) {
        e.preventDefault();
        selected.remove();
        updateEditorState();
      }
    }
  }

  // 认证加载中
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F9F5EF]">
        <Navbar />
        <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 lg:px-8">
          <div className="animate-pulse text-[#7A6E64]">加载中...</div>
        </div>
      </div>
    );
  }

  // 未登录提示
  if (!user) {
    return (
      <div className="min-h-screen bg-[#F9F5EF]">
        <Navbar />
        <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 lg:px-8">
          <div className="mb-4 flex justify-center text-[#7A6E64]">
            <IconLock />
          </div>
          <p className="mb-5 text-[#7A6E64]">请先登录后再发帖</p>
          <Link
            href="/login"
            prefetch
            className="inline-flex items-center gap-1.5 rounded-full bg-[#18120E] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#2A1F18]"
          >
            去登录
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F9F5EF]">
      <Navbar />

      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:px-8">
        {/* 紧凑头部：返回 + 标题 */}
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/community"
              prefetch
              className="flex items-center gap-1 text-sm text-[#7A6E64] transition hover:text-[#18120E]"
            >
              <IconArrowLeft />
              返回
            </Link>
            <span className="text-[#7A6E64]">/</span>
            <h1 className="font-serif text-lg font-bold text-[#18120E]">发布帖子</h1>
          </div>
        </div>

        {/* 表单卡片 */}
        <div className="rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-5 sm:p-6">
          {/* 单栏 WYSIWYG 编辑区 */}
          <div>
            {/* 分类选择 - 内联 pill 按钮 */}
            <div className="mb-5">
              <label className="mb-2 block text-xs font-medium text-[#7A6E64]">分类</label>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => {
                  const isSelected = category === cat.value;
                  return (
                    <button
                      key={cat.value}
                      type="button"
                      onClick={() => setCategory(cat.value)}
                      className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${
                        isSelected
                          ? "border-[#18120E] bg-[#18120E] text-white"
                          : "border-[rgba(24,18,14,0.12)] bg-white text-[#7A6E64] hover:border-[rgba(24,18,14,0.3)] hover:text-[#18120E]"
                      }`}
                    >
                      <cat.Icon />
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 标题输入 - 无边框，聚焦内容 */}
            <div className="mb-4">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={TITLE_MAX}
                placeholder="标题"
                className="w-full border-0 border-b border-transparent bg-transparent px-0 py-2 font-serif text-xl font-medium text-[#18120E] outline-none transition placeholder:text-[#7A6E64]/40 focus:border-[#C07B1A]"
              />
              <div className="mt-1 text-right text-xs text-[#7A6E64]">
                {title.length}/{TITLE_MAX}
              </div>
            </div>

            {/* WYSIWYG 编辑区 + 格式工具栏 */}
            <div className="mb-4">
              {/* 格式工具栏 */}
              <div className="mb-2 flex flex-wrap items-center gap-1 border-b border-[rgba(24,18,14,0.06)] pb-2">
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execFormat("bold")} title="加粗" className="flex items-center gap-1 rounded px-2 py-1 text-xs text-[#7A6E64] transition hover:bg-[rgba(24,18,14,0.04)] hover:text-[#18120E]">
                  <IconBold /> 加粗
                </button>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execFormat("italic")} title="斜体" className="flex items-center gap-1 rounded px-2 py-1 text-xs text-[#7A6E64] transition hover:bg-[rgba(24,18,14,0.04)] hover:text-[#18120E]">
                  <IconItalic /> 斜体
                </button>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={toggleHeading} title="标题" className="flex items-center gap-1 rounded px-2 py-1 text-xs text-[#7A6E64] transition hover:bg-[rgba(24,18,14,0.04)] hover:text-[#18120E]">
                  <IconHeading /> 标题
                </button>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => execFormat("insertUnorderedList")} title="列表" className="flex items-center gap-1 rounded px-2 py-1 text-xs text-[#7A6E64] transition hover:bg-[rgba(24,18,14,0.04)] hover:text-[#18120E]">
                  <IconList /> 列表
                </button>
                <button type="button" onMouseDown={(e) => { e.preventDefault(); saveSelection(); }} onClick={openLinkModal} title="链接" className="flex items-center gap-1 rounded px-2 py-1 text-xs text-[#7A6E64] transition hover:bg-[rgba(24,18,14,0.04)] hover:text-[#18120E]">
                  <IconLink /> 链接
                </button>
                <button type="button" onMouseDown={(e) => { e.preventDefault(); saveSelection(); }} onClick={() => fileInputRef.current?.click()} title="图片" className="flex items-center gap-1 rounded px-2 py-1 text-xs text-[#7A6E64] transition hover:bg-[rgba(24,18,14,0.04)] hover:text-[#18120E]">
                  <IconImage /> 图片
                </button>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={toggleCode} title="代码" className="flex items-center gap-1 rounded px-2 py-1 text-xs text-[#7A6E64] transition hover:bg-[rgba(24,18,14,0.04)] hover:text-[#18120E]">
                  <IconCode /> 代码
                </button>
              </div>
              <p className="mb-2 text-xs text-[#7A6E64]/60">
                所见即所得：图片直接嵌入正文，支持 PNG/JPEG 格式；点击图片选中后按 Delete 可删除
              </p>
              {/* 隐藏的文件选择 input，由“图片”工具栏按钮触发 */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileSelect}
                className="hidden"
              />
              {/* contentEditable 富文本编辑器（非受控） */}
              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                role="textbox"
                aria-multiline="true"
                aria-label="正文内容"
                data-empty={isEmpty ? "true" : "false"}
                data-placeholder="分享你的非遗故事与见解... 支持加粗、标题、列表等格式，可直接粘贴或上传图片"
                onInput={updateEditorState}
                onPaste={handlePaste}
                onClick={handleEditorClick}
                onKeyDown={handleEditorKeyDown}
                className="xunji-rich-text xunji-editor w-full resize-y border-0 bg-transparent px-0 py-2 text-[15px] leading-[1.8] text-[#3D352E] outline-none"
              />
              <div className="mt-1 text-right text-xs text-[#7A6E64]">
                {charCount}/{CONTENT_MAX}
              </div>
            </div>

            {/* 错误提示 */}
            {error && (
              <div className="mb-4 flex items-center gap-2 rounded-lg bg-[rgba(159,62,47,0.06)] px-3 py-2 text-sm text-[#9F3E2F]">
                <IconAlert />
                {error}
              </div>
            )}
          </div>

          {/* 底部工具栏 */}
          <div className="mt-4 space-y-3 border-t border-[rgba(24,18,14,0.06)] pt-4">
            <p className="text-center text-base text-[#3A2E24]">
              发布即表示同意
              <Link
                href="/community/guidelines"
                prefetch
                className="font-semibold text-[#18120E] underline decoration-[rgba(24,18,14,0.4)] underline-offset-2 transition hover:text-[#C07B1A] hover:decoration-[#C07B1A]"
              >
                《社区公约》
              </Link>
            </p>
            <div className="flex items-center justify-end gap-2">
              <Link
                href="/community"
                prefetch
                className="rounded-full px-3 py-1.5 text-sm text-[#7A6E64] transition hover:text-[#18120E]"
              >
                取消
              </Link>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="flex items-center gap-1.5 rounded-full bg-[#18120E] px-4 py-1.5 text-sm font-medium text-white transition hover:bg-[#2A1F18] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {submitting ? (
                  <>
                    <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" />
                      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                    发布中
                  </>
                ) : (
                  <>
                    <IconSend />
                    发布
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 链接插入弹窗（替代 window.prompt，避免运行时错误） */}
      {linkModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(24,18,14,0.4)] px-4"
          onClick={() => setLinkModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="mb-3 font-serif text-base font-bold text-[#18120E]">插入链接</h3>
            <input
              type="url"
              autoFocus
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  confirmLink();
                } else if (e.key === "Escape") {
                  setLinkModalOpen(false);
                }
              }}
              placeholder="https://example.com"
              className="mb-3 w-full rounded-lg border border-[rgba(24,18,14,0.12)] px-3 py-2 text-sm text-[#18120E] outline-none transition focus:border-[#C07B1A]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLinkModalOpen(false)}
                className="rounded-full px-3 py-1.5 text-sm text-[#7A6E64] transition hover:text-[#18120E]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={confirmLink}
                className="rounded-full bg-[#18120E] px-4 py-1.5 text-sm font-medium text-white transition hover:bg-[#2A1F18]"
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
