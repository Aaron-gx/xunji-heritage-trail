/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // react-markdown v10 + micromark v4 为 ESM-only 包，Next.js 14 需要显式转译
  // 否则会出现 "Cannot find module './vendor-chunks/micromark-core-commonmark.js'" 错误
  transpilePackages: [
    "react-markdown",
    "remark-gfm",
    "remark-rehype",
    "remark-parse",
    "remark-frontmatter",
    "micromark",
    "micromark-core-commonmark",
    "mdast-util-micromark",
    "mdast-util-gfm",
    "hast-util-from-html",
    "hast-util-to-jsx-runtime",
    "rehype-raw",
  ],
  // 生产环境移除 console.* 调用，减小产物体积并避免日志泄露
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        {
          key: 'Content-Security-Policy',
          value: "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self'; frame-ancestors 'self'",
        },
      ],
    },
  ],
};

export default nextConfig;
