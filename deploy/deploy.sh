#!/usr/bin/env bash
set -euo pipefail

# ─── 部署说明 ───
# 本地打包（含 .next 构建产物，服务器跳过编译）：
#   tar czf xunji-heritage-trail.tar.gz \
#     --exclude='node_modules' --exclude='.git' \
#     package.json package-lock.json next.config.mjs tsconfig.json \
#     postcss.config.mjs tailwind.config.ts ecosystem.config.cjs \
#     deploy.sh .env src/ prisma/ public/ data/ .next/
#
# 上传并解压：
#   scp xunji-heritage-trail.tar.gz root@服务器IP:/root/
#   ssh root@服务器IP
#   rm -rf /root/xunji-heritage-trail
#   mkdir /root/xunji-heritage-trail && cd /root/xunji-heritage-trail
#   tar xzf /root/xunji-heritage-trail.tar.gz
#   sudo SKIP_BUILD=1 bash deploy.sh

APP_NAME="${APP_NAME:-xunji-heritage-trail}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPLOY_BASE_DIR="${DEPLOY_BASE_DIR:-/root}"
if [[ -z "${DEPLOY_BASE_DIR}" || "${DEPLOY_BASE_DIR}" == "/" ]]; then
  DEPLOY_BASE_DIR="/root"
fi
DEPLOY_BASE_DIR="${DEPLOY_BASE_DIR%/}"

DEFAULT_PROJECT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
ROOT_PROJECT_DIR="${DEPLOY_BASE_DIR}/${APP_NAME}"
if [[ ! -f "${DEFAULT_PROJECT_DIR}/package.json" && -f "${ROOT_PROJECT_DIR}/package.json" ]]; then
  DEFAULT_PROJECT_DIR="${ROOT_PROJECT_DIR}"
fi
PROJECT_DIR="${PROJECT_DIR:-${DEFAULT_PROJECT_DIR}}"
if [[ ! -f "${PROJECT_DIR}/package.json" && -f "${SCRIPT_DIR}/../package.json" ]]; then
  echo "Warning: PROJECT_DIR=${PROJECT_DIR} is not a Node project, using ${SCRIPT_DIR}/.."
  PROJECT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
fi

ENV_FILE="${PROJECT_DIR}/.env"
NGINX_SITE_PATH="/etc/nginx/sites-available/${APP_NAME}.conf"
NGINX_SITE_LINK="/etc/nginx/sites-enabled/${APP_NAME}.conf"
NGINX_API_ZONE="xunji_api_limit"
NGINX_CONN_ZONE="xunji_perip_conn"

PORT="${PORT:-}"
SERVER_NAME="${SERVER_NAME:-}"
PUBLIC_BASE_URL="${PUBLIC_BASE_URL:-}"
ENABLE_NGINX="${ENABLE_NGINX:-1}"
ENABLE_SSL="${ENABLE_SSL:-0}"
SSL_EMAIL="${SSL_EMAIL:-}"
NODE_MAJOR_REQUIRED="${NODE_MAJOR_REQUIRED:-20}"
NGINX_API_RATE="${NGINX_API_RATE:-20r/s}"
NGINX_LOGIN_RATE="${NGINX_LOGIN_RATE:-5r/m}"
NGINX_API_BURST="${NGINX_API_BURST:-60}"
NGINX_LIMIT_CONN_PER_IP="${NGINX_LIMIT_CONN_PER_IP:-30}"
NGINX_CLIENT_MAX_BODY_SIZE="${NGINX_CLIENT_MAX_BODY_SIZE:-64m}"
NGINX_PROXY_TIMEOUT="${NGINX_PROXY_TIMEOUT:-120s}"
NPM_REGISTRY="${NPM_REGISTRY:-https://registry.npmmirror.com}"
NPM_LOGLEVEL="${NPM_LOGLEVEL:-info}"
NPM_PROGRESS="${NPM_PROGRESS:-true}"
NPM_FETCH_RETRIES="${NPM_FETCH_RETRIES:-5}"
NPM_FETCH_RETRY_MINTIMEOUT="${NPM_FETCH_RETRY_MINTIMEOUT:-10000}"
NPM_FETCH_RETRY_MAXTIMEOUT="${NPM_FETCH_RETRY_MAXTIMEOUT:-60000}"
NPM_TIMEOUT="${NPM_TIMEOUT:-120000}"
BETTER_SQLITE3_BINARY_HOST_MIRROR="${BETTER_SQLITE3_BINARY_HOST_MIRROR:-https://registry.npmmirror.com/-/binary/better-sqlite3}"
SKIP_SYSTEM_PACKAGES="${SKIP_SYSTEM_PACKAGES:-1}"
SKIP_NPM_INSTALL="${SKIP_NPM_INSTALL:-auto}"
NPM_INSTALL_MODE="${NPM_INSTALL_MODE:-auto}"
SKIP_DB_INIT="${SKIP_DB_INIT:-auto}"
SKIP_BUILD="${SKIP_BUILD:-1}"
INSTALL_STATE_DIR="${INSTALL_STATE_DIR:-}"

