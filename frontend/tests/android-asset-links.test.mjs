import test from "node:test";
import assert from "node:assert/strict";
import { androidAssetLinks } from "../src/lib/android-asset-links.ts";

test("asset links require real SHA-256 certificate fingerprints", () => {
  for (const value of [undefined, "", "REPLACE_WITH_PLAY_CERTIFICATE", "AB:CD", "ab".repeat(32)]) {
    assert.deepEqual(androidAssetLinks(value), []);
  }
});

test("asset links bind only the replacement package and normalize valid public certificates", () => {
  const certificate = Array(32).fill("ab").join(":");
  const [link] = androidAssetLinks(` ${certificate},${certificate} `);
  assert.deepEqual(link.relation, ["delegate_permission/common.handle_all_urls"]);
  assert.equal(link.target.package_name, "com.jemmziray.ulnavigatorai");
  assert.deepEqual(link.target.sha256_cert_fingerprints, [certificate.toUpperCase()]);
  assert.deepEqual(androidAssetLinks(`${certificate},not-a-certificate`), []);
});
