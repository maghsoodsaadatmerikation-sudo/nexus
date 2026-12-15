#!/usr/bin/env python3
"""Preserve the actual live NEXUS Studio public code as an independent fallback.

This tool has no Render credentials, no deployment/rollback action, no private
user data and no claim of provider build artifact retention. It copies only a
fixed, reviewed Git source commit after matching the actual public HTTPS bytes.
"""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import tempfile
import zipfile
from png_pixels import pixel_digest
from studio_public_assets import FILES, PRE_DISCOVERY_FILES, PRE_COMPOSER_FILES
from studio_public_assets import HISTORICAL_LIVE_FILES, asset_limit, check_snapshot_tree

HERE = Path(__file__).resolve().parent
SCRIPT = HERE / "studio-static-release-gate.py"
_spec = importlib.util.spec_from_file_location("nexus_static_release_gate", SCRIPT)
gate = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(gate)

# Compare all reviewed files with fixed-origin HTTPS fetch, strict
# MIME/size bounds and no credential or redirect support.
_obs_spec = importlib.util.spec_from_file_location(
    "nexus_studio_complete_origin", HERE / "studio-full-origin-observer.py"
)
origin = importlib.util.module_from_spec(_obs_spec)
_obs_spec.loader.exec_module(origin)

LIVE_COMMIT = "9fbc04c5d9c2e228944f510c0fd5ddf4e46788f5"
LIVE_DEPLOY = "dep-dcgd5suc6qcc73ei0h6g"
SNAPSHOTS = {
    ("d9509fb3a2d4f9b7095197eea420661f2525f957", "dep-dcfsknugekts73e8ic6g"): PRE_DISCOVERY_FILES,
    ("ee735bd3dda51e9c7a825bf2d2d5d7a90434340f", "dep-dcfp15avcj2c73dvvfq0"): PRE_DISCOVERY_FILES,
    ("669fea000732e2e33e94776b085d08c462eefaa1", "dep-dc9s1pp7lnhs739jq91g"): PRE_DISCOVERY_FILES,
    ("0a19fc2a2e4f184d908cbbaa6c329b21fc56ebb2", "dep-dcft6bgm7kps73fhjvr0"): PRE_DISCOVERY_FILES,
    ("0e68edbfe1b5d262ef3e02d06839b45764bd8177", "dep-dcg4eieq1p3s73eo8sf0"): PRE_DISCOVERY_FILES,
    (LIVE_COMMIT, LIVE_DEPLOY): FILES,
    ("8a9780d2727b095da3c3662ccb284badd5d2c6d3", "dep-dc8kj26q1p3s738ddmcg"): PRE_DISCOVERY_FILES,
    ("9af7c2f544426ce8f7e9f98c2abcb0b0c5045d4f", "dep-dc80vh3m8hqs73dsc3h0"): PRE_COMPOSER_FILES,
    ("906f0530aa9ce5a9150265f9540e21bafd0920aa", "dep-dc75f640916s73el2200"): PRE_COMPOSER_FILES,
    ("c3d6b04978502e7047e8caea95ef8bbf11c93e3b", "dep-dc6igvh7lnhs73f9cod0"): PRE_COMPOSER_FILES,
    ("826c91e2053f716b9aa7e40713f3c568e5272eba", "dep-dc0j4sh7lnhs738r3r00"): HISTORICAL_LIVE_FILES,
}
SERVICE = "srv-dbrjurc9v7es73cqe0v0"
WORKSPACE = "tea-dabhioe10ojc73acbs8g"
SCHEMA = "nexus.studio.live-source-fallback.v2"
BUNDLE = "nexus-studio-previous-live-source"
MAX_RESULT = 10_000


def sha(data):
    return hashlib.sha256(data).hexdigest()


def check_old_root(root):
    root = Path(root).resolve(strict=True)
    rev = subprocess.check_output(
        ["git", "rev-parse", "HEAD"], cwd=root, timeout=8, text=True).strip()
    if rev != LIVE_COMMIT:
        raise ValueError("BLOCKED: checkout does not match the pinned live Git SHA")
    source = root / "public/studio"
    # Refuse private/unlisted files and any symlinks; allow the separate
    # PDF worker's bounded 1.3MB maximum.
    reviewed_paths = check_snapshot_tree(source, FILES)
    assets = {name: reviewed_paths[name].read_bytes() for name in FILES}
    if b"const EXPECTED_SHA256='" + sha(assets["index.html"]).encode() + b"'" not in \
            assets["service-worker.js"]:
        raise ValueError("BLOCKED: historical worker does not pin historical HTML")
    return assets


