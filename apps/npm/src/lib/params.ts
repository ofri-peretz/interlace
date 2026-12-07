/** Query-string parsing. A static export has no path params, so the subject lives in `?p=`, `?name=` and `?user=`. */

export const MAX_COMPARE = 8;

const NPM_NAME = /^(@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9~-][a-z0-9._~-]*$/;
const GH_USER = /^[a-z0-9](?:[a-z0-9-]{0,38})$/i;

export const isPackageName = (name: string): boolean =>
  name.length <= 214 && NPM_NAME.test(name);
export const isGithubUser = (user: string): boolean => GH_USER.test(user);

/** `react, vue,react` -> `["react","vue"]`: trimmed, valid, unique, at most 8. */
export function parseNames(raw: string | null | undefined): string[] {
  const seen = new Set<string>();
  for (const part of (raw ?? "").split(",")) {
    const name = part.trim().toLowerCase();
    if (isPackageName(name)) seen.add(name);
  }
  return [...seen].slice(0, MAX_COMPARE);
}

export const compareHref = (names: readonly string[]): string =>
  `/compare?p=${names.map(encodeURIComponent).join(",")}`;
export const packageHref = (name: string): string =>
  `/package?name=${encodeURIComponent(name)}`;
/** The npm username of /author; `u` is accepted as a short alias of `name`. */
export const authorParam = (p: URLSearchParams): string =>
  (p.get("name") ?? p.get("u") ?? "").trim().toLowerCase();
export const authorHref = (name: string): string =>
  `/author?name=${encodeURIComponent(name)}`;
export const githubHref = (user: string): string =>
  `/github?user=${encodeURIComponent(user)}`;

/** The search box: one name opens the package page, several open a comparison. */
export function searchTarget(input: string): string | null {
  const names = parseNames(input);
  if (names.length === 0) return null;
  return names.length === 1 ? packageHref(names[0]) : compareHref(names);
}
