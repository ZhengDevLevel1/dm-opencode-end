import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import Sortable from "sortablejs";

interface SortableItem {
  id: number;
}

interface LongPressSortOptions<T extends SortableItem> {
  items: T[];
  group: string;
  onCommit: (items: T[]) => void;
  disabled?: boolean;
  delay?: number;
  animation?: number;
  dragHandle?: boolean;
}

const INTERACTIVE_SELECTOR =
  "button:not([data-sort-handle]), a, input, textarea, select, [data-no-sort]";

function moveItem<T>(items: T[], fromIndex: number, toIndex: number): T[] | null {
  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex || toIndex >= items.length) {
    return null;
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  if (!moved) return null;
  next.splice(toIndex, 0, moved);
  return next;
}

export function useLongPressSort<T extends SortableItem>({
  items,
  group,
  onCommit,
  disabled = false,
  delay = 220,
  animation = 260,
  dragHandle = false,
}: LongPressSortOptions<T>) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const itemsRef = useRef(items);
  const onCommitRef = useRef(onCommit);
  const itemsKey = items.map((item) => item.id).join(",");

  itemsRef.current = items;
  onCommitRef.current = onCommit;

  useEffect(() => {
    if (!container || disabled) return;

    const instance = Sortable.create(container, {
      animation,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      draggable: "[data-sortable-id]",
      handle: dragHandle ? "[data-sort-handle]" : undefined,
      delay,
      delayOnTouchOnly: false,
      touchStartThreshold: 6,
      forceFallback: true,
      fallbackOnBody: true,
      fallbackTolerance: 4,
      ghostClass: "catalog-sort-ghost",
      chosenClass: "catalog-sort-chosen",
      dragClass: "catalog-sort-drag",
      ignore: "a",
      filter: INTERACTIVE_SELECTOR,
      preventOnFilter: false,
      scroll: true,
      scrollSensitivity: 100,
      scrollSpeed: 12,
      bubbleScroll: true,
      swapThreshold: 0.65,
      onStart: () => {
        document.body.style.cursor = "grabbing";
      },
      onEnd: () => {
        document.body.style.cursor = "";
        const orderedIds = Array.from(
          container.querySelectorAll<HTMLElement>("[data-sortable-id]"),
        )
          .map((element) => Number(element.dataset.sortableId))
          .filter((id) => Number.isFinite(id));
        const byId = new Map(itemsRef.current.map((item) => [item.id, item]));
        const ordered = orderedIds
          .map((id) => byId.get(id))
          .filter((item): item is T => Boolean(item));
        if (ordered.length !== itemsRef.current.length) return;
        if (ordered.every((item, index) => item.id === itemsRef.current[index]?.id)) {
          return;
        }
        onCommitRef.current(ordered);
      },
    });

    return () => {
      document.body.style.cursor = "";
      instance.destroy();
    };
  }, [animation, container, delay, disabled, dragHandle, itemsKey]);

  const setContainerRef = useCallback((node: HTMLElement | null) => {
    setContainer(node);
  }, []);

  const getGroupProps = useCallback(
    () => ({
      ref: setContainerRef,
      "data-sortable-group": group,
    }),
    [group, setContainerRef],
  );

  const getItemProps = useCallback(
    (id: number) => ({
      tabIndex: 0,
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        if (disabled || event.target !== event.currentTarget) return;
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        const current = itemsRef.current;
        const fromIndex = current.findIndex((item) => item.id === id);
        const toIndex = fromIndex + (event.key === "ArrowUp" ? -1 : 1);
        const next = moveItem(current, fromIndex, toIndex);
        if (next) onCommitRef.current(next);
      },
    }),
    [disabled],
  );

  return {
    items,
    getGroupProps,
    getItemProps,
  };
}
