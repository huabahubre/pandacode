import './effort-picker.css';
import { escape } from './dom';
import { reducedMotion, releaseOnEnd, springKeyframes } from './motion';
import type { ReasoningEffort } from './types';

/** How lively each level looks (0 to 1) and its tone in effort-picker.css. Unknown levels go by their place. */
const KNOWN: Record<string, number> = { none: 0, off: 0, minimal: 0.12, low: 0.25, medium: 0.45, high: 0.65, xhigh: 0.84, max: 1 };
const TONES = ['off', 'low', 'medium', 'high', 'xhigh', 'max'];

/** One period is 100 units wide, so moving a layer by half its width loops without a seam. */
const wave = (height: number, lift: number) => `M0 20${Array.from({ length: 4 }, (_, n) => `C${n * 100 + 18} ${20 - height} ${n * 100 + 32} ${20 - height} ${n * 100 + 50} 20S${n * 100 + 82} ${20 + height} ${n * 100 + 100} 20`).join('')}`.replace(/ 20(?=[CS]|$)/g, ` ${20 + lift}`);

type EffortSliderOptions = {
  efforts: ReasoningEffort[];
  /** The saved level; null follows the harness's own setting. */
  value: string | null;
  /** The level the model reports for null, when it reports one. */
  fallback?: string | null;
  save: (effort: string | null) => Promise<void>;
};

/** The composer's effort slider: one stop per level of the model, saved on release. */
export function effortSlider({ efforts, value, fallback, save }: EffortSliderOptions): HTMLElement {
  const root = document.createElement('div');
  root.className = 'effort-slider';
  const last = efforts.length - 1;
  root.innerHTML = `<div class="effort-head"><span aria-hidden="true">Effort</span><strong class="effort-name" aria-hidden="true"></strong><button type="button" class="effort-reset">Use default</button></div>
<div class="effort-waves" aria-hidden="true">${[wave(15, 0), wave(11, 1), wave(18, -1)].map(path => `<svg viewBox="0 0 400 40" preserveAspectRatio="none"><path d="${path}"/></svg>`).join('')}</div>
<div class="effort-track"><div class="effort-rail"><span class="effort-fill"></span></div>${efforts.map((_, n) => `<i class="effort-stop" style="--at:${last ? n / last : 0}"></i>`).join('')}<span class="effort-carriage"><span class="effort-thumb"></span></span><input type="range" min="0" max="${last}" step="1" aria-label="Reasoning effort"></div>
<div class="effort-ends" aria-hidden="true"><span>${escape(efforts[0].name)}</span><span>${escape(efforts[last].name)}</span></div>
<p class="choice-menu-error" role="alert" hidden></p>`;
  const input = root.querySelector('input')!, name = root.querySelector<HTMLElement>('.effort-name')!, reset = root.querySelector<HTMLButtonElement>('.effort-reset')!;
  const error = root.querySelector<HTMLElement>('.choice-menu-error')!, layers = [...root.querySelectorAll<SVGElement>('.effort-waves svg')];
  const indexOf = (id: string | null | undefined) => efforts.findIndex(effort => effort.id === id);
  let wanted = value, saved = value, saving = false, shown = -1;

  function show(id: string | null, from = shown): void {
    // Without a saved or reported level the thumb rests in the middle, faded.
    const index = indexOf(id ?? fallback) >= 0 ? indexOf(id ?? fallback) : Math.floor(last / 2);
    const effort = efforts[index], energy = KNOWN[effort.id] ?? (last ? index / last : 0.5);
    const text = id === null ? `Default${indexOf(fallback) >= 0 ? ` · ${effort.name}` : ''}` : effort.name;
    shown = index;
    // Writing it again mid-drag would cost the browser's change event on release.
    if (input.value !== String(index)) input.value = String(index);
    input.setAttribute('aria-valuetext', text);
    root.toggleAttribute('data-default', id === null);
    root.dataset.tone = TONES[Math.ceil(energy * 5 - 0.3)] ?? 'max';
    root.style.setProperty('--at', String(last ? index / last : 0));
    root.style.setProperty('--energy', String(energy));
    // Hidden, not removed, so the head keeps its height; focus must not stay on it.
    if (id === null && document.activeElement === reset) input.focus({ preventScroll: true });
    reset.style.visibility = id === null ? 'hidden' : '';
    layers.forEach((layer, n) => {
      layer.style.opacity = String(Math.max(0, Math.min(1, energy * 3.4 - n * 0.9)) * (1 - n * 0.28));
      for (const motion of layer.getAnimations()) if (!(motion instanceof CSSTransition)) motion.updatePlaybackRate(0.35 + energy * energy * 3.2);
    });
    if (name.textContent === text) return;
    name.textContent = text;
    if (from < 0 || typeof name.animate !== 'function') return;
    const side = index < from ? -1 : 1;
    const { keyframes, duration } = reducedMotion()
      ? { keyframes: [{ opacity: 0 }, { opacity: 1 }], duration: 120 }
      : springKeyframes({ damping: 0.8, response: 0.3 }, progress => ({ opacity: Math.min(1, progress * 1.5), translate: `${(1 - progress) * 14 * side}px 0` }));
    releaseOnEnd(name.animate(keyframes, { duration }));
  }
  /** Saves one level at a time; whatever was picked last wins. */
  async function commit(id: string | null): Promise<void> {
    wanted = id; error.hidden = true; show(id);
    if (saving) return;
    saving = true;
    try {
      while (wanted !== saved) { const next = wanted; await save(next); saved = next; }
    } catch (reason) {
      wanted = saved; show(saved);
      error.textContent = reason instanceof Error ? reason.message : String(reason);
      error.hidden = false;
    } finally { saving = false; }
  }
  const picked = () => efforts[Number(input.value)].id;
  input.addEventListener('input', () => show(picked()));
  input.addEventListener('change', () => void commit(picked()));
  // A press on the stop where Default already rests changes nothing in the input, but it is a choice.
  input.addEventListener('click', () => { if (wanted !== picked()) void commit(picked()); });
  input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); void commit(picked()); } });
  reset.addEventListener('click', () => void commit(null));
  show(value);
  // The waves take their pace only once the slider is on the page.
  requestAnimationFrame(() => show(wanted));
  return root;
}
