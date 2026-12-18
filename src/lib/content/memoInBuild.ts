/**
 * Memoize an async loader during static builds while staying uncached in `dev`
 * so content edits reflect immediately on reload.
 */
export function memoInBuild<T>(loader: () => Promise<T>): () => Promise<T> {
  let cached: Promise<T> | null = null;
  return () => {
    if (import.meta.env?.DEV) return loader();
    cached ??= loader().catch((error: unknown) => {
      cached = null;
      throw error;
    });
    return cached;
  };
}
