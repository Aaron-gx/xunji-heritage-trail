/**
 * 帖子详情页 - 展示帖子内容、点赞、评论、相关推荐
 *
 * 设计增强：
 * 1. 帖子标题区：分类标签（SVG 图标 + 文字）+ 精华/置顶标识
 * 2. 作者信息卡片更精致（首字母头像 + 时间 + 统计）
 * 3. 正文排版优化（段落间距、行距）
 * 4. 评论区样式优化（卡片式评论、嵌套回复）
 * 5. 相关推荐区域（SVG 图标）
 * 6. 响应式：移动端单栏，桌面端 max-w-4xl 居中
 *
 * 全部使用寻迹配色方案，不使用任何 emoji，图标均为内联 SVG。
 */

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Navbar from "@/components/layout/navbar";
import { useAuth } from "@/components/auth-context";
import Workshop3DPreview, { type Workshop3DPreviewHandle } from "@/components/community/workshop-3d-preview";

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
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 12H5M12 19l-7-7 7-7" />
  </svg>
);

const IconPin = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
    <path d="M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z" />
  </svg>
);

const IconStar = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z" />
  </svg>
);

const IconClock = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </svg>
);

const IconLike = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
  </svg>
);

const IconEye = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const IconComment = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

const IconBookmark = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
  </svg>
);

const IconSend = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
  </svg>
);

const IconMessageSquare = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

const IconFrown = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <path d="M16 16s-1.5-2-4-2-4 2-4 2" />
    <line x1="9" y1="9" x2="9.01" y2="9" />
    <line x1="15" y1="9" x2="15.01" y2="9" />
  </svg>
);

const IconReply = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="9 17 4 12 9 7" />
    <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
  </svg>
);

const IconClose = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);

const IconDownload = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

/* ────────────────────────────  中华文化装饰组件  ──────────────────────────── */
/* 配色：墨色 #18120E、琥珀 #C07B1A、宣纸 #F9F5EF、朱砂 #9F3E2F、青绿 #1A6B5A */

/**
 * 印章装饰（朱砂红方印）
 * 模拟传统印章效果，可显示单字，用于帖子标题区域点缀
 */
const SealDecor = ({ className = "", char = "寻" }: { className?: string; char?: string }) => (
  <svg
    className={className}
    width="36"
    height="36"
    viewBox="0 0 36 36"
    fill="none"
    aria-hidden="true"
  >
    <rect x="2" y="2" width="32" height="32" rx="2" fill="#9F3E2F" opacity="0.92" />
    <rect x="4.5" y="4.5" width="27" height="27" rx="1" fill="none" stroke="#F9F5EF" strokeWidth="1" opacity="0.6" />
    <text
      x="18"
      y="26"
      textAnchor="middle"
      fontSize="18"
      fontFamily="serif"
      fontWeight="700"
      fill="#F9F5EF"
    >
      {char}
    </text>
  </svg>
);

/**
 * 水墨山水装饰（InkMountain）
 * 模拟传统水墨画远山近水的意境，层叠渐变，用于页面底部装饰
 */
const InkMountain = ({ className = "" }: { className?: string }) => (
  <svg
    className={className}
    width="100%"
    height="90"
    viewBox="0 0 400 90"
    preserveAspectRatio="xMidYMid meet"
    fill="none"
    aria-hidden="true"
  >
    {/* 远山 */}
    <path
      d="M0 55 Q35 28 70 42 Q105 22 140 38 Q175 18 215 34 Q250 22 285 40 Q320 28 360 46 Q380 40 400 52 L400 90 L0 90 Z"
      fill="#18120E"
      opacity="0.06"
    />
    {/* 中山 */}
    <path
      d="M0 62 Q45 45 90 54 Q130 40 170 50 Q210 36 255 48 Q295 40 335 52 Q370 46 400 58 L400 90 L0 90 Z"
      fill="#18120E"
      opacity="0.1"
    />
    {/* 近山 */}
    <path
      d="M0 72 Q55 62 110 70 Q165 58 225 68 Q280 62 335 72 Q370 68 400 74 L400 90 L0 90 Z"
      fill="#18120E"
      opacity="0.16"
    />
    {/* 一叶扁舟 */}
    <path d="M275 70 L305 70 L298 74 L282 74 Z" fill="#18120E" opacity="0.28" />
    <line x1="290" y1="60" x2="290" y2="70" stroke="#18120E" strokeWidth="0.8" opacity="0.28" />
    {/* 远飞鸟 */}
    <path d="M60 25 Q65 22 70 25 Q75 22 80 25" stroke="#18120E" strokeWidth="0.8" fill="none" opacity="0.2" />
    <path d="M95 20 Q99 18 103 20 Q107 18 111 20" stroke="#18120E" strokeWidth="0.6" fill="none" opacity="0.15" />
  </svg>
);

