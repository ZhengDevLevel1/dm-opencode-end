import { useCallback, useState } from "react";

export function usePendingIds() {
  const [pendingIds, setPendingIds] = useState<Set<number>>(() => new Set());

  const markPending = useCallback((id: number, pending: boolean) => {
    setPendingIds((current) => {
      if (current.has(id) === pending) return current;
      const next = new Set(current);
      if (pending) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  return { pendingIds, markPending };
}
