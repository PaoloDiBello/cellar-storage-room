/**
 * Copy text with the Clipboard API where it is available, then with the
 * selection-based command that still works in Chrome over `file://`. The return
 * value says whether the browser accepted the copy, so the panel can report a
 * blocked clipboard instead of pretending the link was copied.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* Permission denied or an insecure context: try the older path. */
  }
  return copyWithSelection(text);
}

function copyWithSelection(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.setAttribute('aria-hidden', 'true');
  area.style.position = 'fixed';
  area.style.top = '0';
  area.style.left = '0';
  area.style.opacity = '0';

  const active = document.activeElement;
  document.body.append(area);
  area.select();
  area.setSelectionRange(0, text.length);

  let copied: boolean;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    area.remove();
    if (active instanceof HTMLElement) active.focus({ preventScroll: true });
  }
  return copied;
}
