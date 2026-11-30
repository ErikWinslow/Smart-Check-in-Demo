/* Adds entrance animations when the app swaps pages or modal content. */
(() => {
  const app = document.getElementById('app');
  const modal = document.getElementById('modal');
  if (!app || !('MutationObserver' in window)) return;

  const motionSelector = [
    '.page-heading', '.stats-grid > *', '.quick-grid > *', '.session-grid > *',
    '.two-col > *', '.three-col > *', '.section-head', '.section > .card',
    '.content > .card', '.content > .grid > *', '.student-hero', '.student-card',
    '.student-stats > *', '.student-list-item', '.table-wrap', '.qr-top',
    '.qr-center > *', '.qr-bottom > *', '.qr-display-note', '.flow-box', '.modal'
  ].join(',');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function animateNewContent(root) {
    if (reducedMotion.matches || !root) return;

    const elements = [];
    if (root.nodeType === Node.ELEMENT_NODE && (root.matches(motionSelector) || root.matches('tbody tr'))) elements.push(root);
    if (typeof root.querySelectorAll === 'function') {
      elements.push(...root.querySelectorAll(motionSelector));
      elements.push(...root.querySelectorAll('tbody tr'));
    }

    [...new Set(elements)].filter((element) => !element.dataset.motionReady).forEach((element, index) => {
      element.dataset.motionReady = 'true';
      if (element.matches('tbody tr')) element.dataset.motionRow = 'true';
      element.style.setProperty('--motion-delay', `${Math.min(index * 48, 384)}ms`);
      element.classList.add('motion-in');
      element.addEventListener('animationend', (event) => {
        if (event.target !== element) return;
        element.classList.remove('motion-in');
        element.style.removeProperty('--motion-delay');
      }, { once: true });
    });
  }

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) animateNewContent(node);
      }
    }
  });

  observer.observe(app, { childList: true, subtree: true });
  if (modal) observer.observe(modal, { childList: true, subtree: true });
})();