/**
 * 文化装饰角标（CornerMark）
 * 用于推荐卡片右上角，回纹风格的 L 形角饰
 */
const CornerMark = ({ className = "" }: { className?: string }) => (
  <svg
    className={className}
    width="18"
    height="18"
    viewBox="0 0 18 18"
    fill="none"
    aria-hidden="true"
  >
    <path d="M1 17 L1 7 M1 17 L11 17" stroke="#C07B1A" strokeWidth="1" fill="none" strokeLinecap="round" />
    <path d="M1 13 L1 9 L5 9" stroke="#9F3E2F" strokeWidth="1" fill="none" strokeLinecap="round" />
  </svg>
);

/**
 * 卷轴杆装饰（ScrollRod）
 * 模拟古籍卷轴的横杆及两端轴头，用于评论输入框上下边
 */
const ScrollRod = ({ className = "" }: { className?: string }) => (
  <svg
    className={className}
    width="100%"
    height="8"
    viewBox="0 0 200 8"
    preserveAspectRatio="none"
    fill="none"
    aria-hidden="true"
  >
    <rect x="6" y="3" width="188" height="2" fill="#C07B1A" />
    <circle cx="4" cy="4" r="4" fill="#C07B1A" />
    <circle cx="196" cy="4" r="4" fill="#C07B1A" />
    <circle cx="4" cy="4" r="1.6" fill="#9F3E2F" opacity="0.7" />
    <circle cx="196" cy="4" r="1.6" fill="#9F3E2F" opacity="0.7" />
  </svg>
);

/* ────────────────────────────  类型定义  ──────────────────────────── */

/** 帖子详情类型 */
type PostDetail = {
  id: string;
  userId: string;
  title: string;
  content: string;
  category: string;
  views: number;
  likesCount: number;
  commentsCount: number;
  isPinned: boolean;
  isEssence: boolean;
  createdAt: string;
  updatedAt: string;
  workImageUrl: string | null;
  workType: string | null;
  workData: string | null;
  /** 工坊作品纹理 data URL（独立于 workData 存储，避免超过 work_data 的 100KB 限制） */
  workTextureUrl: string | null;
  author: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
};

/** 评论类型 */
type Comment = {
  id: string;
  postId: string;
  userId: string;
  content: string;
  parentId: string | null;
  createdAt: string;
  author: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
};

/** 评论树节点类型（递归嵌套） */
type CommentNode = Comment & { children: CommentNode[] };

/** 相关推荐帖子 */
type RelatedPost = {
  id: string;
  title: string;
  views: number;
  commentsCount: number;
  createdAt: string;
};

/* ────────────────────────────  常量配置  ──────────────────────────── */

/** 分类标签颜色映射（严格使用寻迹配色方案） */
const CATEGORY_COLORS: Record<string, string> = {
  讨论: "bg-[rgba(24,18,14,0.06)] text-[#7A6E64]",
  分享: "bg-[rgba(192,123,26,0.12)] text-[#C07B1A]",
  问答: "bg-[rgba(26,107,90,0.12)] text-[#1A6B5A]",
  资讯: "bg-[rgba(159,62,47,0.12)] text-[#9F3E2F]",
};

/** 分类图标映射 */
const CATEGORY_ICONS: Record<string, (props: { className?: string }) => JSX.Element> = {
  讨论: IconDiscussion,
  分享: IconShare,
  问答: IconQA,
  资讯: IconNews,
};

/** 头像背景色候选（寻迹配色） */
const AVATAR_COLORS = ["#C07B1A", "#1A6B5A", "#9F3E2F", "#8C5510", "#3D352E"];

/* ────────────────────────────  工具函数  ──────────────────────────── */

/**
 * 格式化时间为相对时间
 */
function formatTime(dateStr: string): string {
  const date = new Date(dateStr + (dateStr.includes("Z") ? "" : "Z"));
  const now = new Date();
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diff < 60) return "刚刚";
  if (diff < 3600) return `${Math.floor(diff / 60)}分钟前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}小时前`;
  if (diff < 2592000) return `${Math.floor(diff / 86400)}天前`;
  return date.toLocaleDateString("zh-CN");
}

/**
 * 根据显示名生成首字母头像样式（稳定的颜色映射）
 */
