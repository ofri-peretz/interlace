import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';

/**
 * Setup for the `dom` project, whose files share a worker, its modules and its jsdom window.
 *
 * Testing Library registers its own clean-up when it is first imported. With shared modules
 * that is once per worker instead of once per file, so it is registered here for every file.
 */
beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(() => {
  cleanup();
});

/** Browser objects that tests replace parts of (`HTMLElement.prototype.animate`, `navigator.share`). */
const targets: object[] = [
  Element.prototype,
  HTMLElement.prototype,
  SVGElement.prototype,
  HTMLCanvasElement.prototype,
  HTMLMediaElement.prototype,
  Document.prototype,
  document,
  navigator,
  window,
];
const before = targets.map((target) => new Map(ownDescriptors(target)));

function ownDescriptors(target: object): [PropertyKey, PropertyDescriptor][] {
  return Reflect.ownKeys(target).map((key) => [
    key,
    Object.getOwnPropertyDescriptor(target, key) as PropertyDescriptor,
  ]);
}

// Put back what a file replaced, so the next file in this worker starts from a clean browser.
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  targets.forEach((target, i) => {
    const was = before[i];
    for (const [key, now] of ownDescriptors(target)) {
      if (!now.configurable) continue;
      const old = was.get(key);
      if (!old) Reflect.deleteProperty(target, key);
      else if (now.value !== old.value || now.get !== old.get || now.set !== old.set)
        Object.defineProperty(target, key, old);
    }
    for (const [key, old] of was)
      if (!Object.hasOwn(target, key)) Object.defineProperty(target, key, old);
  });
  document.head.innerHTML = '';
  document.body.innerHTML = '';
  for (const element of [document.documentElement, document.body])
    for (const { name } of [...element.attributes]) element.removeAttribute(name);
  localStorage.clear();
  sessionStorage.clear();
});
