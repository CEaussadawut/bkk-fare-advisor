#!/usr/bin/env python3
"""Zero-polling Linux inotify watcher for parallel git worktree wave commits.

Waits using the Linux kernel inotify API (via ctypes + select, zero sleep loops)
until every specified branch has committed past <base_sha> and its matching
worktree (if any) has a clean working tree.

Usage:
  python3 orchestration/watch-wave-commits.py <base_sha> <branch1> [<branch2> ...]
"""

from __future__ import annotations

import ctypes
import ctypes.util
import os
import select
import subprocess
import sys
from datetime import datetime
from pathlib import Path

IN_CLOSE_WRITE = 0x00000008
IN_MOVED_TO = 0x00000080
IN_CREATE = 0x00000100
IN_MODIFY = 0x00000002
WATCH_MASK = IN_CLOSE_WRITE | IN_MOVED_TO | IN_CREATE | IN_MODIFY


def repo_root() -> Path:
    out = subprocess.check_output(["git", "rev-parse", "--show-toplevel"], text=True).strip()
    return Path(out)


def git_dir(root: Path) -> Path:
    out = subprocess.check_output(["git", "-C", str(root), "rev-parse", "--git-common-dir"], text=True).strip()
    p = Path(out)
    return p if p.is_absolute() else (root / p).resolve()


def worktree_map(root: Path) -> dict[str, Path]:
    out = subprocess.check_output(["git", "-C", str(root), "worktree", "list", "--porcelain"], text=True)
    mapping: dict[str, Path] = {}
    cur_path: Path | None = None
    for line in out.splitlines():
        if line.startswith("worktree "):
            cur_path = Path(line.split(" ", 1)[1].strip())
        elif line.startswith("branch ") and cur_path is not None:
            ref = line.split(" ", 1)[1].strip()
            short = ref.removeprefix("refs/heads/")
            mapping[short] = cur_path
    return mapping


def resolve_rev(root: Path, rev: str) -> str:
    return subprocess.check_output(["git", "-C", str(root), "rev-parse", rev], text=True).strip()


def is_clean(path: Path) -> bool:
    out = subprocess.check_output(["git", "-C", str(path), "status", "--porcelain"], text=True)
    return out.strip() == ""


def setup_inotify(paths: list[Path]) -> tuple[int, list[int]]:
    libc_name = ctypes.util.find_library("c") or "libc.so.6"
    libc = ctypes.CDLL(libc_name, use_errno=True)
    fd = libc.inotify_init1(os.O_NONBLOCK | os.O_CLOEXEC)
    if fd < 0:
        err = ctypes.get_errno()
        raise OSError(err, os.strerror(err))
    wds: list[int] = []
    for p in paths:
        p.mkdir(parents=True, exist_ok=True) if not p.exists() and p.suffix == "" else None
        if p.exists():
            wd = libc.inotify_add_watch(fd, os.fsencode(str(p)), WATCH_MASK)
            if wd >= 0:
                wds.append(wd)
    return fd, wds


def main() -> int:
    if len(sys.argv) < 3:
        print("Usage: watch-wave-commits.py <base_sha> <branch1> [<branch2> ...]", file=sys.stderr)
        return 2

    root = repo_root()
    gdir = git_dir(root)
    base_sha = resolve_rev(root, sys.argv[1])
    branches = sys.argv[2:]
    wt_by_branch = worktree_map(root)

    watch_dirs: list[Path] = [gdir, gdir / "refs" / "heads", gdir / "logs" / "refs" / "heads"]
    for b in branches:
        if "/" in b:
            parent = b.rsplit("/", 1)[0]
            watch_dirs.append(gdir / "refs" / "heads" / parent)
            watch_dirs.append(gdir / "logs" / "refs" / "heads" / parent)
    # Also watch worktree .git/index files indirectly via worktree git dirs
    for wt in wt_by_branch.values():
        wt_git = wt / ".git"
        if wt_git.is_file():
            content = wt_git.read_text(encoding="utf-8").strip()
            if content.startswith("gitdir:"):
                watch_dirs.append(Path(content.split(":", 1)[1].strip()))

    seen_done: set[str] = set()
    fd, _ = setup_inotify(list(dict.fromkeys(watch_dirs)))

    def check_branches() -> bool:
        for b in branches:
            if b in seen_done:
                continue
            try:
                head = resolve_rev(root, f"refs/heads/{b}")
            except subprocess.CalledProcessError:
                continue
            if head == base_sha:
                continue
            wt = wt_by_branch.get(b)
            if wt is not None and not is_clean(wt):
                continue
            seen_done.add(b)
            ts = datetime.now().strftime("%H:%M:%S")
            print(f"[{ts}] DONE {b} -> {head[:7]}", flush=True)
        return len(seen_done) == len(branches)

    try:
        if check_branches():
            print("ALL_WAVE_BRANCHES_COMMITTED", flush=True)
            return 0
        while True:
            readable, _, _ = select.select([fd], [], [])
            if readable:
                try:
                    os.read(fd, 4096)
                except BlockingIOError:
                    pass
                if check_branches():
                    print("ALL_WAVE_BRANCHES_COMMITTED", flush=True)
                    return 0
    finally:
        os.close(fd)


if __name__ == "__main__":
    raise SystemExit(main())
