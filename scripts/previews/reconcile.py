"""Publish passing branch heads on a dedicated preview host, without production credentials."""

import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from urllib.request import urlopen

REPO = "Tobael/fair-money"
REMOTE = f"https://github.com/{REPO}.git"
COMPOSE = Path(__file__).with_name("compose.yaml").resolve()
ROUTES = Path("routes")
STATE = Path("deployed")


def label(branch):
    if re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", branch):
        return branch
    slug = re.sub(r"[^a-z0-9]+", "-", branch.lower()).strip("-")[:50].rstrip("-")
    digest = hashlib.sha256(branch.encode()).hexdigest()[:12]
    return f"{slug or 'branch'}-{digest}"


def run(*args, **kwargs):
    return subprocess.run(args, check=True, stdout=subprocess.PIPE, text=True, **kwargs).stdout.strip()


def heads():
    refs = run("git", "ls-remote", "--heads", REMOTE).splitlines()
    result = {}
    for ref in refs:
        sha, name = ref.split("\t")
        branch = name.removeprefix("refs/heads/")
        if branch != "main":
            host = label(branch)
            if host in result:
                raise ValueError(f"Ambiguous preview hostname {host}")
            result[host] = (branch, sha)
    if not any(ref.endswith("\trefs/heads/main") for ref in refs):
        raise ValueError("Missing main branch, refusing to remove previews")
    return result


def passed(branch, sha):
    url = f"https://api.github.com/repos/{REPO}/actions/workflows/ci.yml/runs?event=push&head_sha={sha}&per_page=100"
    with urlopen(url, timeout=20) as response:
        runs = json.load(response)["workflow_runs"]
    for workflow in runs:
        if workflow["head_branch"] == branch and workflow["head_sha"] == sha:
            return workflow["conclusion"] == "success"
    return False


def compose(host, sha, *args):
    return run("docker", "compose", "--project-name", f"fm-preview-{host}", "--file", str(COMPOSE),
               *args, env={**os.environ, "PREVIEW_IMAGE": f"{host}-{sha}"})


def build(host, sha):
    # The host runs its installed compose file, never a branch's deployment scripts.
    with tempfile.TemporaryDirectory() as source:
        run("git", "init", "--quiet", source)
        run("git", "fetch", "--quiet", "--depth=1", REMOTE, sha, cwd=source)
        run("git", "checkout", "--quiet", "--detach", sha, cwd=source)
        for service in ("web", "relay"):
            args = ["docker", "build", "--tag", f"fm-preview-{service}:{host}-{sha}", "-f", f"Dockerfile.{service}"]
            if service == "web":
                args.extend(["--build-arg", f"FAIR_MONEY_DOMAIN={host}.money.betz.coffee"])
            run(*args, ".", cwd=source)


def routes(host, sha):
    domain = f"{host}.money.betz.coffee"
    routers, services = {}, {}
    for service, port in (("web", "80"), ("relay", "8443")):
        name = f"fm-preview-{host}-{service}"
        address = compose(host, sha, "port", service, port)
        if not re.fullmatch(r"127\.0\.0\.1:[0-9]+", address):
            raise ValueError("Expected a loopback-only service")
        rule = f"Host(`{domain}`)"
        if service == "relay":
            rule += " && (Path(`/ws/v3`) || Path(`/api/v3/health`))"
        routers[name] = {
            "rule": rule, "entryPoints": ["websecure"], "tls": {}, "service": name,
            "priority": 200 if service == "relay" else 100,
            "middlewares": ["preview-headers", "preview-limit"],
        }
        services[name] = {"loadBalancer": {"servers": [{"url": f"http://{address}"}]}}
    return {"http": {"routers": routers, "services": services}}


def start(host, sha):
    compose(host, sha, "up", "-d", "--no-build", "--wait", "--wait-timeout", "90")
    config = routes(host, sha)
    path = ROUTES / f"{host}.yaml"
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(config, indent=2))
    temp.replace(path)
    (STATE / host).write_text(sha)


def remove_images(host, sha):
    for service in ("web", "relay"):
        run("docker", "image", "rm", f"fm-preview-{service}:{host}-{sha}")


def deploy(host, branch, sha, previous):
    build(host, sha)
    if heads().get(host) != (branch, sha):
        remove_images(host, sha)
        return
    try:
        start(host, sha)
    except Exception:
        if previous:
            start(host, previous)
        else:
            compose(host, sha, "down", "--volumes")
            (ROUTES / f"{host}.yaml").unlink(missing_ok=True)
        raise
    if previous:
        remove_images(host, previous)
    print(f"Published {sha} at https://{host}.money.betz.coffee")


def reconcile():
    active = heads()
    ROUTES.mkdir(exist_ok=True)
    STATE.mkdir(exist_ok=True)
    for path in STATE.iterdir():
        host, sha = path.name, path.read_text()
        if host not in active:
            (ROUTES / f"{host}.yaml").unlink(missing_ok=True)
            compose(host, sha, "down", "--volumes")
            path.unlink()
            remove_images(host, sha)
    failed = False
    for host, (branch, sha) in active.items():
        path = STATE / host
        previous = path.read_text() if path.exists() else None
        try:
            if previous != sha and passed(branch, sha):
                deploy(host, branch, sha, previous)
        except (OSError, ValueError, subprocess.CalledProcessError) as error:
            print(f"Preview {host}: {error}", file=sys.stderr)
            failed = True
    return not failed


if __name__ == "__main__":
    sys.exit(0 if reconcile() else 1)
