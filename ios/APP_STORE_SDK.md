# iOS App Store SDK

Checked on 27 November 2026 against this machine and Apple's submission requirements.

## Current toolchain

| Item | Value |
| --- | --- |
| Xcode | 26.5 (build 17F42) |
| iOS SDK | 26.5 |
| macOS | 26.3 (build 25D125) |
| React Native | 0.83.10 |
| Hermes | 0.14.1 (`hermes-engine` prebuilt, Hermes stays enabled) |
| Deployment target | iOS 15.1 |
| App version | 1.0.2 (`CFBundleShortVersionString`) |
| Build number | 3 (`CFBundleVersion`) |
| Device families | iPhone and iPad (`TARGETED_DEVICE_FAMILY = 1,2`) |

This build is compatible with today's App Store rule. Since 28 April 2026, new uploads must be built with the iOS 26 SDK or later. Xcode 26.5 satisfies that. No dependency upgrade is required for the current upload.

## April 2027 requirement

App Store Connect reports this on the 1.0 (2) archive because the app binary was linked with the iOS 26.5 SDK (`LC_BUILD_VERSION` sdk 26.5). Starting April 2027, iOS and iPadOS uploads must be built with the iOS 27 SDK or later, which ships in Xcode 27 or later. There is no project setting, Podfile flag, or Info.plist key that changes that stamp.

Xcode 27.2 is the current stable release and includes the iOS 27.2 SDK. It installs only on Apple silicon and only on macOS Tahoe 26.6 or later. This Mac is an M4 on macOS 26.3, so Xcode 27 cannot be installed until the OS is updated. Software Update currently offers:

- macOS Tahoe 26.7.3 (stays on the Tahoe 26 line and meets the 26.6 floor)
- macOS 27.2.1

Install macOS Tahoe 26.7.3, then install Xcode 27.2 from the Mac App Store, then archive again with that Xcode. The deployment target is already 15.1, which is inside Xcode 27’s supported range. Command Line Tools for Xcode 26.6 do not include the iOS 27 SDK and will not clear this warning.

Until April 2027, the existing iOS 26.5 archive can still be uploaded. The message is the upcoming requirement, not a rejection of the current SDK.

Sources:

- https://developer.apple.com/app-store/submitting/
- https://developer.apple.com/news/?id=k1mtkt1k
- https://developer.apple.com/documentation/xcode-release-notes/xcode-27-release-notes

## Version bump

Edit `Selorg/Version.xcconfig` and increment `CURRENT_PROJECT_VERSION` before each upload. `MARKETING_VERSION` is `1.0.2` because the 1.0.0 and 1.0.1 trains are closed. `Info.plist` reads both values from that file.

## Hermes dSYM

The prebuilt `hermesvm.framework` does not contain debug symbols. The matching symbols are published separately:

`https://repo1.maven.org/maven2/com/facebook/hermes/hermes-ios/0.14.1/hermes-ios-0.14.1-hermes-framework-dSYM-release.tar.gz`

`ios/scripts/copy-hermes-dsym.sh` downloads that archive (cached under `~/Library/Caches/Selorg/hermes-dsyms`), checks that the dSYM UUID matches the embedded `hermesvm` binary, and copies `hermesvm.framework.dSYM` into the archive. The Release device UUID for Hermes 0.14.1 is `B99B4F0D-1B56-3D94-940F-383F4F00C905`. The script fails the build if a future Hermes upgrade ships a different binary without matching symbols.
