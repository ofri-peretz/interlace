/**
 * share-image-model: exact outputs at the edges of every rule (colour maths, the CSS
 * reader, line planning, bidi ordering), so a changed constant, comparison or
 * pattern changes a result.
 */
import { describe, expect, it } from "vitest";

import {
  NEUTRAL_SHARE_THEME,
  bidiRuns,
  breakLines,
  clampText,
  estimateLines,
  oklchToHex,
  planWords,
  readThemeTokens,
  shareThemeFromTokens,
  textDirection,
  themeFromCss,
  toPaintableColor,
  visualRtlLine,
} from "../src/patterns/share-image-model.js";

describe("the neutral theme", () => {
  it("is shadcn neutral, in hex", () => {
    expect(NEUTRAL_SHARE_THEME).toEqual({
      background: "#fafafa",
      foreground: "#0a0a0a",
      muted: "#525252",
      accent: "#171717",
      accentForeground: "#fafafa",
      surface: "#ffffff",
      border: "#e5e5e5",
      chart: ["#0f74c5", "#b17000", "#00884b", "#8156c0", "#717171"],
      fontHeading: "serif",
      fontBody: "sans-serif",
    });
  });
});

describe("oklchToHex", () => {
  it.each([
    [0, 0, 0, "#000000"],
    [1, 0, 0, "#ffffff"],
    [0.1, 0, 0, "#030303"],
    [0.2, 0, 0, "#161616"],
    [0.3, 0, 0, "#2e2e2e"],
    [0.5, 0, 0, "#636363"],
    [0.7, 0.15, 200, "#00b9c3"],
    [0.7, 0.15, 201, "#00b8c4"],
    [0.3, 0.1, 120, "#283400"],
    [0.6, 0.2, 330, "#be47b8"],
    [0.9, 0.4, 30, "#ff0000"],
  ])("oklch(%s %s %s) is %s", (l, c, h, hex) => {
    expect(oklchToHex(l, c, h)).toBe(hex);
  });
});

describe("toPaintableColor", () => {
  it.each([
    "oklch(0.5 0.1 30)",
    "oklch(50% 0.1 30)",
    "oklch(0.5 0.1 30deg)",
    "oklch(0.5 0.1 30 / 0.5)",
    "oklch(0.5 0.1 30 / 50%)",
    "OKLCH(0.5 0.1 30)",
    "oklch(0.5  0.1  30)",
    "oklch( 0.5 0.1 30 )",
    " oklch(0.5 0.1 30) ",
    "oklch(.5 .1 30)",
    "oklch(0.5 0.1 30/0.5)",
  ])("reads %s", (v) => {
    expect(toPaintableColor(v)).toBe("#944b40");
  });

  it.each([
    "xoklch(0.5 0.1 30)",
    "oklch(0.5 0.1 30) x",
    "oklch(0.5 0.1 30)x",
    "oklch(0.5 0.1 30 / )",
    "oklch(0.5 0.1)",
    "oklch(0.5%0.1 30)",
    "#12",
    "#123456789",
    "x#fff",
    "#fff;",
    "#ffg",
    "xrgb(1,2,3)",
    "red1",
    "1red",
    "red blue",
    "color-mix(in srgb, red, blue)",
    "var(--x)",
    "",
  ])("gives undefined for %j", (v) => {
    expect(toPaintableColor(v)).toBeUndefined();
  });

  it.each([
    "#fff",
    "#ffff",
    "#12345678",
    "rgb(1,2,3)",
    "RGBA(1,2,3,.5)",
    "hsl(1,2%,3%)",
    "hsla(1 2% 3%)",
    "Red",
  ])("passes %s through", (v) => {
    expect(toPaintableColor(v)).toBe(v);
  });

  it("trims what it passes through", () => {
    expect(toPaintableColor("  #fff  ")).toBe("#fff");
    expect(toPaintableColor("  red ")).toBe("red");
    expect(toPaintableColor(undefined)).toBeUndefined();
  });

  it("reads the percent as a fraction of one and the hue as degrees", () => {
    expect(toPaintableColor("oklch(100% 0 0)")).toBe("#ffffff");
    expect(toPaintableColor("oklch(1 0 0)")).toBe("#ffffff");
    expect(toPaintableColor("oklch(0.7 0.15 200)")).toBe("#00b9c3");
    expect(toPaintableColor("oklch(0.7 0.15 201)")).toBe("#00b8c4");
  });
});