def compare_live(assets, fetch=None):
    fetch = fetch or origin.fetch_live
    statuses = {}
    for name in FILES:
        try:
            current = fetch(name)
        except Exception:
            statuses[name] = "UNREACHABLE"
        else:
            if current == assets[name]:
                statuses[name] = "MATCH"
            elif name in ("icons/nexus-192.png", "icons/nexus-512.png"):
                # Render may reencode PNG container bytes; accept only if every
                # decoded RGBA pixel is identical. Never relax JS/HTML/SW bytes.
                size = 192 if "192" in name else 512
                try:
                    statuses[name] = (
                        "PIXEL_MATCH" if pixel_digest(current, size, size) ==
                        pixel_digest(assets[name], size, size) else "DRIFT")
                except ValueError:
                    statuses[name] = "DRIFT"
            else:
                statuses[name] = "DRIFT"
    return statuses


def archive(assets, target):
    target = gate.path_is_new_external(target)
    with zipfile.ZipFile(target, "x", compression=zipfile.ZIP_STORED,
                         allowZip64=False) as dst:
        for name in sorted(assets):
            info = zipfile.ZipInfo(f"{BUNDLE}/{name}", date_time=gate.STAMP)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            info.compress_type = zipfile.ZIP_STORED
            dst.writestr(info, assets[name])
    return target


def make_report(assets, statuses, zip_sha):
    if set(statuses) != set(FILES):
        raise ValueError("BLOCKED: incomplete public observation")
    if set(assets) != set(FILES):
        raise ValueError("BLOCKED: unexpected fallback asset set")
    if not re.fullmatch(r"[0-9a-f]{64}", zip_sha):
        raise ValueError("BLOCKED: invalid package digest")
    for name, result in statuses.items():
        if result not in (("MATCH", "PIXEL_MATCH") if name in
                          ("icons/nexus-192.png", "icons/nexus-512.png")
                          else ("MATCH",)):
            raise ValueError("BLOCKED: code or visual pixels differ from source")
    return {
        "schema": SCHEMA,
        "live_service_id_at_snapshot": SERVICE,
        "render_workspace_id_at_snapshot": WORKSPACE,
        "current_live_deploy_at_snapshot": LIVE_DEPLOY,
        "source_commit": LIVE_COMMIT,
        "origin": gate.ORIGIN,
        "origin_matches_pinned_live_source": True,
        "png_icons_compared_by_rgba_pixels": True,
        "observed_paths": [{"path": name, "status": statuses[name]}
                           for name in FILES],
        "reviewed_file_count": len(FILES),
        "source_assets": {name: {"bytes": len(assets[name]), "sha256": sha(assets[name])}
                          for name in sorted(assets)},
        "archive_sha256": zip_sha,
        "data_included": "public_static_source_only",
        "provider_metadata_rechecked_during_workflow": False,
        "rollback_render_build_artifact_confirmed": False,
        "rollback_action_available_in_connector": False,
        "actual_rollback_executed": False,
        "production_deploy_executed": False,
        "real_user_archive_recovered": False,
        "no_new_service_or_cost": True,
        "authority": "none",
    }


def build(old_root, dest_zip, dest_report, fetch=None):
    dest_zip = gate.path_is_new_external(dest_zip)
    dest_report = gate.path_is_new_external(dest_report)
    if dest_zip == dest_report:
        raise ValueError("BLOCKED: outputs share same path")
    assets = check_old_root(old_root)
    statuses = compare_live(assets, fetch)
    if any(value not in (("MATCH", "PIXEL_MATCH") if name in
            ("icons/nexus-192.png", "icons/nexus-512.png") else ("MATCH",))
            for name, value in statuses.items()):
        # Only reviewed public filenames and bounded result codes. No response
        # body, URL query, user content or server error text is logged.
        print("LIVE SOURCE MISMATCH: " + json.dumps(
            [{"path": name, "status": statuses[name]} for name in FILES
             if statuses[name] not in ("MATCH", "PIXEL_MATCH")], sort_keys=True), file=sys.stderr)
        raise ValueError("BLOCKED: live public HTML/worker/assets do not match proposed fallback")
    try:
        archive(assets, dest_zip)
        result = make_report(assets, statuses, sha(dest_zip.read_bytes()))
        dest_report.write_text(json.dumps(result, indent=2, sort_keys=True) + "\n")
    except Exception:
        if dest_zip.is_file():
            dest_zip.unlink()
        if dest_report.is_file():
            dest_report.unlink()
        raise
    verify(dest_zip, dest_report)
    return result


def snapshot_files(manifest):
    commit = manifest.get("source_commit")
    deploy = manifest.get("current_live_deploy_at_snapshot")
    if isinstance(commit, str) and isinstance(deploy, str) and (commit, deploy) in SNAPSHOTS:
        return SNAPSHOTS[commit, deploy]
    raise ValueError("BLOCKED: unknown source/deploy snapshot")


