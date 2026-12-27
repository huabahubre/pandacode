/** Sites pinned to the Browser start page. A pinned site opens in a profile that keeps its sign-in, and agents never see it. */
export interface PinnedSite { url: string; title: string }
const KEY = 'pandacode.pinnedSites';

export function pinnedSites(): PinnedSite[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((site): site is PinnedSite => typeof site?.url === 'string' && /^https?:/.test(site.url) && URL.canParse(site.url) && typeof site.title === 'string') : [];
  } catch { return []; }
}
export const isPinned = (url: string): boolean => pinnedSites().some(site => site.url === url);
/** Pins the page, or unpins it when it is pinned already. Throws when storage refuses, so a pin is never shown but lost. */
export function togglePin(url: string, title: string): void {
  const sites = pinnedSites(), rest = sites.filter(site => site.url !== url);
  localStorage.setItem(KEY, JSON.stringify(rest.length < sites.length ? rest : [...sites, { url, title }]));
}
/** The whole origin of a pinned site keeps its sign-in, so its login page and links do too. A local dev server never does: agents must see it. */
export function keepsSignIn(url: string): boolean {
  const { origin, hostname } = new URL(url);
  if (/^(?:localhost|.+\.localhost|127\.\d+\.\d+\.\d+|\[::1\])$/i.test(hostname)) return false;
  return pinnedSites().some(site => new URL(site.url).origin === origin);
}
