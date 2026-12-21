/**
 * New versions of the app. Releases are published on GitHub with a signed
 * APK (docs/RELEASING.md), so the app asks GitHub for the latest one and
 * compares it with its own version. No account and no server of our own.
 *
 * The request carries nothing about the user: it is the same public page
 * anyone can open. The user can turn the daily check off in Profile.
 */

export const REPO = 'albertocb/pollo-y-arroz';
export const LATEST_RELEASE_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
export const RELEASES_PAGE = `https://github.com/${REPO}/releases/latest`;
const USER_AGENT = 'PolloYArroz (Android; https://github.com/albertocb/pollo-y-arroz)';

/** At most one automatic check a day; the button in Profile checks whenever it is pressed. */
export const AUTO_CHECK_EVERY_MS = 24 * 60 * 60 * 1000;
/** After a failed automatic check, wait this long before trying again, however often the app opens. */
export const AUTO_RETRY_AFTER_MS = 60 * 60 * 1000;

export type Release = {
    /** Without the leading "v": "0.4.0". */
    version: string;
    /** What changed, as written in the release, without GitHub's automatic list of pull requests. */
    notes: string;
    /** The APK to download, or the release page when it has none. */
    downloadUrl: string;
    pageUrl: string;
};

/** "v0.4.0" or "0.4.0" as [0, 4, 0]; null when it is not a version. */
export function parseVersion(text: string | null | undefined): number[] | null {
    const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec((text ?? '').trim());
    return match ? match.slice(1).map(Number) : null;
}

/** True when `candidate` is a later version than `installed`. Unreadable versions are never newer. */
export function isNewer(candidate: string, installed: string | null | undefined): boolean {
    const a = parseVersion(candidate);
    const b = parseVersion(installed);
    if (!a || !b) return false;
    for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
    return false;
}

/** The notes the user wrote, without GitHub's "What's Changed" and "Full Changelog" lists. */
export function cleanNotes(body: string): string {
    const cut = body.search(/^#+\s*What's Changed|^\*\*Full Changelog\*\*/m);
    return (cut >= 0 ? body.slice(0, cut) : body).replace(/\r\n/g, '\n').trim();
}

/** The notes as plain text for a small card: no heading marks, wrapped lines joined, no blank lines. */
export function plainNotes(notes: string): string {
    return notes
        .replace(/^#+\s*/gm, '')
        .replace(/^[ \t]*[-*][ \t]+/gm, '• ')
        .replace(/\n[ \t]+(?=\S)/g, ' ')
        .replace(/\n{2,}/g, '\n')
        .trim();
}

/** Reads GitHub's answer for the latest release. Null when it is not a usable, final release. */
export function parseRelease(body: unknown): Release | null {
    if (!body || typeof body !== 'object') return null;
    const r = body as { tag_name?: unknown; body?: unknown; html_url?: unknown; draft?: unknown; prerelease?: unknown; assets?: unknown };
    if (r.draft || r.prerelease || typeof r.tag_name !== 'string' || !parseVersion(r.tag_name)) return null;
    const pageUrl = typeof r.html_url === 'string' && r.html_url.startsWith('https://') ? r.html_url : RELEASES_PAGE;
    const assets = Array.isArray(r.assets) ? (r.assets as { name?: unknown; browser_download_url?: unknown }[]) : [];
    const apk = assets.find((a) => typeof a.name === 'string' && a.name.toLowerCase().endsWith('.apk') && typeof a.browser_download_url === 'string' && a.browser_download_url.startsWith('https://'));
    return {
        version: r.tag_name.trim().replace(/^v/, ''),
        notes: typeof r.body === 'string' ? cleanNotes(r.body) : '',
        downloadUrl: apk ? (apk.browser_download_url as string) : pageUrl,
        pageUrl,
    };
}

/**
 * True when the daily automatic check is due: a day after the last check that
 * worked, and never sooner than an hour after the last attempt that failed.
 */
export function autoCheckDue(lastCheckedAt: number | null, now: number, lastFailedAt: number | null = null): boolean {
    const since = (t: number | null, ms: number) => t == null || now - t >= ms || now < t;
    return since(lastCheckedAt, AUTO_CHECK_EVERY_MS) && since(lastFailedAt, AUTO_RETRY_AFTER_MS);
}

/** `busy`: GitHub refused because too many checks came from the same network (60 an hour without an account). */
export type UpdateCheck = { kind: 'available'; release: Release } | { kind: 'up_to_date' } | { kind: 'busy' } | { kind: 'offline' };

/** Asks GitHub for the latest release and compares it with `installed`. Any network trouble is `offline`. */
export async function checkForUpdate(installed: string | null | undefined, fetchImpl: typeof fetch = fetch, timeoutMs = 8000): Promise<UpdateCheck> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetchImpl(LATEST_RELEASE_URL, {
            headers: { 'User-Agent': USER_AGENT, Accept: 'application/vnd.github+json' },
            signal: controller.signal,
        });
        // 404: no release published yet, so nothing newer than this one.
        if (response.status === 404) return { kind: 'up_to_date' };
        if (response.status === 403 || response.status === 429) return { kind: 'busy' };
        if (!response.ok) return { kind: 'offline' };
        const release = parseRelease(await response.json());
        return release && isNewer(release.version, installed) ? { kind: 'available', release } : { kind: 'up_to_date' };
    } catch {
        return { kind: 'offline' };
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Whether the installed version is the latest, always with an answer:
 * `new` when a newer release was found, `latest` when the last check that
 * worked found none (with how many days ago that was), and `unknown` while
 * GitHub has never answered.
 */
export type VersionStatus = { kind: 'new'; version: string } | { kind: 'latest'; daysAgo: number } | { kind: 'unknown' };

export function versionStatus(installed: string | null | undefined, available: Release | null, lastCheckedAt: number | null, now: number = Date.now()): VersionStatus {
    if (available && isNewer(available.version, installed)) return { kind: 'new', version: available.version };
    if (lastCheckedAt == null || !parseVersion(installed)) return { kind: 'unknown' };
    return { kind: 'latest', daysAgo: calendarDaysBetween(lastCheckedAt, now) };
}

/** Days between two moments counted by the phone's calendar (yesterday at 23:59 is 1 day ago). Never negative. */
export function calendarDaysBetween(from: number, to: number): number {
    const midnight = (t: number) => {
        const d = new Date(t);
        return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    };
    return Math.max(0, Math.round((midnight(to) - midnight(from)) / (24 * 60 * 60 * 1000)));
}
