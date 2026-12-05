#!/usr/bin/env node
/**
 * Script tạo nhanh 2 tài khoản thử nghiệm trên Nakama Server cục bộ.
 * Đọc cấu hình từ file `.env` ở thư mục gốc repo (tuyệt đối không hardcode mật khẩu).
 */

const fs = require("fs");
const path = require("path");

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) {
    throw new Error(`Không tìm thấy file .env tại ${envPath}. Hãy chạy: cp .env.example .env`);
  }
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) { continue; }
    const idx = trimmed.indexOf("=");
    if (idx === -1) { continue; }
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function seedAccount(baseUrl, serverKey, email, password, username) {
  const authHeader = "Basic " + Buffer.from(`${serverKey}:`).toString("base64");
  const url = `${baseUrl}/v2/account/authenticate/email?create=true&username=${encodeURIComponent(username)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": authHeader
    },
    body: JSON.stringify({ email, password })
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Tạo tài khoản ${email} thất bại (${res.status}): ${text}`);
  }
  const data = JSON.parse(text);
  console.log(`OK: ${email} (username=${username}, created=${data.created})`);
}

async function main() {
  const repoRoot = path.resolve(__dirname, "../..");
  loadEnvFile(path.join(repoRoot, ".env"));

  const host = process.env.CLIENT_NAKAMA_HOST || "127.0.0.1";
  const port = process.env.NAKAMA_HTTP_PORT || "7350";
  const serverKey = process.env.NAKAMA_SERVER_KEY;
  if (!serverKey || serverKey.startsWith("CHANGE_ME")) {
    console.warn("Cảnh báo: NAKAMA_SERVER_KEY vẫn đang để giá trị mẫu hoặc trống.");
  }

  const baseUrl = `http://${host}:${port}`;
  const accounts = [
    {
      email: process.env.TEST_ACCOUNT_1_EMAIL || "tanthu1@taydu.local",
      password: process.env.TEST_ACCOUNT_1_PASSWORD,
      username: "tanthu_1"
    },
    {
      email: process.env.TEST_ACCOUNT_2_EMAIL || "tanthu2@taydu.local",
      password: process.env.TEST_ACCOUNT_2_PASSWORD,
      username: "tanthu_2"
    }
  ];

  for (const acc of accounts) {
    if (!acc.password) {
      throw new Error(`Thiếu mật khẩu trong .env cho ${acc.email}`);
    }
    await seedAccount(baseUrl, serverKey, acc.email, acc.password, acc.username);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
