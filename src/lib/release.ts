/**
 * Reading GitHub's answer about the newest release, and comparing versions.
 * Pure, so it is covered by unit tests; `updates.ts` does the fetching.
 */

/** "v1.2.0" or "1.2" → [1, 2, 0]. Null for anything else, such as "latest" or "1.2.0-beta". */
export function parseVersion(text: string): [number, number, number] | null {
  const match = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?$/.exec(text.trim());
  return match ? [Number(match[1]), Number(match[2] ?? 0), Number(match[3] ?? 0)] : null;
}

/** Is `latest` a higher version than `current`? False when either cannot be read. */
export function isNewer(latest: string, current: string): boolean {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

export interface Release {
  /** Without the leading "v": "1.2.0". */
  version: string;
  /** Whether the APK is attached yet. A release is published before its build finishes. */
  ready: boolean;
}

/** The release in a reply from GitHub's "latest release" endpoint, or null if there is none worth offering. */
export function readRelease(json: unknown): Release | null {
  if (!json || typeof json !== 'object') return null;
  const release = json as { tag_name?: unknown; draft?: unknown; prerelease?: unknown; assets?: unknown };
  if (release.draft || release.prerelease || typeof release.tag_name !== 'string') return null;
  const parts = parseVersion(release.tag_name);
  if (!parts) return null;
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const ready = assets.some((asset) => !!asset && typeof asset === 'object' && (asset as { name?: unknown }).name === 'cue.apk');
  return { version: parts.join('.'), ready };
}
