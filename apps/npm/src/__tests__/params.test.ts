import { describe, expect, it } from "vitest";
import {
  authorParam,
  compareHref,
  isGithubUser,
  parseNames,
  searchTarget,
} from "../lib/params";

describe("params", () => {
  it("reads the author from name, or u as its alias", () => {
    const q = (s: string) => authorParam(new URLSearchParams(s));
    expect(q("u=SindreSorhus")).toBe("sindresorhus");
    expect(q("name=a&u=b")).toBe("a");
    expect(q("")).toBe("");
  });
  it("parses, lowercases, dedupes, drops invalid names and caps at 8", () => {
    expect(parseNames(" React, vue ,react,Bad Name,@types/node")).toEqual([
      "react",
      "vue",
      "@types/node",
    ]);
    expect(
      parseNames(Array.from({ length: 12 }, (_, i) => `p${i}`).join(","))
        .length,
    ).toBe(8);
    expect(parseNames(null)).toEqual([]);
  });
  it("routes the search box", () => {
    expect(searchTarget("react")).toBe("/package?name=react");
    expect(searchTarget("react,vue")).toBe("/compare?p=react,vue");
    expect(searchTarget("!!")).toBeNull();
  });
  it("encodes scoped names in links", () => {
    expect(compareHref(["@types/node", "react"])).toBe(
      "/compare?p=%40types%2Fnode,react",
    );
  });
  it("validates GitHub logins", () => {
    expect(isGithubUser("vercel")).toBe(true);
    expect(isGithubUser("-bad")).toBe(false);
  });
});
