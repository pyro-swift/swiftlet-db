# Use a live query in React

Copy this hook into your app. It uses React 18 or later; Swiftlet DB does not depend on React.

```ts
import { useMemo, useSyncExternalStore } from "react";
import type { Query } from "swiftlet-db";

export function useLiveQuery<T>(query: Query<T>): T[] {
  const store = useMemo(() => {
    let rows = query.exec();
    return {
      read: () => rows,
      subscribe: (notify: () => void) =>
        query.subscribe((next) => {
          rows = next;
          notify();
        }),
    };
  }, [query]);

  return useSyncExternalStore(store.subscribe, store.read);
}
```

Keep the query instance stable. The hook caches the last result instead of returning a new array on every render. Subscription delivers the current rows immediately, including writes made before React subscribed.

```tsx
const top3 = players.where({}).orderBy("score", "desc").limit(3);

function Leaderboard() {
  const rows = useLiveQuery(top3);
  return <ol>{rows.map(p => <li key={typeof p.id + ":" + p.id}>{p.score}</li>)}</ol>;
}
```

This example is for client rendering. With Svelte, the query itself is a readable store: its [subscribe](api.md) method delivers immediately and returns an unsubscribe function.
