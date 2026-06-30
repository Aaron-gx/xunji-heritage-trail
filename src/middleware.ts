/**
 * Next.js 中间件（已精简）
 *
 * 安全头已通过 next.config.mjs 的 headers 配置统一设置，
 * 不再需要在 middleware 中重复设置。
 *
 * 保留此文件作为占位，避免 Next.js 编译时找不到 middleware 入口。
 * 中间件的 matcher 配置为空数组，不匹配任何路由，不影响性能。
 *
 * 历史背景：
 * 之前在 middleware 中设置安全头（CSP、X-Frame-Options 等），
 * 但在 Node.js 20+ 的 Edge Runtime 中，Next.js 的 middleware loader
 * 内部使用 eval() 加载代码，触发了 "Code generation from strings
 * disallowed for this context" 错误，导致所有请求返回 500。
 * 因此改为通过 next.config.mjs 的 headers 配置安全头。
 */

// 空的 matcher，不拦截任何请求
export const config = {
  matcher: [],
};
