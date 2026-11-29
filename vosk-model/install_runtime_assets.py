#!/usr/bin/env python3
"""Install the ignored Vosk runtime assets required by the PWA."""

import hashlib
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
SPEECH = REPO / "Memverse.Pwa" / "wwwroot" / "speech"
ENGINE_URL = "https://unpkg.com/vosk-browser@0.0.8/dist/vosk.js"
ENGINE_SHA256 = "29504515526e974f4cb053cf08811c4de5fb2a74007c0a5a957db50eaa8d5d0c"
LICENSE_URL = "https://raw.githubusercontent.com/ccoreilly/vosk-browser/v0.0.8/COPYING"
LICENSE_SHA256 = "bb618af833c817ab01c1564bd3ec75ba4b4f9cf30910a4a2168e30a674ee8cc6"
NOTICE_URL = "https://raw.githubusercontent.com/ccoreilly/vosk-browser/v0.0.8/NOTICE"
NOTICE_SHA256 = "31dac6be41950e1c649686f51a1fe1b47c9cdcd993def80bd104f85df2badd5c"
MODEL_SOURCE_URL = "https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip"
MODEL_SOURCE_SHA256 = "30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498"
MODEL_ARCHIVE = ROOT / "build" / "custom-small-bible.tar.gz"


def sha256(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def download_verified(url, expected_sha256, destination):
    with tempfile.TemporaryDirectory(dir=destination.parent) as temporary:
        temporary_path = Path(temporary) / destination.name
        request = urllib.request.Request(
            url, headers={"User-Agent": "Memverse-runtime-asset-installer"}
        )
        with urllib.request.urlopen(request, timeout=60) as source, temporary_path.open("wb") as target:
            shutil.copyfileobj(source, target)
        if sha256(temporary_path) != expected_sha256:
            raise RuntimeError(f"Downloaded asset failed SHA-256 verification: {url}")
        temporary_path.replace(destination)


def main():
    if sys.version_info < (3, 11):
        raise SystemExit("Requires Python 3.11+")

    source_files = (ROOT / "rebuild.py", ROOT / "extra.dic")
    if not MODEL_ARCHIVE.is_file() or any(
        source.stat().st_mtime > MODEL_ARCHIVE.stat().st_mtime
        for source in source_files
    ):
        subprocess.run([sys.executable, str(ROOT / "rebuild.py")], check=True)
    if not MODEL_ARCHIVE.is_file():
        raise FileNotFoundError(f"Vosk model builder did not produce {MODEL_ARCHIVE}")

    SPEECH.mkdir(parents=True, exist_ok=True)
    shutil.copy2(MODEL_ARCHIVE, SPEECH / "vosk-model-small-en-us-0.15.tar.gz")
    download_verified(ENGINE_URL, ENGINE_SHA256, SPEECH / "vosk.js")
    download_verified(LICENSE_URL, LICENSE_SHA256, SPEECH / "LICENSE.txt")
    download_verified(NOTICE_URL, NOTICE_SHA256, SPEECH / "NOTICE.txt")
    third_party = f"""Offline speech dependencies

Vosk Browser 0.0.8
Source: https://github.com/ccoreilly/vosk-browser/tree/v0.0.8
Distribution: {ENGINE_URL}
SHA-256: {ENGINE_SHA256}
License: Apache License 2.0; see LICENSE.txt and NOTICE.txt.

Vosk small English (US) model 0.15, modified
Source: {MODEL_SOURCE_URL}
Original ZIP SHA-256: {MODEL_SOURCE_SHA256}
The model graph is rebuilt with additional Bible vocabulary; the acoustic model
is unchanged. See vosk-model/extra.dic and vosk-model/rebuild.py.
Bundled archive SHA-256: {sha256(MODEL_ARCHIVE)}
License: Apache License 2.0; see LICENSE.txt.
"""
    (SPEECH / "THIRD-PARTY.txt").write_text(third_party, encoding="utf-8")
    print(f"Installed Vosk runtime assets in {SPEECH}")


if __name__ == "__main__":
    main()