log_step() {
  printf '\n[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$1"
}

read_existing_env_value() {
  local key="$1"
  if [[ ! -f "${ENV_FILE}" ]]; then
    return 0
  fi

  local line
  line="$(grep -m 1 "^${key}=" "${ENV_FILE}" 2>/dev/null || true)"
  if [[ -z "${line}" ]]; then
    return 0
  fi

  printf '%s' "${line#*=}" | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//"
}

extract_url_hostname() {
  local value="${1:-}"
  value="${value#http://}"
  value="${value#https://}"
  value="${value%%/*}"
  value="${value%%:*}"
  printf '%s' "${value}"
}

wait_for_http_ok() {
  local url="$1"
  local max_attempts="${2:-30}"
  local sleep_seconds="${3:-2}"
  local attempt="1"

  while [[ "${attempt}" -le "${max_attempts}" ]]; do
    if curl -fsS --max-time 10 "${url}" >/dev/null 2>&1; then
      return 0
    fi
    echo "Waiting for app (${attempt}/${max_attempts}): ${url}"
    sleep "${sleep_seconds}"
    attempt="$((attempt + 1))"
  done

  return 1
}

run_apt() {
  if [[ "$(id -u)" -eq 0 ]]; then
    apt-get "$@"
  else
    sudo apt-get "$@"
  fi
}

run_systemctl() {
  if [[ "$(id -u)" -eq 0 ]]; then
    systemctl "$@"
  else
    sudo systemctl "$@"
  fi
}

system_packages_ready() {
  command -v curl >/dev/null 2>&1 &&
    command -v python3 >/dev/null 2>&1 &&
    command -v make >/dev/null 2>&1 &&
    command -v g++ >/dev/null 2>&1 &&
    command -v nginx >/dev/null 2>&1 &&
    dpkg -s ca-certificates gnupg build-essential >/dev/null 2>&1
}

node_modules_ready() {
  [[ -d node_modules ]] &&
    node -e "require.resolve('next/dist/bin/next'); require.resolve('@prisma/client'); require('better-sqlite3'); const wanted = require('./package.json').dependencies['better-sqlite3'].replace(/^[^0-9]*/, ''); const actual = require('better-sqlite3/package.json').version; if (wanted && wanted !== actual) process.exit(1);" >/dev/null 2>&1
}

sqlite_database_ready() {
  local db_file="${1:-prisma/dev.db}"
  [[ -s "${db_file}" ]] &&
    node -e "const Database=require('better-sqlite3'); const db=new Database(process.argv[1], { readonly: true }); const q=db.prepare('SELECT COUNT(*) AS count FROM questions').get().count; const p=db.prepare('SELECT COUNT(*) AS count FROM province_progress').get().count; db.close(); if (q <= 0 || p <= 0) process.exit(1);" "${db_file}" >/dev/null 2>&1
}

compute_source_hash() {
  find . -type f \
    ! -path './node_modules/*' \
    ! -path './.next/*' \
    ! -path './.git/*' \
    ! -path './logs/*' \
    ! -path './.deploy-state/*' \
    ! -path './test-results/*' \
    ! -path './tests/logs/*' \
    ! -path './prisma/dev.db' \
    ! -path './prisma/dev.db-shm' \
    ! -path './prisma/dev.db-wal' \
    ! -name '.env.bak.*' \
    ! -name 'tsconfig.tsbuildinfo' \
    -print0 |
    sort -z |
    xargs -0 sha256sum |
    sha256sum |
    awk '{print $1}'
}

