"""Write manifest.json: the file Jellyfin reads from a plugin repository link.

Usage: make_manifest.py <zip file>
Reads VERSION, TAG and REPO from the environment (set by the release workflow), the notes of
this version from notes.md, and earlier releases from old/<tag>/ (zip, notes.md, date), so the
manifest lists every version and Jellyfin's Revision History shows them all.
"""
import datetime
import glob
import hashlib
import json
import os
import sys

PLUGIN_GUID = "2ecff2c1-7195-4cf3-a1f9-234f2e5bc81b"
TARGET_ABI = "12.4.0.0"  # lowest Jellyfin version this release supports

zip_path = sys.argv[1]
version = os.environ["VERSION"]
tag = os.environ.get("TAG", "v" + version)
repo = os.environ["REPO"]
owner = repo.split("/")[0]

changelog = "See the GitHub release notes."
if os.path.exists("notes.md"):
    with open("notes.md", encoding="utf-8") as f:
        changelog = f.read().strip() or changelog

def md5(path):
    with open(path, "rb") as f:
        return hashlib.md5(f.read()).hexdigest()


def version_key(v):
    return tuple(int(p) if p.isdigit() else 0 for p in v.split("."))


versions = [
    {
        "version": version,
        "changelog": changelog,
        "targetAbi": TARGET_ABI,
        "sourceUrl": f"https://github.com/{repo}/releases/download/{tag}/{os.path.basename(zip_path)}",
        "checksum": md5(zip_path),
        "timestamp": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
]

# Earlier releases, collected by the workflow.
for folder in sorted(glob.glob("old/*/")):
    old_tag = os.path.basename(folder.rstrip("/"))
    zips = glob.glob(os.path.join(folder, "jellyreel_*.zip"))
    if not zips:
        continue
    old_zip = zips[0]
    old_version = os.path.basename(old_zip)[len("jellyreel_"):-len(".zip")]
    if old_version == version or any(v["version"] == old_version for v in versions):
        continue
    notes = "See the GitHub release notes."
    notes_file = os.path.join(folder, "notes.md")
    if os.path.exists(notes_file):
        with open(notes_file, encoding="utf-8") as f:
            notes = f.read().strip() or notes
    stamp = ""
    date_file = os.path.join(folder, "date")
    if os.path.exists(date_file):
        with open(date_file, encoding="utf-8") as f:
            stamp = f.read().strip()
    versions.append({
        "version": old_version,
        "changelog": notes,
        "targetAbi": TARGET_ABI,
        "sourceUrl": f"https://github.com/{repo}/releases/download/{old_tag}/{os.path.basename(old_zip)}",
        "checksum": md5(old_zip),
        "timestamp": stamp or versions[0]["timestamp"],
    })

versions.sort(key=lambda v: version_key(v["version"]), reverse=True)

manifest = [
    {
        "guid": PLUGIN_GUID,
        "name": "JellyReel",
        "description": "Netflix-style look for the official Jellyfin apps, in Jellyfin colours.",
        "overview": "Home banner, wide focus panel, episode lists and TV previews for LG webOS, Samsung Tizen, web and phone.",
        "owner": owner,
        "category": "General",
        # Picture shown on the plugin's card in Jellyfin's catalog.
        "imageUrl": f"https://raw.githubusercontent.com/{repo}/{tag}/docs/images/jellyreel-thumb.png",
        # Newest first.
        "versions": versions,
    }
]

with open("manifest.json", "w", encoding="utf-8") as f:
    json.dump(manifest, f, indent=2)

print(json.dumps(manifest, indent=2))