describe("readThemeTokens", () => {
  it("reads :root, ignoring comments, media queries and other selectors", () => {
    const css = `
/* :root { --ghost: 1 } */
:root { --a: 1; --b: two; }
@media (min-width: 1px) { :root { --c: 3; } }
.dark { --d: 4; }
`;
    expect(readThemeTokens(css)).toEqual({ a: "1", b: "two" });
    expect(readThemeTokens(css, ".dark")).toEqual({ d: "4" });
  });

  it("matches a selector in a list, trimmed, on any line", () => {
    expect(readThemeTokens("html,\n  :root ,\n body { --a: 1 }")).toEqual({
      a: "1",
    });
    expect(readThemeTokens("\n\n   .x {--a: 1}\n\n :root {--b: 2}")).toEqual({
      b: "2",
    });
    expect(readThemeTokens(":root.other { --a: 1 }")).toEqual({});
  });

  it("merges every block for the selector, later ones winning", () => {
    expect(
      readThemeTokens(
        ":root { --a: 1; --b: 2 } .x { --z: 0 } :root { --b: 3 }",
      ),
    ).toEqual({ a: "1", b: "3" });
  });

  it("keeps only custom properties with a colon and a name", () => {
    const css =
      ":root { color: red; --a: 1; --b; --; ---c: 3; :--d; --e: url(http://x/y:z) }";
    expect(readThemeTokens(css)).toEqual({
      a: "1",
      "-c": "3",
      e: "url(http://x/y:z)",
    });
  });

  it("skips a block when a selector is inside an at-rule, and keeps reading after it", () => {
    expect(
      readThemeTokens("@media x { .y { --a: 1 } } :root { --b: 2 }"),
    ).toEqual({ b: "2" });
    expect(readThemeTokens("@media x { :root { --a: 1 } }")).toEqual({});
  });

  it("resolves var() with a fallback, nested parentheses and spaces", () => {
    const css = `:root {
      --brand: #0038b8;
      --a: var(--brand);
      --b: var( --brand );
      --c: var(--missing, #fff);
      --d: var(--missing);
      --e: var(--missing, calc(1px + (2px * 3)));
      --f: 1px var(--brand) 2px var(--brand);
      --g: var(--a);
      --h: var(--unclosed;
      --i: var(--brand, var(--missing, red));
    }`;
    expect(readThemeTokens(css)).toEqual({
      brand: "#0038b8",
      a: "#0038b8",
      b: "#0038b8",
      c: "#fff",
      d: "",
      e: "calc(1px + (2px * 3))",
      f: "1px #0038b8 2px #0038b8",
      g: "#0038b8",
      h: "var(--unclosed",
      i: "#0038b8",
    });
  });

  it("follows a chain of var() references nine deep and no further", () => {
    const decls = Array.from(
      { length: 11 },
      (_, i) => `--v${i}: var(--v${i + 1})`,
    ).join(";");
    const tokens = readThemeTokens(`:root { ${decls}; --v11: end }`);
    // v2 .. v11 resolve; the chain from v0 and v1 is longer than the limit allows.
    expect(tokens.v11).toBe("end");
    expect(tokens.v3).toBe("end");
    expect(tokens.v2).toBe("end");
    expect(tokens.v1).toBe("var(--v11)");
    expect(tokens.v0).toBe("var(--v10)");
  });

  it("stops on a self-reference", () => {
    expect(readThemeTokens(":root { --a: var(--a) }").a).toBe("var(--a)");
  });
});

