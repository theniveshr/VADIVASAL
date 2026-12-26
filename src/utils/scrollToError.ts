/**
 * Smoothly scrolls an element (error banner or invalid input) into view below sticky headers
 * and optionally focuses the input so users immediately see what needs attention.
 */
export function scrollToElement(el: HTMLElement | null | undefined, focus = true): boolean {
  if (!el || typeof window === 'undefined') return false;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (focus) {
    const focusTarget =
      el instanceof HTMLInputElement ||
      el instanceof HTMLSelectElement ||
      el instanceof HTMLTextAreaElement
        ? el
        : el.querySelector<HTMLElement>('input, select, textarea, button');
    if (focusTarget && typeof focusTarget.focus === 'function') {
      try {
        focusTarget.focus({ preventScroll: true });
      } catch {
        focusTarget.focus();
      }
    }
  }
  return true;
}

export function scrollToFieldById(id: string, focus = true): boolean {
  if (typeof document === 'undefined') return false;
  return scrollToElement(document.getElementById(id), focus);
}

/**
 * Finds the first visible invalid input or error alert inside `container` (or document)
 * and scrolls smoothly to it.
 */
export function scrollToFirstError(container?: ParentNode | null): boolean {
  if (typeof document === 'undefined') return false;
  const root = container || document;
  const selectors = [
    '[data-error-field="true"]',
    '[aria-invalid="true"]',
    'input:invalid',
    'select:invalid',
    'textarea:invalid',
    '[data-error-alert="true"]',
    '.text-red-700',
    '.text-red-800',
  ];
  for (const sel of selectors) {
    const el = root.querySelector<HTMLElement>(sel);
    if (el && el.offsetParent !== null) {
      return scrollToElement(el, true);
    }
  }
  return false;
}
