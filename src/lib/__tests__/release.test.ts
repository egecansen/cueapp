import { isNewer, parseVersion, readRelease } from '../release';

describe('parseVersion', () => {
  it('reads tags and plain versions', () => {
    expect(parseVersion('v1.2.0')).toEqual([1, 2, 0]);
    expect(parseVersion('1.10.3')).toEqual([1, 10, 3]);
    expect(parseVersion('v2')).toEqual([2, 0, 0]);
    expect(parseVersion(' 1.3 ')).toEqual([1, 3, 0]);
  });

  it('rejects anything that is not a plain version', () => {
    for (const text of ['latest', '', 'v1.2.0-beta', '1.2.3.4', 'v']) expect(parseVersion(text)).toBeNull();
  });
});

describe('isNewer', () => {
  it('compares number by number, not as text', () => {
    expect(isNewer('1.10.0', '1.9.0')).toBe(true);
    expect(isNewer('v1.3.0', '1.2.0')).toBe(true);
    expect(isNewer('2.0.0', '1.99.99')).toBe(true);
  });

  it('says no for the same or an older version', () => {
    expect(isNewer('1.2.0', '1.2.0')).toBe(false);
    expect(isNewer('v1.2', '1.2.0')).toBe(false);
    expect(isNewer('1.1.0', '1.2.0')).toBe(false);
  });

  it('says no when either version cannot be read', () => {
    expect(isNewer('latest', '1.2.0')).toBe(false);
    expect(isNewer('1.3.0', 'dev')).toBe(false);
  });
});

describe('readRelease', () => {
  const apk = { name: 'cue.apk' };

  it('takes the version from the tag and notes whether the APK is attached', () => {
    expect(readRelease({ tag_name: 'v1.3.0', draft: false, prerelease: false, assets: [apk] })).toEqual({ version: '1.3.0', ready: true });
    expect(readRelease({ tag_name: 'v1.3.0', assets: [] })).toEqual({ version: '1.3.0', ready: false });
    expect(readRelease({ tag_name: 'v1.3.0', assets: [{ name: 'notes.txt' }] })).toEqual({ version: '1.3.0', ready: false });
  });

  it('ignores drafts, pre-releases and tags that are not versions', () => {
    expect(readRelease({ tag_name: 'v1.3.0', draft: true, assets: [apk] })).toBeNull();
    expect(readRelease({ tag_name: 'latest', prerelease: true, assets: [apk] })).toBeNull();
    expect(readRelease({ tag_name: 'nightly', assets: [apk] })).toBeNull();
  });

  it('survives replies that are not a release at all', () => {
    for (const reply of [null, undefined, 'oops', 42, [], { message: 'Not Found' }]) expect(readRelease(reply)).toBeNull();
  });
});