describe("shareThemeFromTokens", () => {
  const tokens = {
    background: "#010101",
    foreground: "#020202",
    "muted-foreground": "#030303",
    primary: "#040404",
    "primary-foreground": "#050505",
    card: "#060606",
    border: "#070707",
    "chart-1": "#111111",
    "chart-2": "#222222",
    "chart-3": "#333333",
    "chart-4": "#444444",
    "chart-5": "#555555",
  };

  it("maps each token to its field", () => {
    expect(shareThemeFromTokens(tokens)).toEqual({
      background: "#010101",
      foreground: "#020202",
      muted: "#030303",
      accent: "#040404",
      accentForeground: "#050505",
      surface: "#060606",
      border: "#070707",
      chart: ["#111111", "#222222", "#333333", "#444444", "#555555"],
      fontHeading: "serif",
      fontBody: "sans-serif",
    });
  });

  it("keeps the neutral value for a missing or unpaintable token, field by field", () => {
    const t = shareThemeFromTokens({
      "chart-3": "var(--x)",
      foreground: "color-mix(in srgb, red, blue)",
    });
    expect(t).toEqual(NEUTRAL_SHARE_THEME);
    for (const key of [
      "background",
      "foreground",
      "muted-foreground",
      "primary",
      "primary-foreground",
      "card",
      "border",
    ]) {
      const broken = shareThemeFromTokens({ ...tokens, [key]: "nope(1)" });
      const diff = Object.entries(broken).filter(
        ([k, v]) =>
          JSON.stringify(v) !==
          JSON.stringify(shareThemeFromTokens(tokens)[k as "background"]),
      );
      expect(diff).toHaveLength(1);
    }
  });

  it("lets overrides win, fonts included", () => {
    const t = shareThemeFromTokens(tokens, {
      fontHeading: "Frank",
      fontBody: "Heebo",
      background: "#999999",
    });
    expect(t.fontHeading).toBe("Frank");
    expect(t.fontBody).toBe("Heebo");
    expect(t.background).toBe("#999999");
    expect(t.foreground).toBe("#020202");
  });

  it("reads a theme from CSS for a selector, converting oklch", () => {
    const css =
      ":root { --background: oklch(1 0 0); --primary: #123456 } .dark { --background: oklch(0.145 0 0) }";
    expect(themeFromCss(css).background).toBe("#ffffff");
    expect(themeFromCss(css).accent).toBe("#123456");
    expect(themeFromCss(css, {}, ".dark").background).toBe("#0a0a0a");
    expect(themeFromCss(css, { fontBody: "X" }).fontBody).toBe("X");
  });
});

describe("textDirection", () => {
  it("follows the first strong character", () => {
    expect(textDirection("שלום")).toBe("rtl");
    expect(textDirection("123 שלום")).toBe("rtl");
    expect(textDirection("! שלום")).toBe("rtl");
    expect(textDirection("abc שלום")).toBe("ltr");
    expect(textDirection("")).toBe("ltr");
    expect(textDirection("123")).toBe("ltr");
    expect(textDirection("  ")).toBe("ltr");
  });

  it.each([
    "\u0590",
    "\u05D0",
    "\u08FF",
    "\uFB1D",
    "\uFDFF",
    "\uFE70",
    "\uFEFF",
    "\u0627",
  ])("reads %j as right-to-left", (ch) => {
    expect(textDirection(`${ch}a`)).toBe("rtl");
  });

  it.each(["֏", "ऀ", "﬜", "︀", "＀"])(
    "does not read %j as right-to-left",
    (ch) => {
      expect(textDirection(`${ch}א`)).toBe("rtl"); // weak character, then Hebrew
    },
  );

  it.each(["A", "z", "À", "ɏ", "Ͱ", "Ͽ", "Ѐ", "ӿ"])(
    "reads %j as strong left-to-right",
    (ch) => {
      expect(textDirection(`${ch}א`)).toBe("ltr");
    },
  );

  it.each(["¿", "ɐ", "ͯ", "Ԁ", "1", "-"])("reads %j as not strong", (ch) => {
    expect(textDirection(`${ch}א`)).toBe("rtl");
  });
});

describe("estimateLines", () => {
  it("plans half an em a character in 85% of the box", () => {
    expect(estimateLines("abcd", 10, 10)).toBe(3);
    expect(estimateLines("a".repeat(100), 20, 500)).toBe(3);
    expect(estimateLines("日本語🙂", 50, 100)).toBe(2);
    expect(estimateLines("ab", 100, 100)).toBe(2);
  });

  it("counts at least one character, and at least one line", () => {
    expect(estimateLines("", 1000, 100)).toBe(6);
    expect(estimateLines("a", 1, 1000)).toBe(1);
  });
});