function getAvatarStyle(name: string): { char: string; color: string } {
  const char = (name?.trim()?.charAt(0) || "?").toUpperCase();
  let hash = 0;
  for (let i = 0; i < (name ?? "").length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const color = AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
  return { char, color };
}

/**
 * 首字母头像组件
 */
function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const { char, color } = getAvatarStyle(name);
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full font-serif font-semibold text-white"
      style={{ width: size, height: size, backgroundColor: color, fontSize: size * 0.4 }}
    >
      {char}
    </div>
  );
}

/* ────────────────────────────  正文渲染（HTML / Markdown 双模式）  ──────────────────────────── */

/**
 * 判断正文是否为 HTML 格式（新 WYSIWYG 编辑器产出的 innerHTML）
 * 旧帖子为 Markdown，不含块级 / 行内 HTML 标签
 */
function looksLikeHtml(content: string): boolean {
  return /<\/?(p|div|span|h[1-6]|ul|ol|li|blockquote|pre|img|a|strong|em|b|i|code|br|hr|table|figure|figcaption)\b/i.test(content);
}

/** 允许保留的安全标签白名单 */
const ALLOWED_TAGS = new Set([
  "p", "br", "b", "strong", "i", "em", "u", "s", "strike", "del",
  "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li",
  "a", "img", "code", "pre", "blockquote",
  "hr", "span", "div", "sub", "sup",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td",
  "figure", "figcaption",
]);

/** 需整节点移除（含子内容）的危险标签 */
const REMOVE_ENTIRELY = new Set([
  "script", "style", "noscript", "iframe", "object", "embed",
  "link", "meta", "base", "form", "input", "button", "textarea",
  "select", "option", "svg", "math", "template",
]);

/** 各标签允许的属性白名单（未列出标签不保留任何属性） */
const ALLOWED_ATTRS: Record<string, readonly string[]> = {
  a: ["href", "title", "target", "rel"],
  img: ["src", "alt", "title", "width", "height"],
  td: ["colspan", "rowspan"],
  th: ["colspan", "rowspan"],
};

/**
 * 白名单方式清洗 HTML，防止 XSS：
 * - 危险标签（script / iframe 等）整节点移除
 * - 非白名单标签剥离外层（保留子内容文本）
 * - 仅保留各标签白名单内属性；移除 on* 事件、javascript:/vbscript:/data:text/html 协议
 * 注：DOMParser 仅浏览器可用；SSR 阶段 post 尚未加载，不会调用本函数
 */
function sanitizeHtml(html: string): string {
  if (typeof window === "undefined") return "";
  const doc = new DOMParser().parseFromString(html, "text/html");

  function isAllowedAttr(tag: string, name: string): boolean {
    return ALLOWED_ATTRS[tag]?.includes(name) === true;
  }

  function cleanNode(node: Element) {
    const tag = node.tagName.toLowerCase();
    // 危险标签整节点移除（含子内容）
    if (REMOVE_ENTIRELY.has(tag)) {
      node.parentNode?.removeChild(node);
      return;
    }
    // 先递归清洗子元素
    const children = Array.from(node.children);
    for (const child of children) {
      cleanNode(child);
    }
    // 非白名单标签：剥离外层，保留已清洗的子内容
    if (!ALLOWED_TAGS.has(tag)) {
      const parent = node.parentNode;
      if (!parent) return;
      while (node.firstChild) {
        parent.insertBefore(node.firstChild, node);
      }
      parent.removeChild(node);
      return;
    }
    // 清洗属性
    const attrs = Array.from(node.attributes);
    for (const attr of attrs) {
      const name = attr.name.toLowerCase();
      const value = attr.value;
      if (name.startsWith("on") || !isAllowedAttr(tag, name)) {
        node.removeAttribute(attr.name);
        continue;
      }
      if (
        (name === "href" || name === "src") &&
        /^\s*(javascript|vbscript|data:text\/html):/i.test(value)
      ) {
        node.removeAttribute(attr.name);
      }
    }
  }

  const body = doc.body;
  Array.from(body.children).forEach(cleanNode);
  return body.innerHTML;
}

/* ────────────────────────────  主组件  ──────────────────────────── */

/**
 * 帖子详情页组件
 */
