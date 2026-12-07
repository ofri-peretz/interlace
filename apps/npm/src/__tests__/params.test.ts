import { describe, expect, it } from "vitest";
import {
  compareHref,
  isGithubUser,
  parseNames,
  searchTarget,
} from "../lib/params";

describe("params", () => {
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
    expect(searchTarget("oxmutate")).toBe("/package?name=oxmutate");
    expect(searchTarget("react,vue")).toBe("/compare?p=react,vue");
    expect(searchTarget("!!")).toBeNull();
  });
  it("encodes scoped names in links", () => {
    expect(compareHref(["@types/node", "react"])).toBe(
      "/compare?p=%40types%2Fnode,react",
    );
  });
  it("validates GitHub logins", () => {
    expect(isGithubUser("ofri-peretz")).toBe(true);
    expect(isGithubUser("-bad")).toBe(false);
  });
});