write_root_file() {
  local target="$1"
  local content="$2"
  if [[ "$(id -u)" -eq 0 ]]; then
    printf '%s\n' "${content}" > "${target}"
  else
    printf '%s\n' "${content}" | sudo tee "${target}" >/dev/null
  fi
}

if [[ "$(id -u)" -ne 0 ]]; then
  echo "Please run this script as root. Example: sudo bash ./deploy.sh"
  exit 1
fi

if [[ ! -f "${PROJECT_DIR}/package.json" ]]; then
  echo "package.json not found in ${PROJECT_DIR}"
  exit 1
fi

PORT="${PORT:-$(read_existing_env_value "PORT")}"
PORT="${PORT:-590}"
SERVER_NAME="${SERVER_NAME:-$(read_existing_env_value "SERVER_NAME")}"
PUBLIC_BASE_URL="${PUBLIC_BASE_URL:-$(read_existing_env_value "PUBLIC_BASE_URL")}"
PUBLIC_BASE_URL="${PUBLIC_BASE_URL:-$(read_existing_env_value "NEXT_PUBLIC_BASE_URL")}"

if [[ -z "${SERVER_NAME}" && -n "${PUBLIC_BASE_URL}" ]]; then
  SERVER_NAME="$(extract_url_hostname "${PUBLIC_BASE_URL}")"
fi
SERVER_NAME="${SERVER_NAME:-_}"

if [[ -z "${PUBLIC_BASE_URL}" ]]; then
  if [[ "${ENABLE_SSL}" == "1" ]]; then
    if [[ "${SERVER_NAME}" == "_" ]]; then
      echo "ENABLE_SSL=1 requires SERVER_NAME to be your real domain."
      exit 1
    fi
    PUBLIC_BASE_URL="https://${SERVER_NAME}"
  elif [[ "${SERVER_NAME}" == "_" ]]; then
    PUBLIC_BASE_URL="http://$(hostname -I | awk '{print $1}')"
  else
    PUBLIC_BASE_URL="http://${SERVER_NAME}"
  fi
fi

log_step "Project directory: ${PROJECT_DIR}"
cd "${PROJECT_DIR}"
mkdir -p "${PROJECT_DIR}/logs"
NPM_INSTALL_LOG="${NPM_INSTALL_LOG:-${PROJECT_DIR}/logs/npm-install-$(date '+%Y%m%d%H%M%S').log}"
MAKEFLAGS="${MAKEFLAGS:--j$(nproc 2>/dev/null || echo 2)}"
export MAKEFLAGS
export npm_config_better_sqlite3_binary_host_mirror="${BETTER_SQLITE3_BINARY_HOST_MIRROR}"
INSTALL_STATE_DIR="${INSTALL_STATE_DIR:-${PROJECT_DIR}/.deploy-state}"
mkdir -p "${INSTALL_STATE_DIR}"
PACKAGE_LOCK_HASH_FILE="${INSTALL_STATE_DIR}/package-lock.sha256"
SOURCE_HASH_FILE="${INSTALL_STATE_DIR}/source.sha256"

log_step "Check system packages"
if [[ "${SKIP_SYSTEM_PACKAGES}" == "1" ]] || { [[ "${SKIP_SYSTEM_PACKAGES}" == "auto" ]] && system_packages_ready; }; then
  echo "System packages are ready; skip apt update/install. Set SKIP_SYSTEM_PACKAGES=0 to force checking."
else
  run_apt update
  run_apt install -y curl ca-certificates gnupg build-essential python3 make g++ nginx
fi

log_step "Install Node.js ${NODE_MAJOR_REQUIRED}"
current_node_major=""
if command -v node >/dev/null 2>&1; then
  current_node_major="$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || true)"
fi
if [[ "${current_node_major}" != "${NODE_MAJOR_REQUIRED}" ]]; then
  curl -fsSL "https://mirrors.aliyun.com/nodesource/deb/setup_${NODE_MAJOR_REQUIRED}.x" | bash -
  run_apt install -y nodejs
