#!/usr/bin/env python3
"""Rebuild the Vosk model on Linux x86_64 (including WSL2), using Python 3.11+.

Run: python3 vosk-model/rebuild.py
Downloads are cached in vosk-model/cache; each build is saved in vosk-model/build.
"""

import hashlib
import json
import os
import platform
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
import zipfile
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / "cache"
MODEL = "vosk-model-small-en-us-0.15"
KALDI_REV = "e02e35f0254bb033fab73d1df99fc34123e31d56"
ASSETS = {
    "vosk-compile-kit.tar.gz": (
        "https://alphacephei.com/vosk-colab/vosk-model-small-en-us-0.15-compile-colab.tar.gz",
        "eff0ca3bc1e1f6afc47e8d51fb410081119bce51ce555b66dce75875198ed57b",
    ),
    "vosk-stock-model.zip": (
        "https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip",
        "30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498",
    ),
    "kaldi-source.tar.gz": (
        f"https://codeload.github.com/kaldi-asr/kaldi/tar.gz/{KALDI_REV}",
        "fd77fa31e8f21ccbc050bd0ee9ab80e3e0d83ad827b4e5a4d9a4cf7144ff62c1",
    ),
    # Pin the re-release with upstream's OpenSSL build-prefix hardening.
    "micromamba": (
        "https://github.com/mamba-org/micromamba-releases/releases/download/2.10.0-0/micromamba-linux-64",
        "443d1d661dae658b6759b11202ab3f914678e4a0fff571d27c0d574182d1b520",
    ),
}


