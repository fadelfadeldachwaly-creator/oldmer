'use strict';
/* ---------- modal manager ---------- */
let modalState = null;
function openModal(node, { label, cls = '', onKey, onClose } = {}) {
  closeModal();
  const prev = document.activeElement;
  const close = h('button', { class: 'mclose', type: 'button', 'aria-label': 'Close', onclick: () => closeModal() }, icon('x'));
  const box = h('div', { class: 'modal-box' }, close, node);
  const root = h('div', { class: 'modal ' + cls, role: 'dialog', 'aria-modal': 'true', 'aria-label': label || 'Dialog' }, box);
  root.addEventListener('mousedown', e => { if (e.target === root) closeModal(); });
  const keyh = e => {
    if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
    if (onKey && onKey(e)) return;
    if (e.key === 'Tab') {
      const f = $$('button:not([disabled]),a[href],[tabindex="0"]', root).filter(x => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };
  document.addEventListener('keydown', keyh);
  $('#modalRoot').append(root);
  document.body.style.overflow = 'hidden';
  close.focus({ preventScroll: true });
  modalState = { root, keyh, prev, onClose };
}
function closeModal() {
  if (!modalState) return;
  const { root, keyh, prev, onClose } = modalState;
  modalState = null;
  document.removeEventListener('keydown', keyh);
  root.remove();
  document.body.style.overflow = '';
  if (onClose) onClose();
  if (prev && prev.focus) prev.focus({ preventScroll: true });
}
