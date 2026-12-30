#!/usr/bin/env python3
"""Is the design profile updated together with the UI blocks it describes?

Looks at the changes in the working tree (staged, unstaged, untracked; plus
`--base <ref>...HEAD` when given) and reports:
  new      a new block under a blocks folder that the profile does not name;
  changed  a block the profile names was changed, but none of the profile
           files that name it were changed;
  removed  a block was deleted but the profile still names it.

A block is the first folder under a blocks root (`--unit dir`, component
folders: src/components/Button/…) or every file (`--unit file`, partials /
stylesheets: <templates>/partials/modal.twig). The profile "names" a
block when its name (dir) or its path without extension (file) appears in
the profile (.claude/DESIGN.md + .claude/design/, or the older DESIGN.md + design/ in the root).

Modes:
  report (default)  print the findings, exit 1 when there are any — for CI,
                    pre-commit or a manual run.
  --hook            Claude Code Stop hook: read the hook input from stdin; on
                    findings not reported before, print a JSON "block"
                    decision with the reason, so the agent updates the profile
                    or says why no update is needed. Each finding is reported
                    once (state in the git dir); a second stop in a row is
                    never blocked.

Usage (run with `python3 -I`):
  design-sync-check.py --blocks src/components --exclude <UI kit folder>
  design-sync-check.py --blocks <partials folder> <block styles folder> --unit file --base origin/main
"""
import argparse, glob, hashlib, json, os, re, subprocess, sys

TEST_RE = re.compile(r"(\.|_)(test|spec|stories|story)\.[^/]+$|/__tests__/|/__snapshots__/")


def git(*args):
    return subprocess.run(["git", *args], capture_output=True, text=True, check=True).stdout


def changes(base):
    """{path: 'A' | 'M' | 'D'} relative to the repository root"""
    out = {}
    if base:
        for line in git("diff", "--name-status", "--no-renames", f"{base}...HEAD").splitlines():
            status, path = line.split("\t", 1)
            out[path] = status[0]
    entries = git("status", "--porcelain=v1", "-z", "--untracked-files=all", "--no-renames").split("\0")
    for entry in entries:
        if len(entry) < 4:
            continue
        xy, path = entry[:2], entry[3:]
        if xy == "??" or "A" in xy:
            out[path] = "A" if out.get(path) != "D" else "M"
        elif "D" in xy:
            out[path] = "D"
        else:
            out.setdefault(path, "M")
    return out


def block_of(path, roots, unit):
    for root in roots:
        root = root.rstrip("/") + "/"
        if path.startswith(root):
            rel = path[len(root):]
            if unit == "dir" and "/" in rel:
                return root, rel.split("/", 1)[0]
            return root, re.sub(r"\.[^/]*$", "", rel)  # file: path without extension(s)
    return None


def named(block, unit, text):
    if unit == "dir":
        return re.search(rf"(?<![\w-]){re.escape(block)}(?![\w-])", text) is not None
    dotted = block.replace("/", ".")
    return block in text or dotted in text


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--blocks", nargs="+", required=True, help="folders that hold the UI blocks")
    ap.add_argument("--unit", choices=["dir", "file"], default="dir")
    ap.add_argument("--profile", nargs="+", default=None, help="default: .claude/DESIGN.md .claude/design (or DESIGN.md design)")
    ap.add_argument("--exclude", nargs="*", default=[], help="folders to ignore (UI kit, generated)")
    ap.add_argument("--base", help="also compare <base>...HEAD (CI, a branch with commits)")
    ap.add_argument("--hook", action="store_true", help="run as a Claude Code Stop hook")
    args = ap.parse_args()

    hook_input = {}
    if args.hook and not sys.stdin.isatty():
        try:
            hook_input = json.loads(sys.stdin.read() or "{}")
        except ValueError:
            hook_input = {}
        if hook_input.get("stop_hook_active"):
            return 0

    try:
        # the project that owns this script (it lives in <project>/.claude/hooks), not the session's working
        # directory: a session started here may be working in another repository
        os.chdir(os.path.dirname(os.path.abspath(__file__)))
        os.chdir(git("rev-parse", "--show-toplevel").strip())
        changed = changes(args.base)
        if args.profile is None:
            args.profile = ([".claude/DESIGN.md", ".claude/design"] if os.path.isfile(".claude/DESIGN.md")
                            else ["DESIGN.md", "design"])
    except (subprocess.CalledProcessError, FileNotFoundError):
        if not args.hook:
            print("not a git checkout: nothing to compare")
        return 0

    docs = {}
    for item in args.profile:
        if os.path.isfile(item):
            docs[item] = open(item, encoding="utf8", errors="ignore").read()
        for base, _, names in os.walk(item):
            for name in names:
                if name.endswith(".md"):
                    path = os.path.join(base, name)
                    docs[path] = open(path, encoding="utf8", errors="ignore").read()
    profile_changed = {p for p in changed if any(p == d or p.startswith(d.rstrip("/") + "/") for d in args.profile)}

    blocks = {}  # block -> statuses of its changed files
    for path, status in changed.items():
        if any(path.startswith(e.rstrip("/") + "/") for e in args.exclude) or TEST_RE.search(path):
            continue
        hit = block_of(path, args.blocks, args.unit)
        if hit:
            blocks.setdefault(hit, set()).add(status)

    findings = []
    for (root, block), statuses in sorted(blocks.items()):
        where = [d for d, text in docs.items() if named(block, args.unit, text)]
        target = os.path.join(root, block)
        exists = os.path.isdir(target) if args.unit == "dir" else bool(glob.glob(glob.escape(target) + ".*"))
        if not exists:
            if where:
                findings.append(f"removed: {root}{block} is gone, but {', '.join(where)} still name it")
        elif statuses == {"A"} and not where:
            findings.append(f"new: {root}{block} is not in the design profile")
        elif where and not any(d in profile_changed for d in where):
            findings.append(f"changed: {root}{block} changed; it is described in {', '.join(where)}, not updated")

    if not args.hook:
        for line in findings:
            print(line)
        print(f"\n{len(findings)} finding(s)")
        return 1 if findings else 0

    state_path = git("rev-parse", "--git-path", "design-sync-check.json").strip()
    try:
        seen = set(json.load(open(state_path)))
    except (OSError, ValueError):
        seen = set()
    keys = {hashlib.sha1(f.encode()).hexdigest(): f for f in findings}
    fresh = [f for k, f in keys.items() if k not in seen]
    with open(state_path, "w") as handle:
        json.dump(sorted(keys), handle)  # forget findings that are gone
    if fresh:
        reason = ("Design profile check (project-design-system, 'Keep current'):\n- "
                  + "\n- ".join(fresh)
                  + "\nUpdate the element file in design/ui/ (new element: new file + DESIGN.md row) and its UI kit "
                    "example, or say in your report why this change does not need a profile update.")
        print(json.dumps({"decision": "block", "reason": reason}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
