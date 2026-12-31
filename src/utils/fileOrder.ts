/** Move, rather than swap, so all intervening pages retain their relative order. */
export function moveFile<T>(
  files: readonly T[],
  from: number,
  to: number,
): T[] {
  const result = [...files];
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    from >= files.length ||
    to < 0 ||
    to >= files.length ||
    from === to
  ) {
    return result;
  }
  const [file] = result.splice(from, 1) as [T];
  result.splice(to, 0, file);
  return result;
}

/** Move a contiguous or arbitrary set of files to a gap index (0..files.length) while preserving their relative order. */
export function moveFilesToSlot<T extends { id: string }>(
  files: readonly T[],
  movingIds: ReadonlySet<string>,
  insertIndex: number,
): T[] {
  if (movingIds.size === 0 || files.length === 0) {
    return [...files];
  }
  const clampedInsert = Math.max(0, Math.min(files.length, insertIndex));
  const moving: T[] = [];
  const remaining: T[] = [];
  let targetInRemaining = 0;

  files.forEach((file, index) => {
    if (movingIds.has(file.id)) {
      moving.push(file);
    } else {
      remaining.push(file);
      if (index < clampedInsert) {
        targetInRemaining++;
      }
    }
  });

  if (moving.length === 0) {
    return [...files];
  }

  remaining.splice(targetInRemaining, 0, ...moving);
  return remaining;
}

/** Follow the server's legacy order; do not approximate its numeric filename key. */
export function sortFilesByIds<T extends { id: string }>(
  files: readonly T[],
  ids: readonly string[],
): T[] {
  const positions = new Map(ids.map((id, index) => [id, index]));
  return [...files].sort(
    (a, b) =>
      (positions.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
      (positions.get(b.id) ?? Number.MAX_SAFE_INTEGER),
  );
}
