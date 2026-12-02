import type { KeyboardEvent } from "react";

const TEXT_INPUT_TYPES = new Set([
  "text",
  "email",
  "password",
  "tel",
  "search",
  "url",
]);

function isNavigableField(element: EventTarget | null): element is HTMLInputElement | HTMLTextAreaElement {
  if (element instanceof HTMLTextAreaElement) {
    return !element.disabled && !element.readOnly && element.tabIndex >= 0;
  }
  if (!(element instanceof HTMLInputElement)) return false;
  return (
    !element.disabled &&
    !element.readOnly &&
    element.tabIndex >= 0 &&
    TEXT_INPUT_TYPES.has(element.type)
  );
}

function getNavigableFields(root: HTMLElement) {
  return Array.from(
    root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea"),
  ).filter(isNavigableField);
}

function moveFocus(
  root: HTMLElement,
  current: HTMLInputElement | HTMLTextAreaElement,
  offset: -1 | 1,
) {
  const fields = getNavigableFields(root);
  const index = fields.indexOf(current);
  if (index < 0) return false;
  const next = fields[index + offset];
  if (!next) return false;
  next.focus();
  return true;
}

function moveCaret(
  target: HTMLInputElement | HTMLTextAreaElement,
  edge: "start" | "end",
) {
  const offset = edge === "start" ? 0 : target.value.length;
  try {
    target.setSelectionRange(offset, offset);
  } catch {
    return;
  }
  target.scrollLeft = edge === "start" ? 0 : target.scrollWidth;
}

export function handleFormFieldNavigation(event: KeyboardEvent<HTMLFormElement>) {
  if (
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  ) {
    return;
  }

  const target = event.target;
  if (!isNavigableField(target)) return;

  if (event.key === "PageUp" || event.key === "PageDown") {
    event.preventDefault();
    moveCaret(target, event.key === "PageDown" ? "start" : "end");
    return;
  }

  const start = target.selectionStart;
  const end = target.selectionEnd;
  if (start === null || end === null || start !== end) return;

  if (event.key === "Home" && start === 0) {
    if (moveFocus(event.currentTarget, target, -1)) {
      event.preventDefault();
    }
    return;
  }

  if (event.key === "End" && start === target.value.length) {
    if (moveFocus(event.currentTarget, target, 1)) {
      event.preventDefault();
    }
    return;
  }

  if (event.key === "ArrowLeft" && start === 0) {
    if (moveFocus(event.currentTarget, target, -1)) {
      event.preventDefault();
    }
    return;
  }

  if (event.key === "ArrowRight" && start === target.value.length) {
    if (moveFocus(event.currentTarget, target, 1)) {
      event.preventDefault();
    }
  }
}
