// Pointer capture keeps a drag going when the finger leaves the element.
// Some pointers can't be captured (already lifted, or synthetic): carry on without it.
export function capture(el, e) {
  try { el.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
}
