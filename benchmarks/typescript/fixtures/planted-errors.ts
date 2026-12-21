export const a: number = 'x';
function f(n: number) {
  return n;
}
f('s');
declare const m: Map<string, { v: number }>;
export const b = m.get('k').v;
export const c = (x) => x;
export const d = { p: 1 }.q;
type Pick2<T, K extends keyof T> = { [P in K]: T[P] };
export type E = Pick2<{ a: 1 }, 'z'>;
export const g: readonly number[] = [1];
g.push(2);
export async function h(): Promise<string> {
  return 1;
}
