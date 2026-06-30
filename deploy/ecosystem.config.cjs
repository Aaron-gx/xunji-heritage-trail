const fs = require("fs");
const path = require("path");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return {};
  }

  return fs
    .readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .reduce((result, line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) {
        return result;
      }

      const separatorIndex = trimmed.indexOf("=");
      if (separatorIndex === -1) {
        return result;
      }

      const key = trimmed.slice(0, separatorIndex).trim();
      let value = trimmed.slice(separatorIndex + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }

      result[key] = value;
      return result;
    }, {});
}

const PROJECT_ROOT = path.join(__dirname, "..");
const envFile = loadEnvFile(path.join(PROJECT_ROOT, ".env"));
const runtimeEnv = { ...envFile, ...process.env };
const appName = `${runtimeEnv.APP_NAME || "xunji-heritage-trail"}`.trim() || "xunji-heritage-trail";
const port = `${runtimeEnv.PORT || "590"}`.trim() || "590";

module.exports = {
  apps: [
    {
      name: appName,
      script: "node_modules/next/dist/bin/next",
      args: `start -p ${port}`,
      cwd: PROJECT_ROOT,
      instances: 1,
      exec_mode: "fork",
      env: {
        ...runtimeEnv,
        APP_NAME: appName,
        NODE_ENV: runtimeEnv.NODE_ENV || "production",
        PORT: port,
      },
    },
  ],
};