else
  echo "Node.js ${NODE_MAJOR_REQUIRED} is ready; skip Node.js install."
fi

log_step "Configure npm registry"
npm config set registry "${NPM_REGISTRY}"
npm config set fetch-retries "${NPM_FETCH_RETRIES}"
npm config set fetch-retry-mintimeout "${NPM_FETCH_RETRY_MINTIMEOUT}"
npm config set fetch-retry-maxtimeout "${NPM_FETCH_RETRY_MAXTIMEOUT}"
npm config set fetch-timeout "${NPM_TIMEOUT}"
echo "NPM registry: ${NPM_REGISTRY}"
echo "NPM fetch-timeout: ${NPM_TIMEOUT}ms"
echo "NPM fetch retries: ${NPM_FETCH_RETRIES}"

# Test network connectivity to npm registry
registry_host="$(extract_url_hostname "${NPM_REGISTRY}")"
if ! curl -s --max-time 10 "${NPM_REGISTRY}" >/dev/null 2>&1; then
  echo "Warning: Cannot reach npm registry (${NPM_REGISTRY}). Network may be unstable."
  echo "If installation fails, try: export NPM_REGISTRY=https://registry.npmmirror.com"
fi

log_step "Install PM2"
if ! command -v pm2 >/dev/null 2>&1; then
  npm install -g pm2 --registry="${NPM_REGISTRY}"
else
  echo "PM2 is ready; skip PM2 install."
fi

log_step "Write .env"
if [[ -f "${ENV_FILE}" ]]; then
  cp "${ENV_FILE}" "${ENV_FILE}.bak.$(date '+%Y%m%d%H%M%S')"
fi
{
  echo "# Generated by deploy.sh. Keep SQLite data in prisma/dev.db."
  if [[ -f "${ENV_FILE}" ]]; then
    grep -vE '^(APP_NAME|NODE_ENV|PORT|SERVER_NAME|PUBLIC_BASE_URL|NEXT_PUBLIC_BASE_URL)=' "${ENV_FILE}" || true
  else
    echo 'DATABASE_URL="file:./dev.db"'
  fi
  echo "APP_NAME=${APP_NAME}"
  echo "NODE_ENV=production"
  echo "PORT=${PORT}"
  echo "SERVER_NAME=${SERVER_NAME}"
  echo "PUBLIC_BASE_URL=${PUBLIC_BASE_URL}"
  echo "NEXT_PUBLIC_BASE_URL=${PUBLIC_BASE_URL}"
  if ! grep -q "^SESSION_SECRET=" "${ENV_FILE}" 2>/dev/null; then
    echo "SESSION_SECRET=$(openssl rand -hex 32 2>/dev/null || head -c 64 /dev/urandom | base64 | tr -d '\n' | head -c 64)"
  fi
} > "${ENV_FILE}.deploying"
mv "${ENV_FILE}.deploying" "${ENV_FILE}"
chmod 600 "${ENV_FILE}"

log_step "Install dependencies"
echo "NPM registry: ${NPM_REGISTRY}"
echo "NPM install log: ${NPM_INSTALL_LOG}"
echo "Make flags: ${MAKEFLAGS}"
echo "better-sqlite3 binary mirror: ${BETTER_SQLITE3_BINARY_HOST_MIRROR}"
current_lock_hash=""
previous_lock_hash=""
if [[ -f package-lock.json ]]; then
  current_lock_hash="$(sha256sum package-lock.json | awk '{print $1}')"
fi
if [[ -f "${PACKAGE_LOCK_HASH_FILE}" ]]; then
  previous_lock_hash="$(cat "${PACKAGE_LOCK_HASH_FILE}")"
fi

should_install="1"
if [[ "${SKIP_NPM_INSTALL}" == "1" ]]; then
  should_install="0"
elif [[ "${SKIP_NPM_INSTALL}" == "auto" && -d node_modules && -n "${current_lock_hash}" && "${current_lock_hash}" == "${previous_lock_hash}" ]]; then
  should_install="0"
elif [[ "${SKIP_NPM_INSTALL}" == "auto" && -z "${previous_lock_hash}" && -n "${current_lock_hash}" ]] && node_modules_ready; then
  should_install="0"
fi