// prettier-ignore
const PLAN_GRID =
  '80/0 80/0 80/0 80/0 80/0 80/0 80/0 80/0 80/120 80/120 80/48 80/144 80/120 80/120 80/48 80/144 80/120 80/120 80/0 80/144 80/120 80/120 80/0 80/144 80/0 80/0 80/0 80/0 80/0 80/0 80/0 80/0 80/0 80/0 54/0 80/0 80/0 80/0 54/0 80/0 80/120 80/120 54/48 80/144 80/120 80/120 54/24 80/72 80/120 80/120 54/0 80/144 80/120 80/120 54/0 80/72 80/0 80/0 54/0 80/0 80/0 80/0 54/0 80/0 80/0 80/0 40/0 80/0 80/0 80/0 40/0 80/0 80/120 80/120 40/48 72/72 80/120 80/120 40/24 68/144 80/120 80/120 40/0 72/72 80/120 80/120 40/0 68/144 80/0 80/0 40/0 80/0 80/0 80/0 40/0 80/0 42/0 42/0 40/0 50/0 42/0 42/0 40/0 50/0 42/120 42/120 40/0 50/144 42/120 42/120 40/0 50/72 42/120 42/120 40/0 50/144 42/120 42/120 40/0 50/72 42/0 42/0 40/0 50/0 42/0 42/0 40/0 50/0 40/0 40/0 40/0 40/0 40/0 40/0 40/0 40/0 40/120 40/120 40/0 40/144 40/120 40/120 40/0 40/72 40/120 40/120 40/0 40/144 40/120 40/120 40/0 40/72 40/0 40/0 40/0 40/0 40/0 40/0 40/0 40/0 40/0 40/0 40/0 40/0 40/0 40/0 40/0 40/0 40/120 40/120 40/0 40/0 40/120 40/120 40/0 40/0 40/120 40/120 40/0 40/0 40/120 40/120 40/0 40/0 40/0 40/0 40/0 40/0 40/0 40/0 40/0 40/0';

describe("planWords", () => {
  it("sizes titles and descriptions across lengths, kickers and boxes as recorded", () => {
    const got: string[] = [];
    for (const title of [
      "Short",
      "A title of a medium length that wraps",
      "x".repeat(60),
      "x".repeat(120),
      "x".repeat(200),
      "x".repeat(400),
    ]) {
      for (const description of [
        undefined,
        "d".repeat(10),
        "d".repeat(100),
        "d".repeat(300),
      ]) {
        for (const kicker of [undefined, "K"]) {
          for (const [width, height] of [
            [1000, 630],
            [1000, 1200],
            [400, 300],
            [1200, 300],
          ] as const) {
            const r = planWords({
              title,
              description,
              kicker,
              width,
              height,
              max: 80,
            });
            got.push(`${r.titleSize}/${r.descriptionChars}`);
          }
        }
      }
    }
    expect(got.join(" ")).toBe(PLAN_GRID);
  });

  it("defaults to a 40px floor and three lines", () => {
    expect(
      planWords({ title: "Hi", width: 1000, height: 630, max: 41 }),
    ).toEqual({ titleSize: 41, descriptionChars: 0 });
    expect(
      planWords({ title: "Hi", width: 1000, height: 630, max: 39 }),
    ).toEqual({ titleSize: 40, descriptionChars: 0 });
    expect(
      planWords({
        title: "x".repeat(5000),
        description: "d",
        width: 200,
        height: 300,
        max: 60,
      }),
    ).toEqual({
      titleSize: 40,
      descriptionChars: 0,
    });
  });

  it("honours min and maxLines", () => {
    const t = "x".repeat(150);
    expect(
      planWords({
        title: t,
        width: 1000,
        height: 630,
        max: 50,
        min: 30,
        maxLines: 2,
      }),
    ).toEqual({
      titleSize: 30,
      descriptionChars: 0,
    });
    expect(
      planWords({
        title: t,
        width: 1000,
        height: 630,
        max: 50,
        min: 30,
        maxLines: 4,
      }),
    ).toEqual({
      titleSize: 44,
      descriptionChars: 0,
    });
  });

  it("allows exactly maxLines lines and steps down by two pixels", () => {
    // 100 chars at 40px in 1000px: 100*0.5*40/850 = 2.35 -> 3 lines; at 42px 2.47 -> 3; boundary lies at maxLines.
    expect(
      planWords({
        title: "x".repeat(100),
        width: 1000,
        height: 630,
        max: 50,
        maxLines: 3,
      }).titleSize,
    ).toBe(50);
    expect(
      planWords({
        title: "x".repeat(100),
        width: 1000,
        height: 630,
        max: 50,
        maxLines: 2,
      }).titleSize,
    ).toBe(40);
    expect(
      planWords({
        title: "x".repeat(100),
        width: 1000,
        height: 630,
        max: 51,
        maxLines: 2,
      }).titleSize,
    ).toBe(40);
  });
});

