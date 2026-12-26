/**
 * Utility functions for asynchronous timing and event pacing.
 */

export type DebouncedFunction<T extends (...args: any[]) => void> = T & {
  cancel: () => void;
};

/**
 * Creates a debounced function that delays invoking `fn` until after `ms` milliseconds
 * have elapsed since the last time the debounced function was invoked.
 * Exposes `.cancel()` to discard any pending invocation.
 */
export function debounce<T extends (...args: any[]) => void>(fn: T, ms: number): DebouncedFunction<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const debounced = ((...args: any[]) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      fn(...args);
    }, ms);
  }) as unknown as DebouncedFunction<T>;

  debounced.cancel = () => {
    clearTimeout(timer);
    timer = undefined;
  };

  return debounced;
}
