import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decision, validateRelease } from '../src/updates/policy.js';
const release = JSON.parse(readFileSync(new URL('../public/android-update.json', import.meta.url)));
const older = {code: release.latestVersionCode - 1, sdk: 35};
test('newer release is optional by default', () => {
  assert.equal(decision(release, older), 'optional');
  assert.equal(decision(release, { ...older, code: release.latestVersionCode }), 'latest');
  assert.equal(decision(release, { ...older, code: release.latestVersionCode + 1 }), 'latest');
});
test('later defers just the selected version and manual checks bypass it', () => {
  assert.equal(decision(release, older, 99, false, 5), 'later');
  assert.equal(decision(release, older, 99, true, 5), 'optional');
  assert.equal(decision(release, older, 99, false, 100), 'optional');
});
test('mandatory updates require a reason and a genuinely unsupported version', () => {
  const data = { ...release, forceUpdate: true, minimumSupportedVersionCode: release.latestVersionCode };
  assert.throws(() => decision(data, older));
  data.requiredReason = 'This version is incompatible.';
  assert.equal(decision(data, older, Infinity), 'required');
  assert.equal(decision({ ...data, minimumSupportedVersionCode: older.code }, older), 'optional');
  assert.equal(decision(data, { ...older, sdk: 23 }), 'incompatible');
  assert.equal(decision({ ...data, updateEnabled: false }, older), 'disabled');
});
test('rejects wrong URLs and malformed metadata', () => {
  for (const downloadUrl of ['http://github.com/', 'https://github.com.invalid/', release.downloadUrl + '?x', release.downloadUrl.replace('ChillMusic-', 'Other-')]) {
    assert.throws(() => validateRelease({ ...release, downloadUrl }));
  }
  for (const field of ['apkSize','apkSha256','latestVersion','latestVersionCode','updateEnabled','releaseNotes','releaseDate']) {
    assert.throws(() => validateRelease({ ...release, [field]: undefined }));
  }
});
