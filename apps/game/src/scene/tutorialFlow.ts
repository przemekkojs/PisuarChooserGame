/** Pure navigation rules of the tutorial. */
export function nextIndex(i: number, n: number): number {
  return Math.min(n - 1, i + 1);
}
export function prevIndex(i: number, _n: number): number {
  return Math.max(0, i - 1);
}
export function isLast(i: number, n: number): boolean {
  return i >= n - 1;
}
export function afterBack(confirmOpen: boolean): 'openConfirm' | 'closeConfirm' {
  return confirmOpen ? 'closeConfirm' : 'openConfirm';
}
export function shouldAutoStart(seen: boolean): boolean {
  return !seen;
}
