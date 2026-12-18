import { useEffect, useState } from "react";

type Subscriber = (now: Date) => void;

interface NowBucket {
  intervalMs: number;
  subscribers: Set<Subscriber>;
  timer: number | null;
}

const buckets = new Map<number, NowBucket>();
let visibilityBound = false;

function schedule(bucket: NowBucket) {
  if (bucket.timer !== null || bucket.subscribers.size === 0) return;
  if (typeof document !== "undefined" && document.hidden) return;
  const delay = Math.max(0, bucket.intervalMs - (Date.now() % bucket.intervalMs));
  bucket.timer = window.setTimeout(() => {
    bucket.timer = null;
    if (bucket.subscribers.size === 0) return;
    if (typeof document !== "undefined" && document.hidden) return;
    const now = new Date();
    bucket.subscribers.forEach((subscriber) => subscriber(now));
    schedule(bucket);
  }, delay);
}

function pauseBucket(bucket: NowBucket) {
  if (bucket.timer === null) return;
  window.clearTimeout(bucket.timer);
  bucket.timer = null;
}

function handleVisibilityChange() {
  const hidden = document.hidden;
  const now = new Date();
  buckets.forEach((bucket) => {
    if (hidden) {
      pauseBucket(bucket);
      return;
    }
    if (bucket.subscribers.size === 0) return;
    bucket.subscribers.forEach((subscriber) => subscriber(now));
    schedule(bucket);
  });
}

function bindVisibility() {
  if (visibilityBound || typeof document === "undefined") return;
  visibilityBound = true;
  document.addEventListener("visibilitychange", handleVisibilityChange);
}

function unbindVisibility() {
  if (!visibilityBound || buckets.size > 0 || typeof document === "undefined") return;
  visibilityBound = false;
  document.removeEventListener("visibilitychange", handleVisibilityChange);
}

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = Math.max(1, intervalMs);
    const subscriber: Subscriber = (value) => setNow(value);
    let bucket = buckets.get(interval);
    if (!bucket) {
      bucket = { intervalMs: interval, subscribers: new Set(), timer: null };
      buckets.set(interval, bucket);
    }
    bucket.subscribers.add(subscriber);
    bindVisibility();
    schedule(bucket);

    return () => {
      const current = buckets.get(interval);
      if (!current) return;
      current.subscribers.delete(subscriber);
      if (current.subscribers.size === 0) {
        pauseBucket(current);
        buckets.delete(interval);
      }
      unbindVisibility();
    };
  }, [intervalMs]);

  return now;
}
