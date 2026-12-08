"""Write manifest.json: the file Jellyfin reads from a plugin repository link.

Usage: make_manifest.py <zip file>
Reads VERSION, TAG, REPO and CHANGELOG from the environment (set by the release workflow).
"""
import datetime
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

with open(zip_path, "rb") as f:
    checksum = hashlib.md5(f.read()).hexdigest()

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
        "versions": [
            {
                "version": version,
                "changelog": changelog,
                "targetAbi": TARGET_ABI,
                "sourceUrl": f"https://github.com/{repo}/releases/download/{tag}/{os.path.basename(zip_path)}",
                "checksum": checksum,
                "timestamp": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            }
        ],
    }
]

with open("manifest.json", "w", encoding="utf-8") as f:
    json.dump(manifest, f, indent=2)

print(json.dumps(manifest, indent=2))
