#!/usr/bin/env python3
"""
Bộ kiểm tra tính toàn vẹn của dự án Godot 4 (`client/`) chạy được trong CI không cần editor GUI.
Kiểm tra:
1. `project.godot`: config_version=5, main_scene và toàn bộ Autoload tồn tại.
2. Toàn bộ `.tscn`: format=3, load_steps khớp ext_resources + sub_resources + 1,
   ext_resource paths tồn tại, cấu trúc parent node hợp lệ.
3. Toàn bộ `.gd`: cân bằng ngoặc, không dùng API Godot 3 lỗi thời,
   mọi đường dẫn `res://...` tham chiếu đều tồn tại và các `@onready $Path` khớp scene gắn liền.
"""

import os
import re
import sys

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLIENT_DIR = os.path.join(REPO_ROOT, "client")


def res_to_abs(res_path: str) -> str:
    rel = res_path.replace("res://", "", 1)
    return os.path.join(CLIENT_DIR, rel)


def validate_project_godot(errors: list) -> None:
    pg_path = os.path.join(CLIENT_DIR, "project.godot")
    if not os.path.exists(pg_path):
        errors.append("Missing client/project.godot")
        return
    txt = open(pg_path, "r", encoding="utf-8").read()
    if "config_version=5" not in txt:
        errors.append("client/project.godot must specify config_version=5 (Godot 4.x)")

    m_main = re.search(r'run/main_scene="(res://[^"]+)"', txt)
    if not m_main:
        errors.append("client/project.godot missing run/main_scene")
    elif not os.path.exists(res_to_abs(m_main.group(1))):
        errors.append(f"main_scene not found on disk: {m_main.group(1)}")

    in_autoload = False
    for line in txt.splitlines():
        s = line.strip()
        if s.startswith("["):
            in_autoload = (s == "[autoload]")
            continue
        if in_autoload and "=" in s and not s.startswith(";"):
            _, val = s.split("=", 1)
            val = val.strip().strip('"').lstrip("*")
            if val.startswith("res://") and not os.path.exists(res_to_abs(val)):
                errors.append(f"Autoload file missing: {val}")


def validate_tscn_files(errors: list) -> dict:
    """Returns mapping script_res_path -> set of valid relative node paths in scenes that attach it."""
    script_to_scenes = {}
    for root, _, files in os.walk(CLIENT_DIR):
        for fname in sorted(files):
            if not fname.endswith(".tscn"):
                continue
            fpath = os.path.join(root, fname)
            rel_tscn = "res://" + os.path.relpath(fpath, CLIENT_DIR).replace("\\", "/")
            txt = open(fpath, "r", encoding="utf-8").read()
            lines = txt.splitlines()
            if not lines:
                errors.append(f"{rel_tscn}: empty scene file")
                continue

            header = lines[0]
            m_hdr = re.match(r'^\[gd_scene(?:\s+load_steps=(\d+))?\s+format=3\]', header)
            if not m_hdr:
                errors.append(f"{rel_tscn}: invalid Godot 4 header: {header}")
                continue

            ext_count = 0
            sub_count = 0
            ext_map = {}
            defined_nodes = set()
            root_seen = False
            root_script = None

            for idx, line in enumerate(lines[1:], 2):
                s = line.strip()
                if s.startswith("[ext_resource "):
                    ext_count += 1
                    m_path = re.search(r'path="(res://[^"]+)"', s)
                    m_id = re.search(r'id="([^"]+)"', s)
                    if not m_path:
                        errors.append(f"{rel_tscn}:{idx}: ext_resource missing path")
                    else:
                        rp = m_path.group(1)
                        if not os.path.exists(res_to_abs(rp)):
                            errors.append(f"{rel_tscn}:{idx}: missing ext_resource file {rp}")
                        if m_id:
                            ext_map[m_id.group(1)] = rp
                elif s.startswith("[sub_resource "):
                    sub_count += 1
                elif s.startswith("[node "):
                    m_name = re.search(r'name="([^"]+)"', s)
                    m_parent = re.search(r'parent="([^"]+)"', s)
                    if not m_name:
                        errors.append(f"{rel_tscn}:{idx}: node missing name")
                        continue
                    nname = m_name.group(1)
                    if not root_seen:
                        root_seen = True
                        if m_parent:
                            errors.append(f"{rel_tscn}:{idx}: root node must not have parent attribute")
                        defined_nodes.add(".")
                    else:
                        if not m_parent:
                            errors.append(f"{rel_tscn}:{idx}: child node '{nname}' missing parent")
                            continue
                        pp = m_parent.group(1)
                        if pp not in defined_nodes:
                            errors.append(f"{rel_tscn}:{idx}: node '{nname}' has unknown parent '{pp}'")
                        node_path = nname if pp == "." else f"{pp}/{nname}"
                        defined_nodes.add(node_path)
                elif s.startswith("script = ExtResource(") and root_seen and len(defined_nodes) == 1 and root_script is None:
                    m_eid = re.search(r'ExtResource\("([^"]+)"\)', s)
                    if m_eid and m_eid.group(1) in ext_map:
                        root_script = ext_map[m_eid.group(1)]

            if m_hdr.group(1):
                declared_steps = int(m_hdr.group(1))
                expected_steps = ext_count + sub_count + 1
                if declared_steps != expected_steps:
                    errors.append(
                        f"{rel_tscn}: load_steps={declared_steps} does not match expected {expected_steps} "
                        f"({ext_count} ext + {sub_count} sub + 1)"
                    )
            if root_script:
                script_to_scenes.setdefault(root_script, []).append((rel_tscn, defined_nodes))
    return script_to_scenes


