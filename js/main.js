/* Netlify Identity sends people back to the site root with a token in the URL
   (#access_token=…, #invite_token=…, #recovery_token=… or #confirmation_token=…)
   after they log in or accept an invite. The CMS lives at /admin/, so pass the
   token on there instead of leaving them on the public page. */
if (/^#(access|invite|recovery|confirmation|email_change)_token=/.test(window.location.hash) && !window.location.pathname.startsWith('/admin')) {
  window.location.replace('/admin/' + window.location.hash);
}

/* ============================================================
   Shared interactivity: mobile menu, "Get Involved" modal, and
   the onboarding form. Runs on every page after content loads.
   ============================================================ */

function initMobileMenu() {
  const btn = document.getElementById('mobile-menu-btn');
  const menu = document.getElementById('mobile-menu');
  if (!btn || !menu) return;
  btn.addEventListener('click', () => {
    const isOpen = menu.classList.toggle('open');
    btn.innerHTML = isOpen ? ICONS.close(24) : ICONS.menu(24);
  });
  menu.querySelectorAll('a, button').forEach(el => el.addEventListener('click', () => {
    menu.classList.remove('open');
    btn.innerHTML = ICONS.menu(24);
  }));
}

const MODAL_TITLES = {
  'Join Community': 'SIGN UP NOW!',
  'Become a Mentor': 'Become a Mentor Program Candidate',
  'Volunteer': 'Sign Up to Volunteer',
  'Partner': 'Initiate Institutional Partnership'
};
const MODAL_SUBMIT_LABELS = {
  'Join Community': 'SIGN UP NOW!',
  'Become a Mentor': 'Submit Mentor Application',
  'Volunteer': 'Submit Volunteer Application',
  'Partner': 'Submit Partnership Form'
};

// Maps each category to its own registered Netlify form name, so
// submissions land in separate buckets/notifications per category
// instead of all sharing one "involved-form" entry.
const ACTION_TO_FORM_NAME = {
  'Join Community': 'join-community',
  'Become a Mentor': 'become-a-mentor',
  'Volunteer': 'volunteer',
  'Partner': 'partner-with-us'
};

// Reverse lookup so a URL like /#become-a-mentor knows which modal to open.
// Same slugs used for the URL hash and the Netlify form name.
const HASH_TO_ACTION = Object.fromEntries(
  Object.entries(ACTION_TO_FORM_NAME).map(([action, slug]) => [slug, action])
);

function openInvolvedModal(action, updateHash = true) {
  const overlay = document.getElementById('modal-overlay');
  const titleEl = document.getElementById('modal-title');
  const submitBtn = document.getElementById('modal-submit-label');
  const form = document.getElementById('involved-form');
  if (!overlay) return;

  titleEl.textContent = MODAL_TITLES[action] || action;
  submitBtn.textContent = MODAL_SUBMIT_LABELS[action] || 'Submit';
  form.dataset.action = action;
  form.reset();
  form.querySelector('[name="action"]').value = action;
  form.querySelector('[name="form-name"]').value = ACTION_TO_FORM_NAME[action] || 'involved-form';
  form.classList.remove('hidden');
  document.getElementById('form-success').classList.add('hidden');
  document.querySelectorAll('#involved-form .field-error').forEach(e => e.textContent = '');

  overlay.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  setTimeout(() => { const f = overlay.querySelector('button, input'); if (f) f.focus(); }, 0);

  // Give each category a shareable URL, e.g. yoursite.com/#become-a-mentor.
  // pushState (not a plain hash assignment) so the browser back button
  // closes the modal instead of just changing the URL underneath it.
  const slug = ACTION_TO_FORM_NAME[action];
  if (updateHash && slug && window.location.hash.slice(1) !== slug) {
    history.pushState({ modal: slug }, '', '#' + slug);
  }
}

function closeInvolvedModal(updateHash = true) {
  const overlay = document.getElementById('modal-overlay');
  if (!overlay) return;
  overlay.classList.add('hidden');
  document.body.style.overflow = 'unset';

  if (updateHash && window.location.hash) {
    history.pushState('', document.title, window.location.pathname + window.location.search);
  }
}

