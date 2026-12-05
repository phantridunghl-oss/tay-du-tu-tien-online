#!/usr/bin/env python3
"""
Kiểm tra bảo mật cấu hình và biến môi trường trước khi đẩy mã lên GitHub:
1. Đảm bảo không có file `.env` thật bị track trong Git.
2. Đảm bảo mọi biến môi trường trong `server/docker-compose.yml` đều có khai báo mẫu trong `.env.example`.
3. Đảm bảo không có khóa bí mật thật / chuỗi token hoặc mật khẩu hardcoded trong mã nguồn.
"""

import os
import re
import subprocess
import sys

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def parse_env_keys(path: str) -> set:
    keys = set()
    for line in open(path, "r", encoding="utf-8").read().splitlines():
        s = line.strip()
        if not s or s.startswith("#") or "=" not in s:
            continue
        keys.add(s.split("=", 1)[0].strip())
    return keys


def main() -> int:
    errors = []

    # 1. Kiểm tra git ls-files không chứa .env
    try:
        tracked = subprocess.check_output(["git", "ls-files"], cwd=REPO_ROOT, text=True).splitlines()
        for f in tracked:
            base = os.path.basename(f)
            if base == ".env" or (base.startswith(".env.") and base != ".env.example"):
                errors.append(f"Tracked secret env file forbidden in git: {f}")
    except Exception as exc:
        errors.append(f"Unable to run git ls-files: {exc}")

    # 2. Kiểm tra .env.example đủ biến dùng trong docker-compose.yml
    env_ex = os.path.join(REPO_ROOT, ".env.example")
    dc_file = os.path.join(REPO_ROOT, "server", "docker-compose.yml")
    if not os.path.exists(env_ex):
        errors.append("Missing .env.example")
    elif os.path.exists(dc_file):
        env_keys = parse_env_keys(env_ex)
        dc_txt = open(dc_file, "r", encoding="utf-8").read()
        for m in re.finditer(r'\$\{([A-Z0-9_]+)', dc_txt):
            var_name = m.group(1)
            if var_name not in env_keys:
                errors.append(f"Environment variable ${{{var_name}}} used in server/docker-compose.yml missing from .env.example")

    # 3. Quét mã nguồn phát hiện token/key thật bị hardcode
    secret_patterns = [
        ("Private key PEM", re.compile(r"-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----")),
        ("AWS Access Key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
        ("GitHub Token", re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}\b")),
    ]
    scan_dirs = ["client", "server/src", "server/local.yml", "server/docker-compose.yml", ".github"]
    for rel in scan_dirs:
        target = os.path.join(REPO_ROOT, rel)
        paths = []
        if os.path.isfile(target):
            paths = [target]
        elif os.path.isdir(target):
            for r, _, fs in os.walk(target):
                for fn in fs:
                    if fn.endswith((".js", ".gd", ".yml", ".yaml", ".tscn", ".godot")):
                        paths.append(os.path.join(r, fn))
        for p in paths:
            txt = open(p, "r", encoding="utf-8", errors="ignore").read()
            for name, pat in secret_patterns:
                if pat.search(txt):
                    errors.append(f"Potential secret ({name}) found in {os.path.relpath(p, REPO_ROOT)}")

    if errors:
        print("SECURITY CHECK FAILED:", file=sys.stderr)
        for e in errors:
            print(" -", e, file=sys.stderr)
        return 1

    print("Security & .env.example consistency checks passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
