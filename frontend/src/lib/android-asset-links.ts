const PACKAGE_NAME = "com.jemmziray.ulnavigatorai";
const SHA256_FINGERPRINT = /^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/;

/** Certificates are public identifiers, not private keys. Empty/invalid config
 * fails closed so a placeholder never claims ownership of an Android app. */
export function androidAssetLinks(rawFingerprints: string | undefined) {
  const fingerprints = [...new Set((rawFingerprints || "").split(",")
    .map((value) => value.trim().toUpperCase()).filter(Boolean))];
  if (!fingerprints.length || fingerprints.some((value) => !SHA256_FINGERPRINT.test(value))) return [];
  return [{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: {
      namespace: "android_app",
      package_name: PACKAGE_NAME,
      sha256_cert_fingerprints: fingerprints,
    },
  }];
}