def check_gd_brackets(txt: str) -> str:
    stack = []
    pairs = {")": "(", "]": "[", "}": "{"}
    i = 0
    n = len(txt)
    while i < n:
        ch = txt[i]
        if ch == "#":
            while i < n and txt[i] != "\n":
                i += 1
            continue
        if ch in ('"', "'"):
            quote = ch
            i += 1
            while i < n:
                if txt[i] == "\\":
                    i += 2
                    continue
                if txt[i] == quote:
                    break
                i += 1
            i += 1
            continue
        if ch in "([{":
            stack.append(ch)
        elif ch in ")]}":
            if not stack or stack[-1] != pairs[ch]:
                return f"Mismatched closing '{ch}'"
            stack.pop()
        i += 1
    if stack:
        return f"Unclosed delimiter '{stack[-1]}'"
    return ""


def validate_gd_files(errors: list, script_to_scenes: dict) -> None:
    deprecated_rules = [
        ("KinematicBody2D", re.compile(r"\bKinematicBody2D\b")),
        ("Godot 3 yield()", re.compile(r"\byield\s*\(")),
        ("Godot 3 .instance()", re.compile(r"\.instance\s*\(")),
        ("Godot 3 OS.get_unix_time()", re.compile(r"\bOS\.get_unix_time\s*\(")),
    ]

    for root, _, files in os.walk(CLIENT_DIR):
        for fname in sorted(files):
            if not fname.endswith(".gd"):
                continue
            fpath = os.path.join(root, fname)
            rel_gd = "res://" + os.path.relpath(fpath, CLIENT_DIR).replace("\\", "/")
            txt = open(fpath, "r", encoding="utf-8").read()

            b_err = check_gd_brackets(txt)
            if b_err:
                errors.append(f"{rel_gd}: {b_err}")

            for rule_name, pat in deprecated_rules:
                if pat.search(txt):
                    errors.append(f"{rel_gd}: deprecated Godot 3 API detected ({rule_name})")

            for m_res in re.finditer(r'"(res://[^"]+)"', txt):
                rp = m_res.group(1)
                if not os.path.exists(res_to_abs(rp)):
                    errors.append(f"{rel_gd}: referenced resource does not exist: {rp}")

            if rel_gd in script_to_scenes:
                onready_paths = re.findall(r'@onready\s+var\s+\w+[^=]*=\s*\$([A-Za-z0-9_/]+)', txt)
                for scene_name, valid_nodes in script_to_scenes[rel_gd]:
                    for np in onready_paths:
                        if np not in valid_nodes:
                            errors.append(f"{rel_gd}: @onready ${np} missing in attached scene {scene_name}")


def main() -> int:
    errors = []
    validate_project_godot(errors)
    script_to_scenes = validate_tscn_files(errors)
    validate_gd_files(errors, script_to_scenes)

    if errors:
        print("GODOT PROJECT VALIDATION FAILED:", file=sys.stderr)
        for e in errors:
            print(" -", e, file=sys.stderr)
        return 1

    print(f"Godot project validation passed ({len(script_to_scenes)} scene-bound scripts verified).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
