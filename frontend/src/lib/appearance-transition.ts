type Resolver = () => void;

let gateActive = false;
let gateCovered = true;
let coverWaiters: Resolver[] = [];
const pendingTasks = new Set<Promise<void>>();

function releaseCoverWaiters() {
  const waiters = coverWaiters;
  coverWaiters = [];
  waiters.forEach((resolve) => resolve());
}

export function beginAppearanceCover(): void {
  gateActive = true;
  gateCovered = false;
}

export function markAppearanceCovered(): void {
  if (!gateActive) return;
  gateCovered = true;
  releaseCoverWaiters();
}

export function endAppearanceCover(): void {
  gateActive = false;
  gateCovered = true;
  releaseCoverWaiters();
}

export function whenAppearanceCovered(): Promise<void> {
  if (!gateActive || gateCovered) return Promise.resolve();
  return new Promise<void>((resolve) => {
    coverWaiters.push(resolve);
  });
}

export function trackAppearanceTask<T>(task: Promise<T>): Promise<T> {
  const tracked: Promise<void> = task
    .then(
      () => undefined,
      () => undefined,
    )
    .finally(() => {
      pendingTasks.delete(tracked);
    });
  pendingTasks.add(tracked);
  return task;
}

export async function waitForAppearanceTasks(): Promise<void> {
  for (let round = 0; round < 2; round++) {
    while (pendingTasks.size > 0) {
      await Promise.allSettled([...pendingTasks]);
    }
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => resolve());
    });
  }
}