if [[ "${should_install}" == "0" ]]; then
  echo "Dependencies unchanged; skip npm ci. Set SKIP_NPM_INSTALL=0 to force reinstall."
  if [[ -n "${current_lock_hash}" ]]; then
    printf '%s' "${current_lock_hash}" > "${PACKAGE_LOCK_HASH_FILE}"
  fi
else
  npm_install_command=(npm ci)
  if [[ "${NPM_INSTALL_MODE}" == "install" ]] || { [[ "${NPM_INSTALL_MODE}" == "auto" ]] && [[ -d node_modules ]]; }; then
    npm_install_command=(npm install)
  fi

  echo "NPM install command: ${npm_install_command[*]}"
  if ! "${npm_install_command[@]}" \
    --no-audit \
    --prefer-offline \
    --foreground-scripts \
    --progress="${NPM_PROGRESS}" \
    --loglevel="${NPM_LOGLEVEL}" \
    --registry="${NPM_REGISTRY}" \
    2>&1 | tee "${NPM_INSTALL_LOG}"; then
    echo "npm install failed. Last 120 lines from ${NPM_INSTALL_LOG}:"
    tail -n 120 "${NPM_INSTALL_LOG}" || true
    exit 1
  fi
  if [[ -n "${current_lock_hash}" ]]; then
    printf '%s' "${current_lock_hash}" > "${PACKAGE_LOCK_HASH_FILE}"
  fi
fi

log_step "Prepare SQLite database"
mkdir -p prisma
if [[ "${SKIP_DB_INIT}" == "1" ]]; then
  echo "Skip SQLite initialization because SKIP_DB_INIT=1."
elif [[ "${SKIP_DB_INIT}" == "auto" ]] && sqlite_database_ready prisma/dev.db; then
  echo "SQLite database is ready; skip npm run db:init."
elif [[ -f prisma/dev.template.db && "${SKIP_DB_INIT}" == "auto" ]]; then
  if [[ -f prisma/dev.db ]]; then
    mv prisma/dev.db "prisma/dev.db.bak.$(date '+%Y%m%d%H%M%S')"
    rm -f prisma/dev.db-shm prisma/dev.db-wal
  fi
  cp prisma/dev.template.db prisma/dev.db
  echo "Created SQLite database from prisma/dev.template.db."
else
  npm run db:init
fi

log_step "Build Next.js app"
current_source_hash="$(compute_source_hash || true)"
previous_source_hash=""
if [[ -f "${SOURCE_HASH_FILE}" ]]; then
  previous_source_hash="$(cat "${SOURCE_HASH_FILE}")"
fi

should_build="1"
if [[ "${SKIP_BUILD}" == "1" ]]; then
  should_build="0"
elif [[ "${SKIP_BUILD}" == "auto" && -d .next && -n "${current_source_hash}" && "${current_source_hash}" == "${previous_source_hash}" ]]; then
  should_build="0"
fi

if [[ "${should_build}" == "0" ]]; then
  echo "Source unchanged; skip npm run build. Set SKIP_BUILD=0 to force rebuild."
else
  BUILD_LOG="${BUILD_LOG:-${PROJECT_DIR}/logs/build-$(date '+%Y%m%d%H%M%S').log}"
  echo "Build log: ${BUILD_LOG}"
  if ! npm run build 2>&1 | tee "${BUILD_LOG}"; then
    echo "Build failed. Last 120 lines from ${BUILD_LOG}:"
    tail -n 120 "${BUILD_LOG}" || true
    exit 1
  fi
  if [[ -n "${current_source_hash}" ]]; then
    printf '%s' "${current_source_hash}" > "${SOURCE_HASH_FILE}"
  fi
fi

log_step "Start app with PM2"
pm2 startOrReload "${PROJECT_DIR}/deploy/ecosystem.config.cjs" --update-env
pm2 save
if command -v systemctl >/dev/null 2>&1; then
  pm2 startup systemd -u "$(whoami)" --hp "${HOME}" >/tmp/${APP_NAME}-pm2-startup.txt 2>&1 || true
fi

log_step "Check app on port ${PORT}"
if ! wait_for_http_ok "http://127.0.0.1:${PORT}/api/health"; then
  pm2 logs "${APP_NAME}" --lines 80 || true
  echo "App health check failed."
  exit 1
