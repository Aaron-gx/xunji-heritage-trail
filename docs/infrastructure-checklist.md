# 寻迹 · Heritage Trail — 部署指南

## 一、服务器环境

| 项目 | 配置 |
|------|------|
| 操作系统 | Ubuntu 22.04 LTS |
| 服务器 | 阿里云 ECS（2 核 2GB） |
| Node.js | v20.x |
| 进程管理 | PM2 |
| 反向代理 | Nginx |
| 应用端口 | 590 |
| 数据库 | SQLite（WAL 模式） |

## 二、首次环境安装

```bash
# 安装 Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs

# 安装 PM2
npm install -g pm2

# 安装 Nginx
apt install -y nginx
```

## 三、本地打包

在项目根目录执行，打包包含 `.next` 构建产物（服务器跳过编译，30 秒内完成部署）：

```bash
cd /path/to/2026.6.7【拾迹】

tar czf xunji-heritage-trail.tar.gz \
  --exclude='node_modules' \
  --exclude='.git' \
  --exclude='test-results' \
  --exclude='tests' \
  --exclude='tsconfig.tsbuildinfo' \
  --exclude='prisma/dev.db' \
  --exclude='prisma/dev.db-shm' \
  --exclude='prisma/dev.db-wal' \
  package.json package-lock.json next.config.mjs tsconfig.json \
  postcss.config.mjs tailwind.config.ts ecosystem.config.cjs \
  deploy.sh .env src/ prisma/ public/ data/ .next/
```

## 四、服务器部署

```bash
# 上传
scp xunji-heritage-trail.tar.gz root@47.120.26.32:/root/

# 登录服务器
ssh root@47.120.26.32

# 解压并部署
cd /root && rm -rf xunji-heritage-trail && mkdir xunji-heritage-trail && cd xunji-heritage-trail
tar xzf /root/xunji-heritage-trail.tar.gz
sudo SKIP_BUILD=1 bash deploy.sh
```

`deploy.sh` 自动完成以下步骤：
1. 安装系统依赖（curl、build-essential、python3、nginx）
2. 安装 Node.js 20（如果版本不匹配）
3. 配置 npm 镜像源（npmmirror）
4. 安装 PM2（如果没有）
5. 写入 `.env`（NODE_ENV=production、PORT=590）
6. 安装 npm 依赖（`npm ci`，自动跳过未变更的 lock 文件）
7. 初始化 SQLite 数据库（自动检测是否需要）
8. 跳过构建（`SKIP_BUILD=1`）
9. PM2 启动应用（`pm2 startOrReload`）
10. 健康检查（轮询 `/api/health`）
11. 配置 Nginx 反向代理 + 安全头

## 五、环境变量

`.env` 文件由 `deploy.sh` 自动生成，核心配置：

```env
DATABASE_URL="file:./dev.db"
APP_NAME=xunji-heritage-trail
NODE_ENV=production
PORT=590
SESSION_SECRET=<随机 64 字符>
```

## 六、Nginx 安全配置

`deploy.sh` 自动生成 Nginx 配置，包含以下安全策略：

| 策略 | 配置 |
|------|------|
| API 限流 | 20 请求/秒（burst=60） |
| 登录限流 | 5 请求/分钟（burst=3） |
| 单 IP 并发 | 最多 30 连接 |
| 客户端上传限制 | 64MB |
| X-Frame-Options | DENY（防点击劫持） |
| CSP | 限制脚本、样式、图片来源 |
| server_tokens | off（隐藏 Nginx 版本） |

## 七、验证

```bash
# 健康检查
curl http://localhost:590/api/health

# PM2 状态
pm2 status

# 访问首页
curl -I http://localhost:590/
```

## 八、常用运维

```bash
# 查看日志
pm2 logs xunji-heritage-trail

# 重启应用
pm2 restart xunji-heritage-trail

# 查看 Nginx 状态
systemctl status nginx
nginx -t
systemctl reload nginx
```
