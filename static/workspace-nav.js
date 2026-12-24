/* The app recreates #nav's children whenever the active route or account changes. */
(() => {
  'use strict';
  const root = document.getElementById('nav');
  const icons = {
    'go:home': 'House', 'go:tasks': 'ClipboardList', 'go:errors': 'BookMarked',
    'go:lesson': 'Presentation', 'go:bank': 'LibraryBig', 'go:ai': 'Sparkles'
  };
  const icon = name => {
    const svg = lucide.createElement(lucide[name]);
    svg.classList.add('lucide');
    svg.setAttribute('aria-hidden', 'true');
    return svg;
  };
  const mobile = matchMedia('(max-width: 740px)');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'workspace-toggle';
  toggle.setAttribute('aria-controls', 'workspace-links');
  toggle.setAttribute('aria-label', '工作区导航');
  toggle.append(icon('Menu'), icon('X'));
  const opened = () => toggle.getAttribute('aria-expanded') === 'true';
  const close = () => toggle.setAttribute('aria-expanded', 'false');
  toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', String(!opened())));
  mobile.addEventListener('change', close);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && opened()) {
      close();
      toggle.focus();
    }
  });
  function dismiss(event) {
    if (opened() && !event.target.closest('#workspace-links, .workspace-toggle')) close();
  }
  document.addEventListener('pointerdown', dismiss);
  document.addEventListener('focusin', dismiss);
  function mount() {
    const links = root.querySelector('nav');
    if (!links || links.previousElementSibling === toggle) return;
    close();
    links.id = 'workspace-links';
    links.setAttribute('aria-label', '工作区');
    for (const button of links.querySelectorAll('button')) {
      const name = icons[button.dataset.do];
      if (name && !button.querySelector('svg, i')) button.prepend(icon(name));
      if (button.classList.contains('active')) button.setAttribute('aria-current', 'page');
    }
    const user = root.querySelector('.user');
    if (user) user.setAttribute('aria-label', '账户信息，' + user.textContent);
    links.before(toggle);
  }
  new MutationObserver(mount).observe(root, {childList: true});
  mount();
})();