function initModal() {
  const overlay = document.getElementById('modal-overlay');
  if (!overlay) return;

  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeInvolvedModal(); });
  document.getElementById('modal-close-btn').addEventListener('click', closeInvolvedModal);
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeInvolvedModal(); });

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-open-modal]');
    if (trigger) openInvolvedModal(trigger.dataset.openModal);
  });

  // Deep link support: /#join-community, /#become-a-mentor, /#volunteer,
  // /#partner-with-us each open the matching form directly.
  window.addEventListener('popstate', () => {
    const action = HASH_TO_ACTION[window.location.hash.slice(1)];
    if (action) openInvolvedModal(action, false);
    else closeInvolvedModal(false);
  });

  const initialAction = HASH_TO_ACTION[window.location.hash.slice(1)];
  if (initialAction) openInvolvedModal(initialAction, false);

  const form = document.getElementById('involved-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const required = { firstName: 'First name is required', lastName: 'Last name is required', email: 'Email is required', city: 'City is required', interest: 'This section is required' };
    let hasError = false;
    Object.entries(required).forEach(([field, msg]) => {
      const errorEl = form.querySelector(`.field-error[data-for="${field}"]`);
      if (!data[field] || !data[field].trim()) {
        errorEl.textContent = msg;
        hasError = true;
      } else if (field === 'email' && !/\S+@\S+\.\S+/.test(data.email)) {
        errorEl.textContent = 'Invalid email address';
        hasError = true;
      } else {
        errorEl.textContent = '';
      }
    });
    if (hasError) return;

    // Submit to Netlify Forms (the form has data-netlify="true" + a
    // matching hidden form-name field, so Netlify captures this even
    // though we've intercepted the native submit for validation).
    fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: encodeFormData(data)
    })
      .catch(() => { /* network hiccup — still show success so the visitor isn't blocked */ })
      .finally(() => {
        form.classList.add('hidden');
        document.getElementById('form-success').classList.remove('hidden');
      });
  });
}

function encodeFormData(data) {
  return Object.keys(data)
    .map(key => encodeURIComponent(key) + '=' + encodeURIComponent(data[key]))
    .join('&');
}

function initFadeIn() {
  const els = document.querySelectorAll('[data-animate]');
  if (!('IntersectionObserver' in window) || els.length === 0) {
    els.forEach(el => el.classList.add('is-visible'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); io.unobserve(entry.target); } });
  }, { threshold: 0.1 });
  els.forEach(el => io.observe(el));
}

// Fades/rises #page-content in once its innerHTML has actually been
// set by a render*() function, then brings the header/footer in a
// beat later — so the hero is always the first thing on screen,
// never the nav bar sitting there alone while the hero is still
// loading. Double rAF makes sure the browser paints the opacity:0
// starting state first, otherwise the transition can get skipped.
function revealPageContent(opts) {
  const main = document.getElementById('page-content');
  if (!main) return;
  // { instant: true } skips the fade/rise so the page is simply there.
  if (opts && opts.instant) main.style.transition = 'none';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    main.classList.add('is-loaded');
    setTimeout(revealChrome, 180);
  }));
}

function revealChrome() {
  const header = document.querySelector('body > header');
  const footer = document.querySelector('body > footer');
  if (header) header.classList.add('is-loaded');
  if (footer) footer.classList.add('is-loaded');
}

// Safety net: if a content fetch ever stalls or fails, don't leave the
// visitor staring at a blank page — force everything visible after 3s.
setTimeout(() => {
  const main = document.getElementById('page-content');
  if (main && !main.classList.contains('is-loaded')) main.classList.add('is-loaded');
  revealChrome();
}, 3000);

// Subtle scroll-linked parallax for elements marked [data-parallax-layer].
// Two flavors:
//  - framed layers (inside a .parallax-frame, e.g. the hero photo) move
//    relative to their frame, which has buffer room baked into its CSS
//    so translating never exposes an edge.
//  - unframed layers (e.g. the hero poster image, sitting directly on
//    the white page background) move relative to themselves — fine
//    since there's no crop to protect.
// Each layer can tune its own feel via data-parallax-speed / -max, so
// multiple hero visuals can move at slightly different rates and read
// as genuine scroll depth rather than one image nudging on its own.
function initParallax() {
  const layers = document.querySelectorAll('[data-parallax-layer]');
  if (!layers.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const DEFAULT_SPEED = 0.12;
  const DEFAULT_MAX = 22; // px

  let ticking = false;
  function update() {
    const viewportCenter = window.innerHeight / 2;
    layers.forEach(layer => {
      const frame = layer.closest('.parallax-frame');
      const ref = frame || layer;
      const speed = parseFloat(layer.dataset.parallaxSpeed) || DEFAULT_SPEED;
      const maxOffset = parseFloat(layer.dataset.parallaxMax) || DEFAULT_MAX;
      const rect = ref.getBoundingClientRect();
      const refCenter = rect.top + rect.height / 2;
      let offset = (viewportCenter - refCenter) * speed;
      offset = Math.max(-maxOffset, Math.min(maxOffset, offset));
      layer.style.transform = `translateY(${offset.toFixed(1)}px)`;
    });
    ticking = false;
  }
  function onScrollOrResize() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }

  window.addEventListener('scroll', onScrollOrResize, { passive: true });
  window.addEventListener('resize', onScrollOrResize);
  update();
}

function initStaticIcons() {
  const menuBtn = document.getElementById('mobile-menu-btn');
  if (menuBtn) menuBtn.innerHTML = ICONS.menu(24);
  const closeBtn = document.getElementById('modal-close-btn');
  if (closeBtn) closeBtn.innerHTML = ICONS.close(20);
  const successCheck = document.getElementById('success-check');
  if (successCheck) successCheck.innerHTML = ICONS.check(32);
  document.querySelectorAll('[data-icon]').forEach(el => {
    if (ICONS[el.dataset.icon]) el.innerHTML = ICONS[el.dataset.icon](Number(el.dataset.iconSize) || 16);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initStaticIcons();
  initMobileMenu();
  initModal();
});
