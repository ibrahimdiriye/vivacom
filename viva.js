const menu = document.querySelector('.menu-trigger');
const nav = document.querySelector('.top-nav');
if (menu && nav) {
  document.documentElement.classList.add('js-menu');
  const compact = matchMedia('(max-width: 820px)');
  const setMenu = open => {
    nav.inert = compact.matches && !open;
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    nav.classList.toggle('open', open);
  };
  setMenu(false);
  compact.addEventListener('change', () => setMenu(false));
  menu.addEventListener('click', () => {
    nav.classList.add('menu-used');
    const open = menu.getAttribute('aria-expanded') === 'false';
    setMenu(open);
    if (open) nav.querySelector('a').focus();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
  });
}
const marquee = document.querySelector('.marquee');
if (marquee) {
  const duplicate = marquee.firstElementChild.cloneNode(true);
  duplicate.setAttribute('aria-hidden','true');
  marquee.append(duplicate);
  marquee.classList.add('rolling');
  const pause = document.querySelector('.marquee-toggle');
  pause.hidden = false;
  pause.addEventListener('click', () => {
    const paused = marquee.classList.toggle('paused');
    pause.setAttribute('aria-pressed',String(paused));
  });
}
document.querySelectorAll('.orders-ui').forEach(board => {
  const payment = board.querySelector('.pay-trigger');
  const card = payment.closest('.order-card');
  const badge = card.querySelector('.order-state');
  const count = board.querySelector('[data-open-count]');
  payment.hidden = false;
  payment.addEventListener('click', () => {
    const paid = card.toggleAttribute('data-paid');
    badge.textContent = paid ? 'Paid' : 'Open';
    count.textContent = paid ? '2 open · 1 paid' : '3 open';
    payment.textContent = paid ? 'Reopen order' : 'Mark as paid';
  });
});