fi

if [[ "${ENABLE_NGINX}" == "1" ]]; then
  log_step "Configure Nginx"
  NGINX_CONFIG="$(cat <<EOF
limit_req_zone \$binary_remote_addr zone=${NGINX_API_ZONE}:10m rate=${NGINX_API_RATE};
limit_req_zone \$binary_remote_addr zone=xunji_login_limit:10m rate=${NGINX_LOGIN_RATE};
limit_conn_zone \$binary_remote_addr zone=${NGINX_CONN_ZONE}:10m;

server {
    listen 80;
    server_name ${SERVER_NAME};

    server_tokens off;
    client_max_body_size ${NGINX_CLIENT_MAX_BODY_SIZE};
    keepalive_timeout 30s;
    send_timeout 30s;

    limit_conn ${NGINX_CONN_ZONE} ${NGINX_LIMIT_CONN_PER_IP};

    # Security headers
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob: https:; font-src 'self' https://fonts.gstatic.com; connect-src 'self'; frame-ancestors 'self';" always;

    # Login endpoint - stricter rate limit
    location /api/auth/login {
        limit_req zone=xunji_login_limit burst=3 nodelay;
        proxy_pass http://127.0.0.1:${PORT};
        proxy_http_version 1.1;
        proxy_read_timeout ${NGINX_PROXY_TIMEOUT};
        proxy_send_timeout ${NGINX_PROXY_TIMEOUT};
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    # API endpoints
    location /api/ {
        limit_req zone=${NGINX_API_ZONE} burst=${NGINX_API_BURST} nodelay;
        proxy_pass http://127.0.0.1:${PORT};
        proxy_http_version 1.1;
        proxy_read_timeout ${NGINX_PROXY_TIMEOUT};
        proxy_send_timeout ${NGINX_PROXY_TIMEOUT};
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    # Static assets - cache aggressively
    location /_next/static/ {
        proxy_pass http://127.0.0.1:${PORT};
        proxy_cache_valid 200 365d;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # All other routes
    location / {
        proxy_pass http://127.0.0.1:${PORT};
        proxy_http_version 1.1;
        proxy_read_timeout ${NGINX_PROXY_TIMEOUT};
        proxy_send_timeout ${NGINX_PROXY_TIMEOUT};
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF
)"
  write_root_file "${NGINX_SITE_PATH}" "${NGINX_CONFIG}"
  if [[ "$(id -u)" -eq 0 ]]; then
    ln -sfn "${NGINX_SITE_PATH}" "${NGINX_SITE_LINK}"
  else
    sudo ln -sfn "${NGINX_SITE_PATH}" "${NGINX_SITE_LINK}"
  fi
  if ! command -v nginx >/dev/null 2>&1; then
    run_apt update
    run_apt install -y nginx
  fi
  if command -v ufw >/dev/null 2>&1; then
    ufw allow 80/tcp >/dev/null 2>&1 || true
    ufw allow 443/tcp >/dev/null 2>&1 || true
  fi
  nginx -t
  run_systemctl enable nginx
  run_systemctl reload nginx
fi

if [[ "${ENABLE_SSL}" == "1" ]]; then
  if [[ "${SERVER_NAME}" == "_" ]]; then
    echo "ENABLE_SSL=1 requires a real SERVER_NAME."
    exit 1
  fi
  if [[ -z "${SSL_EMAIL}" ]]; then
    echo "ENABLE_SSL=1 requires SSL_EMAIL."
    exit 1
  fi

  log_step "Issue HTTPS certificate"
  run_apt install -y certbot python3-certbot-nginx
  certbot --nginx -d "${SERVER_NAME}" --non-interactive --agree-tos -m "${SSL_EMAIL}" --redirect
  run_systemctl reload nginx
fi

log_step "Deploy completed"
echo "App name: ${APP_NAME}"
echo "Project: ${PROJECT_DIR}"
echo "Port: ${PORT}"
echo "Local check: curl http://127.0.0.1:${PORT}/"
echo "Public URL: ${PUBLIC_BASE_URL}"
echo "SQLite DB: ${PROJECT_DIR}/prisma/dev.db"
