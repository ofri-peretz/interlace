/** GitHub fetchers, unauthenticated: 60 requests an hour per IP, so each page asks for as little as it can. */
import { fail, getJson, ok, type Fetch, type Result } from "./result";
import { weekStart } from "./dates";
import type { Point } from "./series";

export const GH_SRC = {
  label: "GitHub REST API",
  href: "https://docs.github.com/rest",
};

export interface GhUser {
  login: string;
  name: string | null;
  bio: string | null;
  avatar_url: string;
  html_url: string;
  followers: number;
  public_repos: number;
  created_at: string;
}

export interface GhRepo {
  name: string;
  html_url: string;
  description: string | null;
  stargazers_count: number;
  forks_count: number;
  language: string | null;
  fork: boolean;
  archived: boolean;
  pushed_at: string | null;
}

export interface GhEvent {
  type: string;
  created_at: string;
}

export const fetchUser = (f: Fetch, user: string) =>
  getJson<GhUser>(
    f,
    `https://api.github.com/users/${encodeURIComponent(user)}`,
    GH_SRC,
  );

/** Own (non-fork) repositories, most stars first. */
export async function fetchRepos(
  f: Fetch,
  user: string,
): Promise<Result<GhRepo[]>> {
  const res = await getJson<GhRepo[]>(
    f,
    `https://api.github.com/users/${encodeURIComponent(user)}/repos?per_page=100&sort=pushed`,
    GH_SRC,
  );
  if (!res.ok) return res;
  if (!Array.isArray(res.value)) return fail("unexpected response", GH_SRC);
  return ok(
    res.value
      .filter((r) => !r.fork)
      .sort((a, b) => b.stargazers_count - a.stargazers_count),
    GH_SRC,
  );
}

/** The events API keeps about 90 days and 300 events; the page says so. */
export const fetchEvents = (f: Fetch, user: string) =>
  getJson<GhEvent[]>(
    f,
    `https://api.github.com/users/${encodeURIComponent(user)}/events/public?per_page=100`,
    GH_SRC,
  );

/** Events per Monday-start week, oldest first. Weeks with none are 0: the API did answer for them. */
export function eventsByWeek(events: readonly GhEvent[]): Point[] {
  const counts = new Map<string, number>();
  for (const e of events) {
    const key = weekStart(e.created_at.slice(0, 10));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([t, v]) => ({ t, v }));
}
