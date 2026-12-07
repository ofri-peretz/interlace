import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

import { copyText, share } from "../src/lib/clipboard.js";
import { listen } from "../src/lib/events.js";
import { frameLoop } from "../src/lib/frame.js";
import { matchesMedia } from "../src/lib/media-query.js";
import { onceInView, observeIntersection } from "../src/lib/observe.js";
import { scrollIntoView } from "../src/lib/scroll.js";
import { readStorage, writeStorage } from "../src/lib/storage.js";
import { useTimeout } from "../src/lib/timers.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("browser api layer", () => {
  it("frameLoop stops when its callback returns false", () => {
    const queue: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => queue.push(cb));
    vi.stubGlobal("cancelAnimationFrame", () => {});
    let n = 0;
    frameLoop(() => ++n < 3);
    while (queue.length) queue.shift()!(0);
    expect(n).toBe(3);
  });

  it("observers are no-ops where unsupported, and onceInView fires once", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    expect(() => observeIntersection(document.body, () => {})()).not.toThrow();
    let cb!: IntersectionObserverCallback;
    const disconnect = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(c: IntersectionObserverCallback) {
          cb = c;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    const fn = vi.fn();
    onceInView(document.body, fn);
    cb([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver);
    cb([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalled();
  });

  it("listen returns its own remove", () => {
    const fn = vi.fn();
    const off = listen(window, "resize", fn);
    window.dispatchEvent(new Event("resize"));
    off();
    window.dispatchEvent(new Event("resize"));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(listen(null, "click", fn)).toBeTypeOf("function");
  });

  it("useTimeout replaces the pending timeout and clears on unmount", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    let t!: ReturnType<typeof useTimeout>;
    const Probe = () => {
      t = useTimeout();
      return null;
    };
    const { unmount } = render(<Probe />);
    t.set(fn, 100);
    t.set(fn, 100);
    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledTimes(1);
    t.set(fn, 100);
    unmount();
    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("storage, clipboard and share never throw", async () => {
    expect(writeStorage("k", "v")).toBe(true);
    expect(readStorage("k")).toBe("v");
    writeStorage("k", null);
    expect(readStorage("k")).toBeNull();
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
    });
    expect(readStorage("k")).toBeNull();
    vi.stubGlobal("navigator", { clipboard: { writeText: () => Promise.reject(new Error("denied")) } });
    expect(await copyText("x")).toBe(false);
    expect(await share({ url: "x" })).toBe("unsupported");
  });

  it("scrollIntoView turns smooth instant under reduced motion", () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce") }));
    const el = document.createElement("div");
    el.scrollIntoView = vi.fn();
    scrollIntoView(el, { behavior: "smooth", block: "start" });
    expect(el.scrollIntoView).toHaveBeenCalledWith({ behavior: "instant", block: "start" });
    expect(matchesMedia("(prefers-reduced-motion: reduce)")).toBe(true);
    expect(() => scrollIntoView(null)).not.toThrow();
  });
});
