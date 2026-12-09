# UL Navigator AI for Android

This is a small [Trusted Web Activity (TWA)](https://developer.chrome.com/docs/android/trusted-web-activity/) launcher for the existing HTTPS app at **https://ul-navigator-ai.vercel.app/**. Google's `android-browser-helper` supplies the launcher. The supported browser renders the website and owns its web storage; this project does not embed a custom WebView, store service credentials, or request native permissions.

The compass is the project's original mark, shared with the web client. UL Navigator AI remains an independent student project; it is not an official University of Limerick application.

## Release identity and toolchain

| Setting | Value |
| --- | --- |
| Release application ID | `com.jemmziray.ulnavigatorai` |
| App name | UL Navigator AI |
| First release | `versionCode 1`, `versionName 1.0.0` |
| Minimum / compile / target SDK | 26 / 36 / 36 |
| JDK | 17 |
| Android Gradle plugin | 8.13.2 |
| Gradle wrapper | 8.14.8, with a pinned distribution SHA-256 |
| SDK Build Tools | 35.0.0 |
| Android Browser Helper | 2.8.0 |
| Debug application ID | `com.jemmziray.ulnavigatorai.debug` |

[AGP 8.13's compatibility table](https://developer.android.com/build/releases/agp-8-13-0-release-notes) supports API 36.1 and requires Gradle 8.13 or later and JDK 17. This project uses the [8.14.8 security patch](https://docs.gradle.org/8.14.8/release-notes.html), rather than the minimum Gradle version. Browser Helper is pinned to its [2.8.0 stable release](https://github.com/GoogleChrome/android-browser-helper/releases/tag/android-browser-helper-2.8.0).

## Build on GitHub Actions

The **Android preview build** workflow runs for changes to `android/**` or its workflow file on `main`, `feat/google-play-ul-navigator`, and pull requests. It can also be started manually once available to GitHub. It uses GitHub's hosted Ubuntu runner, JDK 17, the checked-in wrapper, and the required SDK components. Action versions are pinned to verified release commit SHAs.

The workflow runs Android release lint, builds the release bundle and debug APK, verifies that the release bundle has no JAR signature, and provides three downloadable artifacts for 14 days:

- **`ul-navigator-ai-UNSIGNED-release-aab`** contains `ul-navigator-ai-unsigned.aab`. This requires the owner's upload-key signature before it can be uploaded to Play Console.
- **`ul-navigator-ai-DEBUG-preview-apk`** contains an installable development APK and its public signing-certificate report. A temporary runner debug key signs this APK. The key is not uploaded and is not the production identity.
- **`ul-navigator-ai-android-build-reports`** contains available lint reports, source-commit metadata, and the two output SHA-256 hashes.

CI has read-only repository permissions, does not use signing secrets, does not publish to Play, and does not publish Gradle Build Scans. It uses the basic GitHub cache provider. SDK installation does not automatically accept an unexpected licence prompt.

## Build locally

Open this `android/` directory in an Android Studio version that supports AGP 8.13. Use JDK 17 and install Android SDK Platform 36 and Build Tools 35.0.0 through Android Studio's SDK Manager, reviewing its terms yourself. Configure the SDK with Android Studio's local settings or `ANDROID_HOME`; do not commit `local.properties`.

From this directory:

```bash
./gradlew --no-daemon :app:lintRelease :app:bundleRelease :app:assembleDebug
python3 scripts/prepare_artifacts.py
```

On Windows, use `gradlew.bat` instead of `./gradlew`, and `py -3` if Python is installed through the Windows launcher. The Gradle wrapper downloads the pinned distribution on first use and verifies its checksum. It does not install a JDK or accept SDK licences.

Build outputs are:

```text
app/build/outputs/bundle/release/app-release.aab   (unsigned)
app/build/outputs/apk/debug/app-debug.apk          (development only)
build/distribution/ul-navigator-ai-unsigned.aab    (labelled copy)
build/distribution/ul-navigator-ai-debug.apk       (labelled copy)
```

Debug builds can be installed alongside the release app because they have a `.debug` application ID. A new clean CI runner generally creates a different debug signing key. If a debug update fails with a signature mismatch, uninstall the earlier debug app before installing the new one. Do not uninstall the production app to work around a debug signing issue.

## Sign the release bundle privately

There is deliberately no release signing configuration in this repository. An unsigned AAB is a build result, not a Play-upload-ready release.

1. Use Android Studio's **Build > Generate Signed App Bundle / APK > Android App Bundle** flow with the owner's upload keystore. Keep the keystore and recovery information in secure storage outside the checkout.
2. If the owner has no upload key, create and back it up through that owner-controlled signing flow. Do not substitute the CI debug key.
3. Configure Play App Signing in Play Console. The owner reviews any required Play agreements there. Google uses the app signing key for distributed APKs; the upload key authenticates bundle uploads.
4. Sign the release bundle locally and verify it before uploading.

An existing unsigned bundle can also be signed with JDK `jarsigner`. The example paths and alias below must be replaced with the owner's actual values. Passwords are entered at the prompts, not placed on the command line or in Git:

```bash
jarsigner -keystore /private/keys/ul-navigator-upload.jks \
  -signedjar /private/releases/ul-navigator-ai-upload-signed.aab \
  build/distribution/ul-navigator-ai-unsigned.aab upload
jarsigner -verify -verbose -certs /private/releases/ul-navigator-ai-upload-signed.aab
```

Use the [Android signing guide](https://developer.android.com/studio/publish/app-signing) for key creation and recovery. Signing materials and release artifacts are ignored under `android/`. Do not upload keys or passwords as GitHub artifacts.

## Connect the website to the signing certificate

The Android manifest already declares the app-to-site relationship and an HTTPS App Link for `ul-navigator-ai.vercel.app`. The website must also declare the correct package and **signing-certificate SHA-256** at:

**https://ul-navigator-ai.vercel.app/.well-known/assetlinks.json**

### The exact production fingerprint required

For installs distributed through Google Play, use the SHA-256 under **App signing key certificate** in the app's **App integrity / Play App Signing** section. Copy the full colon-separated, 32-byte value exactly. Do not use the upload-key fingerprint or a CI debug fingerprint in its place. If Play uses more than one app signing certificate after a key upgrade, include the appropriate fingerprints that Play identifies for installed versions.

**The production certificate has not been supplied to this project, so no fingerprint is invented here.** The web client's `ANDROID_APP_CERT_SHA256` setting must contain the verified public app-signing SHA-256 fingerprint, or comma-separated verified fingerprints. Until that is configured and deployed, the endpoint fails closed with an empty statement list. The launcher can fall back to a visible browser Custom Tab; verified full-screen TWA behavior is not yet established.

The resulting production statement must have this structure. The descriptive placeholder below is documentation, not a file to deploy:

```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "com.jemmziray.ulnavigatorai",
      "sha256_cert_fingerprints": ["ACTUAL PLAY APP SIGNING CERTIFICATE SHA-256"]
    }
  }
]
```

The endpoint must be publicly reachable over HTTPS with HTTP 200 and JSON content, without redirects or authentication. Follow [Android's website association documentation](https://developer.android.com/training/app-links/configure-assetlinks).

The debug APK is a different package (`com.jemmziray.ulnavigatorai.debug`) and uses a different certificate. Its Actions artifact includes the actual public debug certificate for that build. Verifying a debug TWA would require a separate website statement for that debug package and certificate; do not put it into the production package's fingerprint setting. A Custom Tab is the expected preview until a matching association is established.

## Before a Play release

- Complete Play Console setup and truthful store, privacy, Data safety, content-rating, audience, and app-access declarations based on the web app and backend's actual behavior. No native permissions does not mean the web service collects no data.
- Install the Play-distributed test build on a physical Android device after setting the production certificate association. Verify full-screen launch, deep links, Back behavior, and external links.
- Exercise course/module browsing, AI replies and source links, semester saving, and browser persistence with the production backend.
- Verify slow-network, backend-unavailable, and offline behavior. The web service worker's fallback is an offline explanation, not offline AI or a cached copy of conversations.
- Confirm the logo and app description clearly describe an independent student project, and complete any closed-test requirements shown for this developer account.

On Android 12 or later, App Link diagnostics are available through:

```bash
adb shell pm verify-app-links --re-verify com.jemmziray.ulnavigatorai
adb shell pm get-app-links com.jemmziray.ulnavigatorai
```

Do not disable Digital Asset Links verification to make a release appear verified. For more detail, see the [official TWA integration guide](https://developer.chrome.com/docs/android/trusted-web-activity/integration-guide).

## Wrapper provenance

`gradlew`, `gradlew.bat`, and `gradle/wrapper/gradle-wrapper.jar` were copied unchanged from the official [Gradle v8.14.8 repository](https://github.com/gradle/gradle/tree/v8.14.8). Gradle's upstream licence is included in `gradle/WRAPPER-LICENSE.txt`. The wrapper JAR SHA-256 matches Gradle's [published checksum](https://gradle.org/release-checksums/):

`ad16bca46cb71bb5887c546860d93992aeee35c1fdaf4a242b0a612375d937e0`

The binary distribution checksum is pinned separately in `gradle-wrapper.properties`. Both local and CI builds use that wrapper.