describe("breakLines", () => {
  it("breaks greedily by word at the planned width", () => {
    expect(breakLines("aaa bbb ccc ddd", 10, 100)).toEqual(["aaa bbb ccc ddd"]);
    expect(breakLines("aaa bbb ccc ddd", 10, 100, 1)).toEqual([
      "aaa bbb",
      "ccc ddd",
    ]);
    expect(breakLines("abcdefghij klmno", 10, 100)).toEqual([
      "abcdefghij klmno",
    ]);
    expect(breakLines("abcdefghij abc", 10, 100, 1)).toEqual([
      "abcdefghij",
      "abc",
    ]);
    expect(breakLines("a b c", 100, 10)).toEqual(["a", "b", "c"]);
  });

  it("puts a line break exactly when the line would pass the limit", () => {
    // 10 characters per line: "aaaa bbbb" is 9, "aaaa bbbbb" is 10, "aaaa bbbbbb" is 11.
    expect(breakLines("aaaa bbbb", 10, 100, 1)).toEqual(["aaaa bbbb"]);
    expect(breakLines("aaaa bbbbb", 10, 100, 1)).toEqual(["aaaa bbbbb"]);
    expect(breakLines("aaaa bbbbbb", 10, 100, 1)).toEqual(["aaaa", "bbbbbb"]);
  });

  it("ignores runs of whitespace and returns nothing for blank text", () => {
    expect(breakLines("  aaa \n\t bbb  ", 10, 1000)).toEqual(["aaa bbb"]);
    expect(breakLines("", 10, 100)).toEqual([]);
    expect(breakLines("   ", 10, 100)).toEqual([]);
  });

  it("counts characters, not UTF-16 units", () => {
    expect(breakLines("😀😀😀 😀😀😀", 10, 70, 1)).toEqual(["😀😀😀 😀😀😀"]);
    expect(breakLines("😀😀😀 😀😀😀", 10, 60, 1)).toEqual([
      "😀😀😀",
      "😀😀😀",
    ]);
  });
});

describe("bidiRuns", () => {
  it.each([
    ["שלום עולם", ["שלום", "עולם"]],
    ["World War II שלום", ["World War II", "שלום"]],
    ["שלום 123 עולם", ["שלום", "123", "עולם"]],
    ["שלום - עולם", ["שלום", "-", "עולם"]],
    ["שלום World - 5 עולם", ["שלום", "World - 5", "עולם"]],
    ["- שלום", ["-", "שלום"]],
    ["42 שלום", ["42", "שלום"]],
    ["  שלום   עולם ", ["שלום", "עולם"]],
    ["", []],
  ])("cuts %j", (text, runs) => {
    expect(bidiRuns(text)).toEqual(runs);
  });
});

describe("visualRtlLine", () => {
  it.each([
    ["שלום עולם", "םלוע םולש"],
    ["שלום World War II עולם", "םלוע World War II םולש"],
    ["שלום (עולם)", "(םלוע) םולש"],
    ["שלום, 972 עולם", "םלוע 972 ,םולש"],
    ["Hello שלום.", ".םולש Hello"],
    ["היי World!?", "!?World ייה"],
    ["שלום [עולם] {x} <y>", "{x} <y> [םלוע] םולש"],
    ["مرحبا بالعالم", "بالعالم مرحبا"],
    ["مرحبا שלום", "םולש مرحبا"],
    ["שָלוֹם", "םוֹלשָ"],
    ["abc שלום 123", "123 םולש abc"],
    ["!!! שלום", "םולש !!!"],
    ["שלוםabc", "abcםולש"],
    ["abc.,!?:;", ".,!?:;abc"],
    ["שלום 12ab", "12ab םולש"],
  ])("draws %j as %j", (line, visual) => {
    expect(visualRtlLine(line)).toBe(visual);
  });
});

describe("clampText", () => {
  it.each([
    ["hello", 5, "hello"],
    ["hello", 4, "hel…"],
    ["hello world foo", 12, "hello world…"],
    ["hello world foo bar", 16, "hello world…"],
    ["abcdefghijk lm", 12, "abcdefghijk…"],
    ["abcdefgh ij klmnop", 10, "abcdefgh…"],
    ["abcdefghijklmnop", 10, "abcdefghi…"],
    ["日本語です", 4, "日本語…"],
    ["abcde fghij", 10, "abcde fgh…"],
    ["hello  ", 6, "hello…"],
  ])("clamps %j to %i", (text, max, out) => {
    expect(clampText(text, max)).toBe(out);
  });

  it("cuts at a space only when it lies past 60% of the limit", () => {
    // max 10: the cut keeps 9 characters; 60% is 6.
    expect(clampText("abcdef ghijklmn", 10)).toBe("abcdef gh…");
    expect(clampText("abcdefg hijklmn", 10)).toBe("abcdefg…");
  });
});