def verify(zip_path, manifest_path):
    zip_path, manifest_path = Path(zip_path), Path(manifest_path)
    if zip_path.is_symlink() or not zip_path.is_file() or \
            zip_path.stat().st_size > gate.MAX_ZIP or \
            manifest_path.is_symlink() or not manifest_path.is_file() or \
            manifest_path.stat().st_size > MAX_RESULT:
        raise ValueError("BLOCKED: invalid fallback files")
    manifest = json.loads(manifest_path.read_text())
    if set(manifest) != {
        "schema", "live_service_id_at_snapshot", "render_workspace_id_at_snapshot",
        "current_live_deploy_at_snapshot", "source_commit", "origin",
        "origin_matches_pinned_live_source", "png_icons_compared_by_rgba_pixels",
        "observed_paths", "reviewed_file_count", "source_assets", "archive_sha256",
        "data_included", "provider_metadata_rechecked_during_workflow",
        "rollback_render_build_artifact_confirmed", "rollback_action_available_in_connector",
        "actual_rollback_executed", "production_deploy_executed",
        "real_user_archive_recovered", "no_new_service_or_cost", "authority",
    }:
        raise ValueError("BLOCKED: unreviewed report fields")
    files = snapshot_files(manifest)
    if manifest.get("schema") != SCHEMA or \
            manifest.get("live_service_id_at_snapshot") != SERVICE or \
            manifest.get("render_workspace_id_at_snapshot") != WORKSPACE or \
            manifest.get("data_included") != "public_static_source_only" or \
            manifest.get("provider_metadata_rechecked_during_workflow") is not False or \
            manifest.get("rollback_action_available_in_connector") is not False or \
            manifest.get("real_user_archive_recovered") is not False or \
            manifest.get("no_new_service_or_cost") is not True or \
            manifest.get("origin") != gate.ORIGIN or \
            manifest.get("origin_matches_pinned_live_source") is not True or \
            manifest.get("authority") != "none" or \
            manifest.get("actual_rollback_executed") is not False or \
            manifest.get("production_deploy_executed") is not False or \
            manifest.get("rollback_render_build_artifact_confirmed") is not False or \
            manifest.get("archive_sha256") != sha(zip_path.read_bytes()) or \
            manifest.get("reviewed_file_count") != len(files):
        raise ValueError("BLOCKED: fallback evidence/authority invalid")
    if set(manifest.get("source_assets", {})) != set(files):
        raise ValueError("BLOCKED: complete source asset inventory required")
    with zipfile.ZipFile(zip_path) as zipped:
        infos = zipped.infolist()
        if len(infos) != len(files):
            raise ValueError("BLOCKED: unexpected fallback member count")
        assets = {}
        for member in infos:
            if not member.filename.startswith(BUNDLE + "/") or \
                    member.filename[len(BUNDLE)+1:] not in files or \
                    member.filename[len(BUNDLE)+1:] in assets or \
                    member.is_dir() or member.compress_type != zipfile.ZIP_STORED or \
                    not stat.S_ISREG(member.external_attr >> 16) or \
                    member.file_size > asset_limit(member.filename[len(BUNDLE)+1:]):
                raise ValueError("BLOCKED: unsafe fallback entry")
            assets[member.filename[len(BUNDLE)+1:]] = zipped.read(member)
    if set(assets) != set(files):
        raise ValueError("BLOCKED: missing reviewed source files")
    expected = {name: {"bytes": len(data), "sha256": sha(data)}
                for name, data in sorted(assets.items())}
    if manifest.get("source_assets") != expected:
        raise ValueError("BLOCKED: fallback ZIP asset hashes differ")
    observed = manifest.get("observed_paths")
    if not isinstance(observed, list) or len(observed) != len(files):
        raise ValueError("BLOCKED: missing public live source match")
    for expected_name, item in zip(files, observed):
        if not isinstance(item, dict) or item.get("path") != expected_name or \
                item.get("status") not in (("MATCH", "PIXEL_MATCH") if
                expected_name in ("icons/nexus-192.png", "icons/nexus-512.png")
                else ("MATCH",)):
            raise ValueError("BLOCKED: exact code / RGBA icon evidence invalid")
    if manifest.get("png_icons_compared_by_rgba_pixels") is not True:
        raise ValueError("BLOCKED: png pixel evidence absent")
    return manifest


def main():
    p = argparse.ArgumentParser(description=__doc__)
    options = p.add_mutually_exclusive_group(required=True)
    options.add_argument("--build", action="store_true")
    options.add_argument("--verify", action="store_true")
    p.add_argument("--old-root", type=Path)
    p.add_argument("--zip", type=Path, required=True)
    p.add_argument("--report", type=Path, required=True)
    args = p.parse_args()
    try:
        if args.build:
            if not args.old_root:
                raise ValueError("BLOCKED: source checkout is required")
            result = build(args.old_root, args.zip, args.report)
            print("LIVE STATIC SOURCE FALLBACK VERIFIED, NO DEPLOY: " + result["archive_sha256"])
        else:
            verify(args.zip, args.report)
            print("SOURCE FALLBACK ZIP INTEGRITY: PASS (not production restoration)")
    except (OSError, subprocess.SubprocessError, ValueError, TypeError, KeyError,
            json.JSONDecodeError, zipfile.BadZipFile) as e:
        print("LIVE FALLBACK: BLOCKED (" + type(e).__name__ + ")", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
