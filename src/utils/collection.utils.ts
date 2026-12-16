export function getOrCreate<K, V>(map: Map<K, V>, key: K, factory: () => NoInfer<V>): V {
  let value = map.get(key);
  if (value === undefined) {
    value = factory();
    map.set(key, value);
  }
  return value;
}

export function incrementMap<K>(map: Map<K, number>, key: K, delta: number): void {
  map.set(key, (map.get(key) ?? 0) + delta);
}

export function groupBy<T, K>(items: readonly T[], keySelector: (item: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const item of items) {
    const key = keySelector(item);
    const list = getOrCreate(map, key, () => []);
    list.push(item);
  }
  return map;
}

export function sumBy<T>(items: readonly T[], selector: (item: T) => number): number {
  let total = 0;
  for (const item of items) {
    total += selector(item);
  }
  return total;
}

export function findExtreme<T>(
  items: Iterable<T>,
  selector: (item: T) => number,
  mode: 'max' | 'min'
): T | null {
  let best: T | null = null;
  let bestVal = mode === 'max' ? -Infinity : Infinity;
  for (const item of items) {
    const val = selector(item);
    if (best === null || (mode === 'max' ? val > bestVal : val < bestVal)) {
      best = item;
      bestVal = val;
    }
  }
  return best;
}
