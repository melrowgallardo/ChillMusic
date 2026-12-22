import test from 'node:test';
import assert from 'node:assert/strict';
import { detectPlatform, instructions, mobileEntry } from '../src/platform.js';

for (const os of ['Windows', 'macOS', 'Linux', 'Android']) {
  test('Client Hints identify ' + os, () => {
    assert.equal(detectPlatform({ userAgentData: { platform: os }, userAgent: 'Generic' }), os);
  });
}

for (const [agent, expected] of [
  ['Linux Android 14 Chrome Mobile', 'Android'],
  ['Linux Android 13 Tablet', 'Android'],
  ['iPhone OS 17 like Mac OS X Safari', 'iPhone'],
  ['iPad CPU OS 16 like Mac OS X Safari', 'iPad'],
  ['Windows NT 10.0 Chrome/120 Edg/120', 'Windows'],
  ['Macintosh Mac OS X Safari', 'macOS'],
  ['X11 Linux x86_64 Firefox', 'Linux'],
  ['X11 CrOS', null],
  ['Linux SmartTV', null],
  ['', null],
]) {
  test('User agent fallback ' + agent, () => {
    assert.equal(detectPlatform({ userAgent: agent }), expected);
  });
}

test('Desktop Safari on iPad and Mac', () => {
  const nav = { platform: 'MacIntel', userAgent: 'Macintosh Safari' };
  assert.equal(detectPlatform({ ...nav, maxTouchPoints: 5 }), 'iPad');
  assert.equal(detectPlatform({ ...nav, maxTouchPoints: 0 }), 'macOS');
  assert.match(instructions('iPad'), /Add to Home Screen/);
  assert.match(instructions('macOS', nav.userAgent), /Add to Dock/);
});

for (const os of ['Android', 'iPad', 'iPhone']) {
  test(os + ' enters once in browser only', () => {
    assert.equal(mobileEntry(os, {}), os);
    for (const flag of ['native', 'standalone', 'continued']) {
      assert.equal(mobileEntry(os, { [flag]: true }), null);
    }
  });
}
test('desktop and unknown platforms keep the application', () => {
  for (const os of ['Windows', 'macOS', 'Linux', null]) {
    assert.equal(mobileEntry(os, {}), null);
  }
});
test('Android instructions are APK only', () => {
  assert.match(instructions('Android'), /APK/);
  assert.doesNotMatch(instructions('Android'), /Home Screen|PWA/i);
});
