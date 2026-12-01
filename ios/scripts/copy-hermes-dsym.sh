#!/bin/sh
# Copies the prebuilt Hermes dSYM that matches the hermesvm.framework embedded
# in this build. React Native publishes the symbols separately from the
# framework tarball, and Xcode does not pick them up on its own.
#
# Release device UUID for hermes-engine 0.14.1 (React Native 0.83.10):
# B99B4F0D-1B56-3D94-940F-383F4F00C905
# The script checks the embedded binary instead of assuming that UUID, so a
# future Hermes upgrade fails the archive if the symbols do not match.

set -eu

if [ "${PLATFORM_NAME:-}" != "iphoneos" ]; then
  echo "note: Skipping Hermes dSYM copy for platform ${PLATFORM_NAME:-unknown}"
  exit 0
fi

case "${CONFIGURATION:-}" in
  *Debug*) VARIANT="debug" ;;
  *Release*) VARIANT="release" ;;
  *)
    echo "error: Cannot map configuration '${CONFIGURATION:-}' to a Hermes dSYM variant." >&2
    exit 1
    ;;
esac

RN_PATH="${REACT_NATIVE_PATH:-${PODS_ROOT}/../../node_modules/react-native}"
VERSION_FILE="${RN_PATH}/sdks/hermes-engine/version.properties"
if [ ! -f "${VERSION_FILE}" ]; then
  echo "error: Hermes version file not found at ${VERSION_FILE}" >&2
  exit 1
fi

HERMES_VERSION="$(grep '^HERMES_VERSION_NAME=' "${VERSION_FILE}" | head -n 1 | cut -d= -f2- | tr -d '[:space:]')"
if [ -z "${HERMES_VERSION}" ]; then
  echo "error: HERMES_VERSION_NAME is empty in ${VERSION_FILE}" >&2
  exit 1
fi

EMBEDDED="${TARGET_BUILD_DIR}/${FRAMEWORKS_FOLDER_PATH}/hermesvm.framework/hermesvm"
XCFRAMEWORK_BIN="${PODS_ROOT}/hermes-engine/destroot/Library/Frameworks/universal/hermesvm.xcframework/ios-arm64/hermesvm.framework/hermesvm"

if [ -f "${EMBEDDED}" ]; then
  HERMES_BIN="${EMBEDDED}"
elif [ -f "${XCFRAMEWORK_BIN}" ]; then
  HERMES_BIN="${XCFRAMEWORK_BIN}"
else
  echo "error: hermesvm binary not found. Looked at:" >&2
  echo "error:   ${EMBEDDED}" >&2
  echo "error:   ${XCFRAMEWORK_BIN}" >&2
  exit 1
fi

FRAMEWORK_UUID="$(dwarfdump --uuid "${HERMES_BIN}" | awk '/\(arm64\)/ { print $2; exit }' | tr '[:lower:]' '[:upper:]')"
if [ -z "${FRAMEWORK_UUID}" ]; then
  echo "error: Could not read an arm64 UUID from ${HERMES_BIN}" >&2
  exit 1
fi

MAVEN_REPO="${ENTERPRISE_REPOSITORY:-https://repo1.maven.org/maven2}"
MAVEN_REPO="${MAVEN_REPO%/}"
TARBALL_NAME="hermes-ios-${HERMES_VERSION}-hermes-framework-dSYM-${VARIANT}.tar.gz"
CACHE_DIR="${HOME}/Library/Caches/Selorg/hermes-dsyms"
TARBALL="${CACHE_DIR}/${TARBALL_NAME}"
URL="${MAVEN_REPO}/com/facebook/hermes/hermes-ios/${HERMES_VERSION}/${TARBALL_NAME}"
EXTRACT_DIR="${CACHE_DIR}/extracted-${HERMES_VERSION}-${VARIANT}"
DSYM="${EXTRACT_DIR}/iphoneos/hermesvm.framework.dSYM"

mkdir -p "${CACHE_DIR}"
if [ ! -f "${TARBALL}" ]; then
  echo "note: Downloading Hermes ${VARIANT} dSYM ${HERMES_VERSION}"
  curl -fL --retry 3 --retry-delay 2 -o "${TARBALL}.partial" "${URL}"
  mv "${TARBALL}.partial" "${TARBALL}"
fi

if [ ! -d "${DSYM}/Contents/Resources/DWARF" ]; then
  mkdir -p "${EXTRACT_DIR}"
  tar -xzf "${TARBALL}" -C "${EXTRACT_DIR}" "./iphoneos/hermesvm.framework.dSYM"
fi

if [ ! -d "${DSYM}" ]; then
  echo "error: iphoneos hermesvm.framework.dSYM missing from ${TARBALL}" >&2
  exit 1
fi

DSYM_UUID="$(dwarfdump --uuid "${DSYM}" | awk '/\(arm64\)/ { print $2; exit }' | tr '[:lower:]' '[:upper:]')"
if [ "${DSYM_UUID}" != "${FRAMEWORK_UUID}" ]; then
  echo "error: Hermes dSYM UUID ${DSYM_UUID:-missing} does not match framework UUID ${FRAMEWORK_UUID}" >&2
  echo "error: binary: ${HERMES_BIN}" >&2
  echo "error: dSYM:   ${DSYM}" >&2
  exit 1
fi

copy_dsym() {
  dest_dir="$1"
  if [ -z "${dest_dir}" ] || [ "${dest_dir}" = "/" ]; then
    return 0
  fi
  mkdir -p "${dest_dir}"
  rm -rf "${dest_dir}/hermesvm.framework.dSYM"
  ditto "${DSYM}" "${dest_dir}/hermesvm.framework.dSYM"
  echo "note: Copied hermesvm.framework.dSYM (${DSYM_UUID}) to ${dest_dir}"
}

if [ -z "${DWARF_DSYM_FOLDER_PATH:-}" ]; then
  echo "error: DWARF_DSYM_FOLDER_PATH is unset; the Hermes dSYM cannot be added to the archive." >&2
  exit 1
fi

copy_dsym "${DWARF_DSYM_FOLDER_PATH}"

if [ -n "${BUILT_PRODUCTS_DIR:-}" ] && [ "${BUILT_PRODUCTS_DIR}" != "${DWARF_DSYM_FOLDER_PATH}" ]; then
  copy_dsym "${BUILT_PRODUCTS_DIR}"
fi

if [ -n "${ARCHIVE_PATH:-}" ]; then
  copy_dsym "${ARCHIVE_PATH}/dSYMs"
fi