def sha256(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def download(name):
    url, expected = ASSETS[name]
    path = CACHE / name
    if not path.exists():
        print(f"Downloading {url}", flush=True)
        with tempfile.TemporaryDirectory(dir=CACHE) as temporary:
            partial = Path(temporary) / name
            request = urllib.request.Request(url, headers={"User-Agent": "Memverse-Vosk-builder"})
            with urllib.request.urlopen(request, timeout=60) as source, partial.open("wb") as target:
                shutil.copyfileobj(source, target)
            if sha256(partial) != expected:
                raise RuntimeError(f"Incorrect SHA-256 for downloaded {name}")
            partial.replace(path)
    elif sha256(path) != expected:
        raise RuntimeError(f"Incorrect SHA-256 for cached {path}")
    return path


def unpack(archive, name):
    destination = CACHE / name
    if destination.exists():
        return destination
    with tempfile.TemporaryDirectory(dir=CACHE) as temporary:
        extracted = Path(temporary) / name
        extracted.mkdir()
        if archive.suffix == ".zip":
            with zipfile.ZipFile(archive) as source:
                if any(p.is_absolute() or ".." in p.parts for p in map(PurePosixPath, source.namelist())):
                    raise RuntimeError(f"Unsafe archive path in {archive.name}")
                source.extractall(extracted)
        else:
            with tarfile.open(archive, "r:gz") as source:
                members = source.getmembers()
                for member in members:
                    path = PurePosixPath(member.name)
                    if path.is_absolute() or ".." in path.parts:
                        raise RuntimeError(f"Unsafe archive path: {member.name}")
                source.extractall(extracted, members=[m for m in members if m.isdir() or m.isfile()])
                for member in members:
                    if not member.issym():
                        continue
                    link = extracted / member.name
                    root = (extracted / PurePosixPath(member.name).parts[0]).resolve()
                    if Path(member.linkname).is_absolute() or not (link.parent / member.linkname).resolve().is_relative_to(root):
                        continue
                    link.parent.mkdir(parents=True, exist_ok=True)
                    link.symlink_to(member.linkname)
        extracted.rename(destination)
    return destination


def main():
    if len(sys.argv) != 1:
        raise SystemExit("Run without arguments: python3 vosk-model/rebuild.py")
    if platform.system() != "Linux" or platform.machine() not in ("x86_64", "amd64") or sys.version_info < (3, 11):
        raise SystemExit("Requires Python 3.11+ on Linux x86_64 or WSL2")

    CACHE.mkdir(parents=True, exist_ok=True)
    kit = unpack(download("vosk-compile-kit.tar.gz"), "compile-kit") / f"{MODEL}-compile-colab"
    stock = unpack(download("vosk-stock-model.zip"), "stock") / MODEL
    kaldi = unpack(download("kaldi-source.tar.gz"), "kaldi") / f"kaldi-{KALDI_REV}"
    mamba = download("micromamba")
    mamba.chmod(mamba.stat().st_mode | 0o100)
    environment = CACHE / "build-env"
    if not environment.exists():
        subprocess.run(
            [str(mamba), "create", "--yes", "--prefix", str(environment), "--channel", "conda-forge",
             "--strict-channel-priority", "kaldi=5.5.1172", "openfst=1.8.4", "ngram=1.3.17", "python=3.11.18"],
            env={**os.environ, "MAMBA_ROOT_PREFIX": str(CACHE / "mamba-root")}, check=True,
        )
    if not all((environment / "bin" / tool).is_file() for tool in ("fstinfo", "ngramread", "fstarcsort", "fstconvert")):
        raise RuntimeError(f"Incomplete toolchain at {environment}; remove it and rerun")

    env = os.environ.copy()
    env["PATH"] = str(environment / "bin") + os.pathsep + env.get("PATH", "")
    env["LD_LIBRARY_PATH"] = os.pathsep.join(filter(None, (
        str(environment / "lib/fst"), str(environment / "lib"), env.get("LD_LIBRARY_PATH")
    )))
    env.update(LC_ALL="C", OMP_NUM_THREADS="2")
    builds = ROOT / "build"
    builds.mkdir(exist_ok=True)
    output = Path(tempfile.mkdtemp(prefix="build-", dir=builds))
    work = output / "work"
    work.mkdir()
    (work / "utils").symlink_to(kaldi / "egs/wsj/s5/utils")
    (work / "steps").symlink_to(kaldi / "egs/wsj/s5/steps")
    (work / "path.sh").write_text("export LC_ALL=C\n", encoding="utf-8")
    shutil.copytree(kit / "db/phone", work / "data/dict")
    shutil.copytree(kit / "exp/tdnn", work / "exp/tdnn")

    lexicon = {}
    extra = ROOT / "extra.dic"
    for path in (kit / "db/en.dic.orig", extra):
        for line in path.read_text(encoding="utf-8").splitlines():
            word, *phones = line.split()
            lexicon.setdefault(word, []).append(" ".join(phones))
    (work / "data/dict/lexicon.txt").write_text(
        "".join(f"{word} {phones}\n" for word, variants in lexicon.items() for phones in variants),
        encoding="utf-8",
    )
    print(f"Prepared {len(lexicon)} dictionary words", flush=True)
    language_model = kit / "db/en-50k-0.4-android.lm.gz"

    def run(*command, **kwargs):
        subprocess.run(command, cwd=work, env=env, check=True, **kwargs)

    run("bash", "utils/prepare_lang.sh", "data/dict", "[unk]", "data/lang_local", "data/lang")
    run("bash", "utils/mkgraph_lookahead.sh", "--self-loop-scale", "1.0", "data/lang",
        "exp/tdnn", str(language_model), "exp/tdnn/lgraph")

    graph = work / "exp/tdnn/lgraph"
    grammar, words_file = graph / "Gr.fst", graph / "words.txt"
    if not grammar.exists() or grammar.stat().st_size == 0:
        # Kaldi can reuse a label for both sentence boundaries, producing an empty FST.
        rows = [line.split() for line in words_file.read_text(encoding="utf-8").splitlines()]
        ids = {word: int(value) for word, value in rows}
        if ids["<s>"] == ids["</s>"]:
            next_id = max(ids.values()) + 1
            words_file.write_text(
                "".join(f"{word} {next_id if word == '</s>' else value}\n" for word, value in rows),
                encoding="utf-8",
            )
        pipeline = (
            'gzip -dc "$1" | ngramread --OOV_symbol="[unk]" --symbols="$2" --ARPA | '
            'fstarcsort --sort_type=ilabel | fstconvert --fst_type=ngram > "$3"'
        )
        run("bash", "-o", "pipefail", "-c", pipeline, "repair-grammar",
            str(language_model), str(words_file), str(grammar))
    for fst in (graph / "HCLr.fst", grammar):
        run("fstinfo", str(fst), stdout=subprocess.DEVNULL)
    words = {line.split()[0] for line in words_file.read_text(encoding="utf-8").splitlines()}
    missing = lexicon.keys() - words
    if missing:
        raise RuntimeError(f"Graph is missing dictionary words: {sorted(missing)[:20]}")

    model = output / MODEL
    shutil.copytree(stock, model)
    for name in ("HCLr.fst", "Gr.fst", "words.txt", "phones.txt", "disambig_tid.int", "phones/word_boundary.int"):
        shutil.copy2(graph / name, model / "graph" / name)
    if sha256(model / "am/final.mdl") != sha256(stock / "am/final.mdl"):
        raise RuntimeError("The acoustic model changed")
    archive = output / "custom-small-bible.tar.gz"
    with tarfile.open(archive, "w:gz") as bundle:
        bundle.add(model, arcname=model.name)
    runtime_archive = ROOT / "build" / "custom-small-bible.tar.gz"
    shutil.copy2(archive, runtime_archive)
    summary = {
        "graphWords": len(words), "missingDictionaryWords": len(missing),
        "extraDictionaryWords": len({line.split()[0] for line in extra.read_text(encoding="utf-8").splitlines()}),
        "acousticModelUnchanged": True, "extraDictionarySha256": sha256(extra),
        "archiveBytes": runtime_archive.stat().st_size, "archive": str(runtime_archive),
    }
    (output / "build-summary.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, indent=2), flush=True)


if __name__ == "__main__":
    main()
