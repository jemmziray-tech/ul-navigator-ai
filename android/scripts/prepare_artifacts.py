#!/usr/bin/env python3
"""Label build outputs and reject an unexpectedly signed release bundle."""

import hashlib
import os
import shutil
from pathlib import Path
from zipfile import ZipFile


def main() -> None:
    android = Path(__file__).resolve().parents[1]
    bundle = android / "app/build/outputs/bundle/release/app-release.aab"
    debug_apk = android / "app/build/outputs/apk/debug/app-debug.apk"
    destination = android / "build/distribution"

    with ZipFile(bundle) as archive:
        names = archive.namelist()
        if "base/manifest/AndroidManifest.xml" not in names or "BundleConfig.pb" not in names:
            raise SystemExit("The release output is not an Android App Bundle.")
        signatures = [
            name for name in names
            if name.upper().startswith("META-INF/")
            and name.upper().endswith((".SF", ".RSA", ".DSA", ".EC"))
        ]
        if signatures:
            raise SystemExit("Refusing to label a signed bundle as unsigned.")

    with ZipFile(debug_apk) as archive:
        if "AndroidManifest.xml" not in archive.namelist():
            raise SystemExit("The debug output is not an Android APK.")

    destination.mkdir(parents=True, exist_ok=True)
    outputs = [
        (bundle, destination / "ul-navigator-ai-unsigned.aab"),
        (debug_apk, destination / "ul-navigator-ai-debug.apk"),
    ]
    checksums = []
    for source, target in outputs:
        shutil.copyfile(source, target)
        checksums.append(f"{hashlib.sha256(target.read_bytes()).hexdigest()}  {target.name}")
    (destination / "SHA256SUMS").write_text("\n".join(checksums) + "\n", encoding="utf-8")
    (destination / "BUILD-INFO.txt").write_text(
        "UL Navigator AI\n"
        "Release application ID: com.jemmziray.ulnavigatorai\n"
        "Debug application ID: com.jemmziray.ulnavigatorai.debug\n"
        "Release AAB: UNSIGNED; requires the owner's upload-key signature before Play upload.\n"
        "Debug APK: development only; signed by an ephemeral CI debug key.\n"
        "No signing keys are included in these artifacts.\n"
        f"Source commit: {os.environ.get('GITHUB_SHA', 'local build')}\n",
        encoding="utf-8",
    )
    print(f"Prepared unsigned AAB and debug APK in {destination}")


if __name__ == "__main__":
    main()