export default function PostDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const postId = params.id as string;

  const [post, setPost] = useState<PostDetail | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [related, setRelated] = useState<RelatedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // 点赞状态
  const [liked, setLiked] = useState(false);
  const [likeLoading, setLikeLoading] = useState(false);

  // 评论输入
  const [commentText, setCommentText] = useState("");
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  // 3D 预览组件 ref（用于触发截图下载）
  const previewRef = useRef<Workshop3DPreviewHandle>(null);

  /**
   * 加载帖子详情
   */
  const loadPost = useCallback(async () => {
    try {
      const res = await fetch(`/api/community/posts/${postId}`);
      const json = await res.json();
      if (json.code === 200) {
        setPost(json.data);
      } else {
        setError(json.error?.message ?? "帖子不存在");
      }
    } catch {
      setError("网络错误");
    }
  }, [postId]);

  /**
   * 加载评论列表
   */
  const loadComments = useCallback(async () => {
    try {
      const res = await fetch(`/api/community/posts/${postId}/comments`);
      const json = await res.json();
      if (json.code === 200) {
        setComments(json.data.items);
      }
    } catch {
      // 评论加载失败不阻塞页面
    }
  }, [postId]);

  /**
   * 加载相关推荐（同分类的其他帖子）
   */
  const loadRelated = useCallback(async (category: string) => {
    try {
      const res = await fetch(`/api/community/posts?category=${encodeURIComponent(category)}&pageSize=6`);
      const json = await res.json();
      if (json.code === 200) {
        // 排除当前帖子，取前 5 篇
        setRelated(
          json.data.items
            .filter((p: RelatedPost) => p.id !== postId)
            .slice(0, 5),
        );
      }
    } catch {
      // 相关推荐加载失败不阻塞页面
    }
  }, [postId]);

  // 初始加载
  useEffect(() => {
    async function init() {
      setLoading(true);
      await Promise.all([loadPost(), loadComments()]);
      setLoading(false);
    }
    init();
  }, [loadPost, loadComments]);

  // 帖子加载完成后获取相关推荐
  useEffect(() => {
    if (post?.category) {
      loadRelated(post.category);
    }
  }, [post?.category, loadRelated]);

  // 正文内容格式检测与清洗（HTML / Markdown 双模式）
  // 仅在 post 存在时计算；SSR 阶段 post 为 null，sanitizeHtml 内部亦有 window 守卫
  const contentIsHtml = useMemo(
    () => (post ? looksLikeHtml(post.content) : false),
    [post],
  );
  const sanitizedHtml = useMemo(() => {
    if (!post || !contentIsHtml) return "";
    return sanitizeHtml(post.content);
  }, [post, contentIsHtml]);

  /**
   * 点赞 / 取消点赞
   */
  async function handleLike() {
    if (!user) {
      router.push("/login");
      return;
    }
    if (likeLoading) return;

    setLikeLoading(true);
    // 乐观更新
    const prevLiked = liked;
    setLiked(!prevLiked);
    setPost((p) => (p ? { ...p, likesCount: p.likesCount + (prevLiked ? -1 : 1) } : p));

    try {
      const res = await fetch(`/api/community/posts/${postId}/like`, { method: "POST" });
      const json = await res.json();
      if (json.code === 200) {
        setLiked(json.data.liked);
        setPost((p) => (p ? { ...p, likesCount: json.data.likesCount } : p));
      } else {
        // 回滚
        setLiked(prevLiked);
        setPost((p) => (p ? { ...p, likesCount: p.likesCount + (prevLiked ? 1 : -1) } : p));
      }
    } catch {
      // 回滚
      setLiked(prevLiked);
      setPost((p) => (p ? { ...p, likesCount: p.likesCount + (prevLiked ? 1 : -1) } : p));
    } finally {
      setLikeLoading(false);
    }
  }

  /**
   * 提交评论
   */
  async function handleSubmitComment() {
    if (!user) {
      router.push("/login");
      return;
    }
    const text = commentText.trim();
    if (!text) return;
    if (commentSubmitting) return;

    setCommentSubmitting(true);
    try {
      const res = await fetch(`/api/community/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: text,
          parentId: replyTo?.id ?? undefined,
        }),
      });
      const json = await res.json();
      if (json.code === 200) {
        setComments((prev) => [...prev, json.data]);
        setCommentText("");
        setReplyTo(null);
        setPost((p) => (p ? { ...p, commentsCount: p.commentsCount + 1 } : p));
      } else {
        alert(json.error?.message ?? "评论失败");
      }
    } catch {
      alert("网络错误，请稍后重试");
    } finally {
      setCommentSubmitting(false);
    }
  }

  /**
   * 构建嵌套评论树
   * 将扁平评论列表按 parentId 组织为树形结构
   */
  function buildCommentTree(flatComments: Comment[]): CommentNode[] {
    const map = new Map<string, CommentNode>();
    const roots: CommentNode[] = [];

    // 第一遍：创建所有节点
    for (const c of flatComments) {
      map.set(c.id, { ...c, children: [] });
    }

    // 第二遍：建立父子关系
    for (const c of flatComments) {
      const node = map.get(c.id)!;
      if (c.parentId && map.has(c.parentId)) {
        map.get(c.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }

    return roots;
  }

  const commentTree = buildCommentTree(comments);

  /**
   * 渲染单条评论（递归）
   */
  function renderComment(comment: CommentNode, depth: number = 0) {
    return (
      <div key={comment.id} className={depth > 0 ? "ml-10 border-l border-[rgba(24,18,14,0.06)] pl-4" : "border-l-2 border-[rgba(192,123,26,0.25)] pl-4"}>
        <div className="py-4">
          {/* 评论作者信息 */}
          <div className="mb-2 flex items-center gap-2.5">
            <Avatar name={comment.author.displayName} size={32} />
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-medium text-[#18120E]">{comment.author.displayName}</span>
              <span className="text-xs text-[#7A6E64]">{formatTime(comment.createdAt)}</span>
            </div>
          </div>

          {/* 评论内容 */}
          <p className="mb-2 whitespace-pre-wrap pl-[42px] text-sm leading-relaxed text-[#3D352E]">
            {comment.content}
          </p>

          {/* 回复按钮 */}
          {user && (
            <button
              type="button"
              onClick={() => {
                setReplyTo(comment);
                setCommentText("");
              }}
              className="flex items-center gap-1 pl-[42px] text-xs text-[#7A6E64] transition hover:text-[#18120E]"
            >
              <IconReply />
              回复
            </button>
          )}
        </div>

        {/* 递归渲染子评论 */}
        {comment.children.length > 0 && (
          <div className="space-y-0">
            {comment.children.map((child) => renderComment(child, depth + 1))}
          </div>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F9F5EF]">
        <Navbar />
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="animate-pulse space-y-4">
            <div className="h-8 w-2/3 rounded bg-[rgba(24,18,14,0.06)]" />
            <div className="h-4 w-1/3 rounded bg-[rgba(24,18,14,0.04)]" />
            <div className="h-32 w-full rounded bg-[rgba(24,18,14,0.04)]" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="min-h-screen bg-[#F9F5EF]">
        <Navbar />
        <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 lg:px-8">
          <div className="mb-4 flex justify-center text-[#7A6E64]">
            <IconFrown />
          </div>
          <p className="mb-6 text-[#7A6E64]">{error || "帖子不存在"}</p>
          <Link
            href="/community"
            prefetch
            className="inline-flex items-center gap-2 rounded-full border border-[rgba(24,18,14,0.12)] bg-white px-6 py-2.5 text-sm text-[#18120E] transition hover:border-[#18120E]"
          >
            <IconArrowLeft />
            返回社区
          </Link>
        </div>
      </div>
    );
  }

  // 分类图标
  const CategoryIcon = CATEGORY_ICONS[post.category] ?? IconDiscussion;

  return (
    <div className="min-h-screen bg-[#F9F5EF]">
      <Navbar />

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        {/* 返回链接 */}
        <Link
          href="/community"
          prefetch
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-[#7A6E64] transition hover:text-[#18120E]"
        >
          <IconArrowLeft />
          返回社区
        </Link>

        {/* 帖子内容卡片 */}
        <article className="overflow-hidden rounded-2xl border border-[rgba(24,18,14,0.08)] bg-white">
          {/* 顶部装饰条：置顶/精华用琥珀色，普通用墨色 */}
          <div className={`h-1 ${post.isPinned || post.isEssence ? "bg-[#C07B1A]" : "bg-[#18120E]"}`} />

          <div className="p-6 sm:p-8">
            {/* 标签区：分类（SVG图标+文字）+ 精华 + 置顶 */}
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                  CATEGORY_COLORS[post.category] ?? "bg-[rgba(24,18,14,0.06)] text-[#7A6E64]"
                }`}
              >
                <CategoryIcon />
                {post.category}
              </span>
              {post.isPinned && (
                <span className="flex items-center gap-1 rounded-full bg-[rgba(192,123,26,0.12)] px-3 py-1 text-xs font-medium text-[#8C5510]">
                  <IconPin />
                  置顶
                </span>
              )}
              {post.isEssence && (
                <span className="flex items-center gap-1 rounded-full bg-[rgba(192,123,26,0.12)] px-3 py-1 text-xs font-medium text-[#C07B1A]">
                  <IconStar />
                  精华
                </span>
              )}
            </div>

            {/* 标题（配印章装饰） */}
            <div className="mb-6 flex items-start gap-3">
              <SealDecor className="mt-1 hidden shrink-0 sm:block" char="寻" />
              <h1 className="font-serif text-2xl font-bold leading-tight text-[#18120E] sm:text-3xl">
                {post.title}
              </h1>
            </div>

            {/* 作者信息卡片（更精致） */}
            <div className="mb-8 flex items-center justify-between gap-3 rounded-xl bg-[#F9F5EF] px-4 py-3">
              <div className="flex items-center gap-3">
                {/* 头像：圆形带印章边框效果 */}
                <div className="relative">
                  <div className="absolute -inset-1 rounded-full border border-[rgba(159,62,47,0.3)]" aria-hidden="true" />
                  <div className="absolute -inset-0.5 rounded-full border border-[rgba(192,123,26,0.4)]" aria-hidden="true" />
                  <Avatar name={post.author.displayName} size={44} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#18120E]">{post.author.displayName}</span>
                    <span className="rounded-sm bg-[rgba(159,62,47,0.1)] px-1.5 py-0.5 font-serif text-[10px] text-[#9F3E2F]">撰文</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[#7A6E64]">
                    <IconClock />
                    发布于 {formatTime(post.createdAt)}
                  </div>
                </div>
              </div>
              {/* 右侧统计 */}
              <div className="hidden items-center gap-4 text-xs text-[#7A6E64] sm:flex">
                <span className="flex items-center gap-1.5">
                  <IconEye />
                  {post.views}
                </span>
                <span className="flex items-center gap-1.5">
                  <IconComment />
                  {post.commentsCount}
                </span>
                <span className="flex items-center gap-1.5">
                  <IconLike />
                  {post.likesCount}
                </span>
              </div>
            </div>

            {/* 帖子正文（宣纸纹理背景 + 古籍版式竖线）
                新帖为 WYSIWYG 编辑器产出的 HTML，白名单清洗后渲染；
                旧帖为 Markdown，继续用 ReactMarkdown 渲染 */}
            <div
              className="relative mb-8 px-5 text-[16px] text-[#3D352E]"
              style={{
                backgroundImage:
                  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='0.025'/%3E%3C/svg%3E\")",
              }}
            >
              {/* 古籍版式竖线装饰 */}
              <div className="pointer-events-none absolute left-0 top-0 h-full w-px bg-[rgba(24,18,14,0.07)]" aria-hidden="true" />
              <div className="pointer-events-none absolute right-0 top-0 h-full w-px bg-[rgba(24,18,14,0.07)]" aria-hidden="true" />
              {contentIsHtml ? (
                <div
                  className="xunji-rich-text"
                  dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
                />
              ) : (
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    h1: ({ node, ...props }) => <h1 className="mb-4 mt-6 font-serif text-2xl font-bold text-[#18120E]" {...props} />,
                    h2: ({ node, ...props }) => <h2 className="mb-3 mt-5 font-serif text-xl font-bold text-[#18120E]" {...props} />,
                    h3: ({ node, ...props }) => <h3 className="mb-3 mt-4 font-serif text-lg font-bold text-[#18120E]" {...props} />,
                    p: ({ node, ...props }) => <p className="mb-4 leading-[1.9] text-[#3D352E]" {...props} />,
                    ul: ({ node, ...props }) => <ul className="mb-4 ml-5 list-disc space-y-1.5 text-[#3D352E]" {...props} />,
                    ol: ({ node, ...props }) => <ol className="mb-4 ml-5 list-decimal space-y-1.5 text-[#3D352E]" {...props} />,
                    li: ({ node, ...props }) => <li className="leading-[1.9]" {...props} />,
                    strong: ({ node, ...props }) => <strong className="font-bold text-[#18120E]" {...props} />,
                    em: ({ node, ...props }) => <em className="italic" {...props} />,
                    code: ({ node, className, children, ...props }) => {
                      const isInline = !className;
                      return isInline
                        ? <code className="rounded bg-[rgba(24,18,14,0.06)] px-1.5 py-0.5 text-sm text-[#9F3E2F]" {...props}>{children}</code>
                        : <pre className="mb-4 overflow-x-auto rounded-lg bg-[#18120E] p-4 text-white"><code className="text-sm" {...props}>{children}</code></pre>;
                    },
                    blockquote: ({ node, ...props }) => <blockquote className="mb-4 border-l-4 border-[#C07B1A] bg-[rgba(192,123,26,0.05)] py-1 pl-4 text-[#7A6E64]" {...props} />,
                    a: ({ node, ...props }) => <a className="text-[#C07B1A] underline hover:text-[#8C5510]" target="_blank" rel="noopener noreferrer" {...props} />,
                    img: ({ node, ...props }) => <img className="my-4 max-w-full rounded-lg" {...props} />,
                    table: ({ node, ...props }) => <div className="mb-4 overflow-x-auto"><table className="w-full border-collapse" {...props} /></div>,
                    th: ({ node, ...props }) => <th className="border border-[rgba(24,18,14,0.1)] bg-[rgba(24,18,14,0.03)] px-3 py-2 text-left font-bold text-[#18120E]" {...props} />,
                    td: ({ node, ...props }) => <td className="border border-[rgba(24,18,14,0.1)] px-3 py-2 text-[#3D352E]" {...props} />,
                    hr: ({ node, ...props }) => <hr className="my-6 border-[rgba(24,18,14,0.1)]" {...props} />,
                  }}
                >
                  {post.content}
                </ReactMarkdown>
              )}
            </div>

            {/* 工坊作品展示：有 3D 参数时显示交互预览，否则显示静态图片 */}
            {post.workType && post.workData ? (
              <div className="mb-8">
                {/* 3D 预览区域 */}
                <div className="mb-3 flex items-center gap-2">
                  <span className="flex items-center gap-1.5 rounded-full bg-[rgba(192,123,26,0.12)] px-3 py-1 text-xs font-medium text-[#C07B1A]">
                    工坊作品 · 3D 预览
                  </span>
                  <button
                    type="button"
                    onClick={() => previewRef.current?.download()}
                    className="flex items-center gap-1.5 rounded-full border border-[rgba(24,18,14,0.12)] px-3 py-1 text-xs font-medium text-[#7A6E64] transition hover:border-[#C07B1A] hover:text-[#C07B1A]"
                  >
                    <IconDownload />
                    下载截图
                  </button>
                  <span className="text-xs text-[#7A6E64]">拖动旋转 · 滚轮缩放</span>
                </div>
                <div className="h-[500px] overflow-hidden rounded-xl border border-[rgba(24,18,14,0.08)] bg-[#F9F5EF]">
                  <Workshop3DPreview
                    ref={previewRef}
                    workType={post.workType}
                    workData={post.workData}
                    workTextureUrl={post.workTextureUrl}
                  />
                </div>
                {/* 下方保留静态图片作为 fallback */}
                {post.workImageUrl && (
                  <div className="mt-4">
                    <div className="mb-2 text-xs text-[#7A6E64]">静态截图</div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={post.workImageUrl}
                      alt={post.title}
                      className="w-full rounded-xl border border-[rgba(24,18,14,0.08)]"
                    />
                  </div>
                )}
              </div>
            ) : post.workImageUrl ? (
              <div className="mb-8">
                <div className="mb-3 flex items-center gap-2">
                  <span className="flex items-center gap-1.5 rounded-full bg-[rgba(192,123,26,0.12)] px-3 py-1 text-xs font-medium text-[#C07B1A]">
                    工坊作品
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const link = document.createElement("a");
                      link.href = post.workImageUrl!;
                      link.download = `${post.title}.png`;
                      link.click();
                    }}
                    className="flex items-center gap-1.5 rounded-full border border-[rgba(24,18,14,0.12)] px-3 py-1 text-xs font-medium text-[#7A6E64] transition hover:border-[#C07B1A] hover:text-[#C07B1A]"
                  >
                    <IconDownload />
                    下载作品
                  </button>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={post.workImageUrl}
                  alt={post.title}
                  className="w-full rounded-xl border border-[rgba(24,18,14,0.08)]"
                />
              </div>
            ) : null}

            {/* 互动栏 */}
            <div className="flex flex-wrap items-center gap-3 border-t border-[rgba(24,18,14,0.06)] pt-6">
              {/* 点赞按钮 */}
              <button
                type="button"
                onClick={handleLike}
                disabled={likeLoading}
                className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition ${
                  liked
                    ? "bg-[#9F3E2F] text-white shadow-[0_4px_12px_rgba(159,62,47,0.2)]"
                    : "border border-[rgba(24,18,14,0.12)] text-[#7A6E64] hover:border-[#9F3E2F] hover:text-[#9F3E2F]"
                }`}
              >
                <IconLike className={liked ? "fill-current" : ""} />
                {post.likesCount} 点赞
              </button>

              {/* 浏览数 */}
              <span className="flex items-center gap-1.5 rounded-full bg-[rgba(24,18,14,0.04)] px-4 py-2.5 text-sm text-[#7A6E64]">
                <IconEye />
                {post.views} 浏览
              </span>

              {/* 评论数 */}
              <span className="flex items-center gap-1.5 rounded-full bg-[rgba(24,18,14,0.04)] px-4 py-2.5 text-sm text-[#7A6E64]">
                <IconComment />
                {post.commentsCount} 评论
              </span>
            </div>
          </div>
        </article>

        {/* 评论区 */}
        <section className="mt-8">
          <h2 className="mb-4 flex items-center gap-2 font-serif text-xl font-bold text-[#18120E]">
            评论
            <span className="rounded-full bg-[rgba(24,18,14,0.06)] px-2 py-0.5 text-sm font-normal text-[#7A6E64]">
              {post.commentsCount}
            </span>
          </h2>

          {/* 评论输入框（卷轴风格） */}
          <div className="mb-6 overflow-hidden rounded-2xl border border-[rgba(24,18,14,0.08)] bg-white">
            <ScrollRod className="block" />
            <div className="p-4">
            {replyTo && (
              <div className="mb-3 flex items-center justify-between rounded-lg bg-[rgba(192,123,26,0.06)] px-3 py-2 text-xs text-[#7A6E64]">
                <span>
                  回复 <span className="font-medium text-[#18120E]">{replyTo.author.displayName}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setReplyTo(null)}
                  className="flex items-center gap-1 text-[#7A6E64] transition hover:text-[#18120E]"
                >
                  <IconClose />
                  取消
                </button>
              </div>
            )}
            {user ? (
              <>
                <textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={replyTo ? `回复 ${replyTo.author.displayName}...` : "写下你的评论..."}
                  rows={3}
                  maxLength={1000}
                  className="w-full resize-none rounded-lg border border-[rgba(24,18,14,0.08)] bg-[#F9F5EF] px-4 py-3 text-sm text-[#18120E] outline-none transition focus:border-[#18120E] focus:bg-white"
                />
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs text-[#7A6E64]">{commentText.length}/1000</span>
                  <button
                    type="button"
                    onClick={handleSubmitComment}
                    disabled={!commentText.trim() || commentSubmitting}
                    className="flex items-center gap-2 rounded-full bg-[#18120E] px-5 py-2 text-sm font-medium text-white transition hover:bg-[#2A1F18] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <IconSend />
                    {commentSubmitting ? "发送中..." : "发表评论"}
                  </button>
                </div>
              </>
            ) : (
              <div className="py-6 text-center text-sm text-[#7A6E64]">
                <Link href="/login" prefetch className="font-medium text-[#18120E] underline">
                  登录
                </Link>
                后参与评论
              </div>
            )}
            </div>
            <ScrollRod className="block" />
          </div>

          {/* 评论列表 */}
          {comments.length === 0 ? (
            <div className="rounded-2xl border border-[rgba(24,18,14,0.08)] bg-white p-12 text-center">
              <div className="mb-3 flex justify-center text-[#7A6E64]">
                <IconMessageSquare />
              </div>
              <p className="text-sm text-[#7A6E64]">还没有评论，快来抢沙发吧</p>
            </div>
          ) : (
            <div className="divide-y divide-[rgba(24,18,14,0.06)] rounded-2xl border border-[rgba(24,18,14,0.08)] bg-white px-6">
              {commentTree.map((comment) => renderComment(comment))}
            </div>
          )}
        </section>

        {/* 相关推荐 */}
        {related.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-4 flex items-center gap-2 font-serif text-xl font-bold text-[#18120E]">
              <IconBookmark className="text-[#C07B1A]" />
              延展阅读
            </h2>
            <div className="rounded-2xl border border-[rgba(24,18,14,0.08)] bg-white p-2">
              {related.map((item) => (
                <Link
                  key={item.id}
                  href={`/community/post/${item.id}`}
                  prefetch
                  className="group relative flex items-center justify-between gap-3 rounded-xl px-4 py-3 transition hover:bg-[rgba(24,18,14,0.03)]"
                >
                  {/* 文化装饰角标 */}
                  <CornerMark className="absolute right-2 top-2 opacity-0 transition group-hover:opacity-100" />
                  <span className="line-clamp-1 flex-1 text-sm text-[#3D352E] transition group-hover:text-[#18120E]">
                    {item.title}
                  </span>
                  <span className="flex shrink-0 items-center gap-3 text-xs text-[#7A6E64]">
                    <span className="flex items-center gap-1">
                      <IconComment className="h-3 w-3" />
                      {item.commentsCount}
                    </span>
                    <span className="flex items-center gap-1">
                      <IconEye className="h-3 w-3" />
                      {item.views}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 底部装饰：承古传今分隔线 + 水墨山水 */}
        <div className="mt-10 text-center">
          <div className="mb-4 flex items-center justify-center gap-3">
            <span className="h-px w-16 bg-[rgba(24,18,14,0.15)]" aria-hidden="true" />
            <span className="font-serif text-sm tracking-[0.3em] text-[#7A6E64]">承古传今</span>
            <span className="h-px w-16 bg-[rgba(24,18,14,0.15)]" aria-hidden="true" />
          </div>
          <InkMountain className="mx-auto max-w-md" />
        </div>
      </div>
    </div>
  );
}
