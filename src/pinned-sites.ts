/** Sites pinned to the sidebar, the Browser's pin row and its start page. A pinned site opens in a profile that keeps its sign-in, and agents never see it. */
export interface PinnedSite { url: string; title: string }
const KEY = 'pandacode.pinnedSites';
/** Fired on `window` after every change, so the sidebar, the pin row and the start page stay the same. */
export const PINS_CHANGED = 'pandacode-pins-changed';

export function pinnedSites(): PinnedSite[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((site): site is PinnedSite => typeof site?.url === 'string' && /^https?:/.test(site.url) && URL.canParse(site.url) && typeof site.title === 'string') : [];
  } catch { return []; }
}
export const isPinned = (url: string): boolean => pinnedSites().some(site => site.url === url);
/** The pin's own name, or its host when it has none. */
export const pinName = ({ url, title }: PinnedSite): string => title || new URL(url).host;
/** Throws when storage refuses, so a pin is never shown but lost. */
function save(sites: PinnedSite[]): void {
  localStorage.setItem(KEY, JSON.stringify(sites));
  globalThis.window?.dispatchEvent(new Event(PINS_CHANGED));
}
/** Pins the page, or unpins it when it is pinned already. */
export function togglePin(url: string, title: string): void {
  const sites = pinnedSites(), rest = sites.filter(site => site.url !== url);
  save(rest.length < sites.length ? rest : [...sites, { url, title }]);
}
/** An empty name shows the host again. */
export function renamePin(url: string, title: string): void {
  save(pinnedSites().map(site => site.url === url ? { url, title: title.trim() } : site));
}
/** Swaps the pin with its neighbour; at either end it stays. */
export function movePin(url: string, by: -1 | 1): void {
  const sites = pinnedSites(), from = sites.findIndex(site => site.url === url), to = from + by;
  if (from < 0 || !sites[to]) return;
  [sites[from], sites[to]] = [sites[to], sites[from]];
  save(sites);
}
/** The whole origin of a pinned site keeps its sign-in, so its login page and links do too. A local dev server never does: agents must see it. */
export function keepsSignIn(url: string): boolean {
  const { origin, hostname } = new URL(url);
  if (/^(?:localhost|.+\.localhost|127\.\d+\.\d+\.\d+|\[::1\])$/i.test(hostname)) return false;
  return pinnedSites().some(site => new URL(site.url).origin === origin);
}
