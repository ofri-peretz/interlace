import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";

import { canShare, copyText, share } from "../src/lib/clipboard.js";
import { listen } from "../src/lib/events.js";
import { frameLoop, nextFrame } from "../src/lib/frame.js";
import { matchesMedia, onMediaChange, useMediaQuery } from "../src/lib/media-query.js";
import {
  canObserveIntersection,
  observeIntersection,
  observeResize,
  onceInView,
} from "../src/lib/observe.js";
import {
  hasTouch,
  isApplePlatform,
  isOnline,
  isPageHidden,
  onPageVisibility,
  useOnline,
  userAgent,
  vibrate,
} from "../src/lib/page.js";
import { scrollIntoView } from "../src/lib/scroll.js";
import { readStorage, writeStorage } from "../src/lib/storage.js";
import { after, every, useTimeout } from "../src/lib/timers.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const noop = () => {};

describe("browser api layer: every branch", () => {
  it("frame helpers schedule, cancel, and no-op without rAF", () => {
    const cancel = vi.fn();
    const queue: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => queue.push(cb));
    vi.stubGlobal("cancelAnimationFrame", cancel);
    const fn = vi.fn();
    nextFrame(fn)();
    expect(cancel).toHaveBeenCalledWith(1);
    queue.shift()!(5);
    expect(fn).toHaveBeenCalledWith(5);
    const loop = vi.fn();
    const stop = frameLoop(loop);
    queue.shift()!(0);
    queue.shift()!(0);
    stop();
    expect(loop).toHaveBeenCalledTimes(2);
    expect(cancel).toHaveBeenCalledTimes(2);

    vi.stubGlobal("requestAnimationFrame", undefined);
    expect(nextFrame(fn)()).toBeUndefined();
    expect(frameLoop(loop)()).toBeUndefined();
  });

  it("observers deliver entries, disconnect, and no-op on missing input or support", () => {
    const made: { cb: (entries: unknown[]) => void; observed: unknown[]; disconnect: () => void }[] = [];
    const Fake = class {
      observed: unknown[] = [];
      disconnect = vi.fn();
      constructor(public cb: (entries: unknown[]) => void) {
        made.push(this);
      }
      observe(el: unknown, options?: unknown) {
        this.observed.push(options ? [el, options] : el);
      }
    };
    vi.stubGlobal("IntersectionObserver", Fake);
    vi.stubGlobal("ResizeObserver", Fake);
    expect(canObserveIntersection()).toBe(true);

    const a = document.createElement("div");
    const b = document.createElement("div");
    const seen = vi.fn();
    observeIntersection(a, seen)();
    made[0]!.cb([{ id: 1 }, { id: 2 }]);
    expect(seen).toHaveBeenCalledTimes(2);
    expect(made[0]!.observed).toEqual([a]);
    expect(made[0]!.disconnect).toHaveBeenCalled();

    const sized = vi.fn();
    observeResize(a, sized, { box: "border-box" })();
    made[1]!.cb([{ id: 3 }]);
    expect(sized).toHaveBeenCalledTimes(1);
    expect(made[1]!.observed).toEqual([[a, { box: "border-box" }]]);
    expect(made[1]!.disconnect).toHaveBeenCalled();

    onceInView([a, b], noop)();
    expect(made[2]!.observed).toEqual([a, b]);
    expect(made[2]!.disconnect).toHaveBeenCalled();

    // One of several targets in view is enough.
    const shown = vi.fn();
    onceInView([a, b], shown);
    made[3]!.cb([{ isIntersecting: false }]);
    expect(shown).not.toHaveBeenCalled();
    made[3]!.cb([{ isIntersecting: false }, { isIntersecting: true }]);
    expect(shown).toHaveBeenCalledOnce();
    expect(made[3]!.disconnect).toHaveBeenCalledOnce();

    expect(observeIntersection(null, noop)()).toBeUndefined();
    expect(observeResize(undefined, noop)()).toBeUndefined();
    expect(onceInView(null, noop)()).toBeUndefined();
    expect(onceInView([], noop)()).toBeUndefined();
    expect(made).toHaveLength(4);

    vi.stubGlobal("IntersectionObserver", undefined);
    vi.stubGlobal("ResizeObserver", undefined);
    expect(canObserveIntersection()).toBe(false);
    expect(onceInView(a, noop)()).toBeUndefined();
    expect(observeResize(a, noop)()).toBeUndefined();
  });

  it("listen's no-target remove is callable", () => {
    expect(listen(undefined, "click", noop)()).toBeUndefined();
  });

  it("page reads visibility, network, touch, agent, platform and vibration", () => {
    expect(isPageHidden()).toBe(false);
    const vis = vi.fn();
    const off = onPageVisibility(vis);
    document.dispatchEvent(new Event("visibilitychange"));
    off();
    document.dispatchEvent(new Event("visibilitychange"));
    expect(vis).toHaveBeenCalledExactlyOnceWith(false);
    const state = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    expect(isPageHidden()).toBe(true);
    state.mockRestore();

    vi.stubGlobal("navigator", {
      onLine: false,
      maxTouchPoints: 2,
      userAgent: "UA",
      platform: "iPhone",
      vibrate: () => true,
    });
    expect(isOnline()).toBe(false);
    expect(hasTouch()).toBe(true);
    expect(userAgent()).toBe("UA");
    expect(isApplePlatform()).toBe(true);
    expect(vibrate(10)).toBe(true);

    vi.stubGlobal("navigator", { maxTouchPoints: undefined });
    expect(hasTouch()).toBe(false);
    vi.stubGlobal("navigator", { maxTouchPoints: 1 });
    expect(hasTouch()).toBe(true);

    vi.stubGlobal("navigator", {
      vibrate: () => {
        throw new Error("blocked");
      },
    });
    expect(isOnline()).toBe(true);
    expect(hasTouch()).toBe(false);
    expect(userAgent()).toBe("");
    expect(isApplePlatform()).toBe(false);
    expect(vibrate([10, 20])).toBe(false);

    vi.stubGlobal("navigator", undefined);
    expect(isOnline()).toBe(true);
    expect(hasTouch()).toBe(false);
    expect(userAgent()).toBe("");
    expect(isApplePlatform()).toBe(false);
    expect(vibrate(10)).toBe(false);

    vi.stubGlobal("document", undefined);
    expect(isPageHidden()).toBe(false);
    expect(onPageVisibility(vis)()).toBeUndefined();
  });

  it("clipboard and share report every outcome", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    const shareFn = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { clipboard: { writeText }, share: shareFn });
    expect(await copyText("x")).toBe(true);
    expect(canShare()).toBe(true);
    expect(await share({ url: "x" })).toBe("shared");
    shareFn.mockRejectedValueOnce(Object.assign(new Error("x"), { name: "AbortError" }));
    expect(await share({ url: "x" })).toBe("cancelled");
    shareFn.mockRejectedValueOnce(new Error("x"));
    expect(await share({ url: "x" })).toBe("failed");
    shareFn.mockRejectedValueOnce(null);
    expect(await share({ url: "x" })).toBe("failed");

    vi.stubGlobal("navigator", {});
    expect(await copyText("x")).toBe(false);
    vi.stubGlobal("navigator", undefined);
    expect(await copyText("x")).toBe(false);
    expect(canShare()).toBe(false);
  });

  it("storage survives a blocked area, a missing area and a throwing write", () => {
    expect(writeStorage("s", "1", "session")).toBe(true);
    expect(readStorage("s", "session")).toBe("1");
    expect(readStorage("missing")).toBeNull();
    // The two areas stay apart, and the default is local.
    expect(readStorage("s")).toBeNull();
    expect(writeStorage("l", "2")).toBe(true);
    expect(localStorage.getItem("l")).toBe("2");
    expect(readStorage("l", "session")).toBeNull();
    expect(writeStorage("l", null)).toBe(true);
    expect(localStorage.getItem("l")).toBeNull();
    sessionStorage.clear();

    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new Error("SecurityError");
      },
      sessionStorage: null,
    });
    expect(readStorage("k")).toBeNull();
    expect(writeStorage("k", "v")).toBe(false);
    expect(writeStorage("k", "v", "session")).toBe(false);

    vi.stubGlobal("window", {
      localStorage: {
        setItem: () => {
          throw new Error("QuotaExceededError");
        },
      },
    });
    expect(writeStorage("k", "v")).toBe(false);
  });

  it("scrollIntoView passes options through and skips elements without it", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const el = document.createElement("div");
    el.scrollIntoView = vi.fn();
    scrollIntoView(el, { behavior: "smooth" });
    scrollIntoView(el);
    expect(el.scrollIntoView).toHaveBeenNthCalledWith(1, { behavior: "smooth" });
    expect(el.scrollIntoView).toHaveBeenNthCalledWith(2, undefined);
    expect(() => scrollIntoView({} as Element)).not.toThrow();

    // Reduced motion turns only smooth into instant.
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const moved = vi.fn();
    el.scrollIntoView = moved;
    scrollIntoView(el, { behavior: "smooth", block: "center" });
    scrollIntoView(el, { behavior: "auto" });
    scrollIntoView(el);
    expect(moved.mock.calls).toEqual([
      [{ behavior: "instant", block: "center" }],
      [{ behavior: "auto" }],
      [undefined],
    ]);
  });

  it("timers run and cancel, and useTimeout.clear drops the pending call", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    after(10, fn);
    after(10, fn)();
    const stop = every(10, fn);
    vi.advanceTimersByTime(20);
    stop();
    vi.advanceTimersByTime(20);
    expect(fn).toHaveBeenCalledTimes(3);

    let t!: ReturnType<typeof useTimeout>;
    const Probe = () => {
      t = useTimeout();
      return null;
    };
    render(<Probe />);
    const late = vi.fn();
    t.set(late, 10);
    t.clear();
    t.clear();
    vi.advanceTimersByTime(10);
    expect(late).not.toHaveBeenCalled();

    // Unmount drops a pending call.
    const { unmount } = render(<Probe />);
    t.set(late, 10);
    unmount();
    vi.advanceTimersByTime(10);
    expect(late).not.toHaveBeenCalled();
  });

  it("media queries subscribe, tolerate old lists, and fall back without matchMedia", () => {
    const listeners: ((e: { matches: boolean }) => void)[] = [];
    const removeEventListener = vi.fn();
    const asked: string[] = [];
    vi.stubGlobal("matchMedia", (q: string) => {
      asked.push(q);
      return {
        matches: q === "(x)",
        addEventListener: (type: string, h: (e: { matches: boolean }) => void) => {
          if (type === "change") listeners.push(h);
        },
        removeEventListener,
      };
    });
    const fn = vi.fn();
    const off = onMediaChange("(x)", fn);
    listeners[0]!({ matches: false });
    off();
    expect(fn).toHaveBeenCalledExactlyOnceWith(false);
    expect(removeEventListener).toHaveBeenCalledWith("change", expect.any(Function));

    let value: boolean | undefined;
    const Probe = ({ q }: { q: string }) => {
      value = useMediaQuery(q);
      return null;
    };
    const view = render(<Probe q="(x)" />);
    expect(value).toBe(true);
    // A new query re-reads and re-subscribes.
    asked.length = 0;
    const subscribed = listeners.length;
    view.rerender(<Probe q="(y)" />);
    expect(listeners.length).toBeGreaterThan(subscribed);
    expect(value).toBe(false);
    expect(asked.filter((q) => q === "(y)").length).toBeGreaterThan(1);
    view.unmount();
    const Server = () => String(useMediaQuery("(x)", true));
    expect(renderToString(<Server />)).toBe("true");

    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    expect(onMediaChange("(x)", fn)()).toBeUndefined();

    vi.stubGlobal("matchMedia", undefined);
    expect(matchesMedia("(x)")).toBe(false);
    expect(onMediaChange("(x)", fn)()).toBeUndefined();
    vi.stubGlobal("window", undefined);
    expect(matchesMedia("(x)")).toBe(false);
  });
});

describe("useOnline", () => {
  const Probe = () => <i>{String(useOnline())}</i>;

  it("is true on the server", () => {
    expect(renderToString(<Probe />)).toContain("true");
  });

  it("follows offline and online, and unsubscribes on unmount", () => {
    const line = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const removed = vi.spyOn(window, "removeEventListener");
    const view = render(<Probe />);
    expect(view.container.textContent).toBe("false");
    line.mockReturnValue(true);
    act(() => void window.dispatchEvent(new Event("online")));
    expect(view.container.textContent).toBe("true");
    line.mockReturnValue(false);
    act(() => void window.dispatchEvent(new Event("offline")));
    expect(view.container.textContent).toBe("false");
    view.unmount();
    const types = removed.mock.calls.map(([type]) => type);
    expect(types).toContain("online");
    expect(types).toContain("offline");
    line.mockRestore();
    removed.mockRestore();
  });
});
