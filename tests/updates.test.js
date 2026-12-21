const test = require('node:test');
const assert = require('node:assert/strict');
const { autoCheckDue, AUTO_CHECK_EVERY_MS, AUTO_RETRY_AFTER_MS, checkForUpdate, cleanNotes, isNewer, parseRelease, parseVersion, plainNotes, RELEASES_PAGE, versionStatus, calendarDaysBetween } = require('../.tmp-test/sources/updates');

const release = {
  tag_name: 'v0.4.0',
  html_url: 'https://github.com/albertocb/pollo-y-arroz/releases/tag/v0.4.0',
  draft: false,
  prerelease: false,
  body: '### Avisos de versión\n\n- La app avisa cuando hay una versión\n  nueva.\n\n\n## What\'s Changed\n* Algo by @albertocb in https://github.com/x/pull/9\n\n**Full Changelog**: https://github.com/x/compare/v0.3.0...v0.4.0\n',
  assets: [
    { name: 'notes.txt', browser_download_url: 'https://example.com/notes.txt' },
    { name: 'polloyarroz-0.4.0.apk', browser_download_url: 'https://github.com/albertocb/pollo-y-arroz/releases/download/v0.4.0/polloyarroz-0.4.0.apk' },
  ],
};

test('versions are compared number by number, not as text', () => {
  assert.deepEqual(parseVersion('v0.10.2'), [0, 10, 2]);
  assert.equal(parseVersion('0.4'), null);
  assert.equal(isNewer('0.10.0', '0.9.9'), true);
  assert.equal(isNewer('0.4.0', '0.3.0'), true);
  assert.equal(isNewer('1.0.0', '0.99.99'), true);
  assert.equal(isNewer('0.3.0', '0.3.0'), false);
  assert.equal(isNewer('0.2.9', '0.3.0'), false);
  assert.equal(isNewer('0.4.0', null), false);
  assert.equal(isNewer('nueva', '0.3.0'), false);
});

test('release notes keep what was written, not GitHub\'s pull request list', () => {
  const notes = cleanNotes(release.body);
  assert.ok(notes.startsWith('### Avisos de versión'));
  assert.ok(!notes.includes('What\'s Changed'));
  assert.ok(!notes.includes('Full Changelog'));
  assert.equal(plainNotes(notes), 'Avisos de versión\n• La app avisa cuando hay una versión nueva.');
});

test('the APK of the release is what gets downloaded', () => {
  const r = parseRelease(release);
  assert.equal(r.version, '0.4.0');
  assert.equal(r.downloadUrl, 'https://github.com/albertocb/pollo-y-arroz/releases/download/v0.4.0/polloyarroz-0.4.0.apk');
  assert.equal(r.pageUrl, release.html_url);
});

test('without an APK the release page opens instead', () => {
  const r = parseRelease({ ...release, assets: [], html_url: undefined });
  assert.equal(r.downloadUrl, RELEASES_PAGE);
});

test('drafts, pre-releases and odd tags are ignored', () => {
  assert.equal(parseRelease({ ...release, prerelease: true }), null);
  assert.equal(parseRelease({ ...release, draft: true }), null);
  assert.equal(parseRelease({ ...release, tag_name: 'beta' }), null);
  assert.equal(parseRelease(null), null);
});

test('the automatic check runs at most once a day', () => {
  const now = Date.UTC(2026, 11, 17, 22);
  assert.equal(autoCheckDue(null, now), true);
  assert.equal(autoCheckDue(now - 1000, now), false);
  assert.equal(autoCheckDue(now - AUTO_CHECK_EVERY_MS, now), true);
  // A clock set back would otherwise silence it for a long time.
  assert.equal(autoCheckDue(now + 3 * AUTO_CHECK_EVERY_MS, now), true);
});

test('after a failed check it waits an hour, however often the app opens', () => {
  const now = Date.UTC(2026, 11, 17, 22);
  assert.equal(autoCheckDue(null, now, now - 60 * 1000), false);
  assert.equal(autoCheckDue(null, now, now - AUTO_RETRY_AFTER_MS), true);
  // A failure does not bring forward a check already done today.
  assert.equal(autoCheckDue(now - 1000, now, now - AUTO_RETRY_AFTER_MS), false);
});

const answer = (status, body) => async () => ({ status, ok: status >= 200 && status < 300, json: async () => body });

test('checking compares GitHub\'s latest release with the installed version', async () => {
  const found = await checkForUpdate('0.3.0', answer(200, release));
  assert.equal(found.kind, 'available');
  assert.equal(found.release.version, '0.4.0');
  assert.deepEqual(await checkForUpdate('0.4.0', answer(200, release)), { kind: 'up_to_date' });
  assert.deepEqual(await checkForUpdate('0.3.0', answer(404, {})), { kind: 'up_to_date' });
  assert.deepEqual(await checkForUpdate('0.3.0', answer(403, {})), { kind: 'busy' });
  assert.deepEqual(await checkForUpdate('0.3.0', answer(500, {})), { kind: 'offline' });
  assert.deepEqual(await checkForUpdate('0.3.0', async () => { throw new Error('sin red'); }), { kind: 'offline' });
});

test('the installed version always says whether it is the latest', () => {
  const day = 24 * 60 * 60 * 1000;
  const noon = new Date(2026, 11, 21, 12, 0).getTime();
  const found = { version: '0.5.0', notes: '', downloadUrl: RELEASES_PAGE, pageUrl: RELEASES_PAGE };
  assert.deepEqual(versionStatus('0.4.1', found, noon, noon), { kind: 'new', version: '0.5.0' });
  // Once that version is installed, the old notice no longer counts.
  assert.deepEqual(versionStatus('0.5.0', found, noon, noon), { kind: 'latest', daysAgo: 0 });
  assert.deepEqual(versionStatus('0.4.1', null, noon - 13 * 60 * 60 * 1000, noon), { kind: 'latest', daysAgo: 1 });
  assert.deepEqual(versionStatus('0.4.1', null, noon - 3 * day, noon), { kind: 'latest', daysAgo: 3 });
  assert.deepEqual(versionStatus('0.4.1', null, null, noon), { kind: 'unknown' });
  assert.deepEqual(versionStatus(null, null, noon, noon), { kind: 'unknown' });
});

test('days since the check follow the calendar and are never negative', () => {
  const late = new Date(2026, 11, 20, 23, 59).getTime();
  const early = new Date(2026, 11, 21, 0, 1).getTime();
  assert.equal(calendarDaysBetween(late, early), 1);
  assert.equal(calendarDaysBetween(early, late), 0);
  assert.equal(calendarDaysBetween(early, early), 0);
});
