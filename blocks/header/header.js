import { getMetadata } from '../../scripts/aem.js';
import { readCollection, STORAGE_KEY } from '../../scripts/store.js';
import { loadFragment } from '../fragment/fragment.js';

// media query match that indicates mobile/tablet width
const isDesktop = window.matchMedia('(min-width: 900px)');
const authoredIconAssets = {
  'cart-icon': '/icons/cart-icon.png',
  'profile-icon': '/icons/profile-icon.webp',
  'search-icon': '/icons/search-icon.webp',
};

function getAnnouncementMessages(block) {
  const rows = [...block.children];
  const messages = rows.flatMap((row) => {
    const columns = [...row.children];
    if (columns.length > 1) return columns.map((column) => column.textContent.trim());

    const nestedColumns = columns[0] ? [...columns[0].children] : [];
    if (nestedColumns.length > 1) {
      return nestedColumns.map((column) => column.textContent.trim());
    }

    return [row.textContent.trim()];
  }).filter(Boolean);

  if (messages.length) return messages;
  const { textContent } = block;
  const text = textContent.trim();
  return text ? [text] : [];
}

function createAnnouncementBar(source) {
  const messages = getAnnouncementMessages(source);
  if (!messages.length) return null;
  const [firstMessage] = messages;

  const promoBar = document.createElement('div');
  promoBar.className = 'header-promo-bar';
  const promoMessage = document.createElement('span');
  promoMessage.className = 'header-promo-message';
  promoMessage.textContent = firstMessage;
  promoBar.append(promoMessage);

  if (messages.length < 2) return promoBar;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let messageIndex = 0;
  let rotationTimer;
  let transitionTimer;
  const stopRotation = () => {
    window.clearInterval(rotationTimer);
    rotationTimer = undefined;
    window.clearTimeout(transitionTimer);
    transitionTimer = undefined;
    promoMessage.classList.remove('is-changing');
  };
  const startRotation = () => {
    if (reducedMotion.matches || document.hidden || rotationTimer) return;

    rotationTimer = window.setInterval(() => {
      promoMessage.classList.add('is-changing');
      transitionTimer = window.setTimeout(() => {
        messageIndex = (messageIndex + 1) % messages.length;
        promoMessage.textContent = messages[messageIndex];
        promoMessage.classList.remove('is-changing');
        transitionTimer = undefined;
      }, 250);
    }, 4000);
  };

  promoBar.addEventListener('pointerenter', stopRotation);
  promoBar.addEventListener('pointerleave', startRotation);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopRotation();
    else startRotation();
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) stopRotation();
    else startRotation();
  });
  startRotation();

  return promoBar;
}

function updateCartCount(cartLink, cartCount) {
  const cartItems = readCollection('cart');
  if (!Array.isArray(cartItems)) {
    throw new Error('Cart data must be an array');
  }

  const count = cartItems.reduce((total, item) => {
    if (!item || !Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new Error('Cart contains an invalid item');
    }
    return total + item.quantity;
  }, 0);

  cartCount.textContent = String(count);
  cartCount.setAttribute('aria-label', `${count} ${count === 1 ? 'item' : 'items'}`);
  cartCount.hidden = count === 0;
  const label = count === 0
    ? 'Cart'
    : `Cart, ${count} ${count === 1 ? 'item' : 'items'}`;
  cartLink.setAttribute('aria-label', label);
}

function getAuthoredNavIcon(navTools, iconType) {
  const iconLabels = {
    cart: ['cart', 'bag'],
    profile: ['profile', 'account', 'user'],
    search: ['search', 'magnifying'],
  };
  const labels = iconLabels[iconType];
  if (!labels) return '';

  const image = [...navTools.querySelectorAll('img')].find((candidate) => {
    const link = candidate.closest('a');
    const descriptor = [
      candidate.alt,
      candidate.title,
      candidate.className,
      candidate.id,
      candidate.dataset.icon,
      candidate.dataset.iconName,
      candidate.getAttribute('src'),
      link?.title,
      link?.className,
      link?.getAttribute('href'),
    ].filter(Boolean).join(' ').toLowerCase();
    return labels.some((label) => descriptor.includes(label));
  });
  const asset = image
    && Object.prototype.hasOwnProperty.call(authoredIconAssets, image.dataset.iconName)
    && authoredIconAssets[image.dataset.iconName];
  if (asset) return asset;
  return image?.currentSrc || image?.src || '';
}

/**
 * Closes the open nav dropdown (desktop) or the nav menu (mobile) on Escape
 * @param {KeyboardEvent} e keydown event
 */
function closeOnEscape(e) {
  if (e.code === 'Escape') {
    const nav = document.getElementById('nav');
    if (!nav) return;
    const navSections = nav.querySelector('.nav-sections');
    if (!navSections) return;
    const navSectionExpanded = navSections.querySelector('[aria-expanded="true"]');
    if (!isDesktop.matches && nav.getAttribute('aria-expanded') === 'true') {
      // eslint-disable-next-line no-use-before-define
      toggleMenu(nav, navSections, false);
      nav.querySelector('.nav-hamburger button').focus();
    } else if (navSectionExpanded && isDesktop.matches) {
      // eslint-disable-next-line no-use-before-define
      toggleAllNavSections(navSections);
      navSectionExpanded.focus();
    }
  }
}

/**
 * Closes the open nav dropdown (desktop) or the nav menu (mobile) when focus leaves the nav
 * @param {FocusEvent} e focusout event
 */
function closeOnFocusLost(e) {
  const nav = e.currentTarget;
  if (nav.contains(e.relatedTarget)) return;
  const navSections = nav.querySelector('.nav-sections');
  if (!navSections) return;
  const navSectionExpanded = navSections.querySelector('[aria-expanded="true"]');
  if (navSectionExpanded && isDesktop.matches) {
    // eslint-disable-next-line no-use-before-define
    toggleAllNavSections(navSections);
  } else if (!isDesktop.matches && nav.getAttribute('aria-expanded') === 'true') {
    // eslint-disable-next-line no-use-before-define
    toggleMenu(nav, navSections, false);
  }
}

/**
 * Toggles all nav sections
 * @param {Element} sections The container element
 * @param {boolean} expanded Whether the element should be expanded or collapsed
 */
function toggleAllNavSections(sections, expanded = false) {
  if (!sections) return;
  sections.querySelectorAll('.nav-drop > button').forEach((button) => {
    button.setAttribute('aria-expanded', String(expanded));
  });
}

/**
 * Toggles the entire nav
 * @param {Element} nav The container element
 * @param {Element} navSections The nav sections within the container element
 * @param {?boolean} forceExpanded Optional target state for the menu
 */
function toggleMenu(nav, navSections, forceExpanded = null) {
  const expanded = forceExpanded === null
    ? nav.getAttribute('aria-expanded') !== 'true'
    : forceExpanded;
  const button = nav.querySelector('.nav-hamburger button');
  document.body.style.overflowY = expanded && !isDesktop.matches ? 'hidden' : '';
  if (isDesktop.matches) nav.removeAttribute('aria-expanded');
  else nav.setAttribute('aria-expanded', String(expanded));
  if (button) {
    button.setAttribute('aria-expanded', String(expanded && !isDesktop.matches));
    button.setAttribute('aria-label', expanded && !isDesktop.matches ? 'Close navigation' : 'Open navigation');
  }
  toggleAllNavSections(navSections);
}

/**
 * loads and decorates the header, mainly the nav
 * @param {Element} block The header block element
 */
export default async function decorate(block) {
  // load nav as fragment
  const navMeta = getMetadata('nav');
  const navPath = navMeta ? new URL(navMeta, window.location).pathname : '/nav';
  const fragment = await loadFragment(navPath);
  if (!fragment) return;

  const announcementBlock = fragment.querySelector(
    '.announcement-bar, [data-block-name="announcement-bar"]',
  );
  const promoBar = announcementBlock ? createAnnouncementBar(announcementBlock) : null;
  const announcementSection = announcementBlock?.closest('.announcement-bar-container');
  if (announcementSection?.parentElement === fragment) announcementSection.remove();
  else announcementBlock?.remove();

  // decorate nav DOM
  block.textContent = '';
  const nav = document.createElement('nav');
  nav.id = 'nav';
  while (fragment.firstElementChild) nav.append(fragment.firstElementChild);

  const classes = ['brand', 'sections', 'tools'];
  classes.forEach((c, i) => {
    const section = nav.children[i];
    if (section) section.classList.add(`nav-${c}`);
  });

  const navBrand = nav.querySelector('.nav-brand');
  const brandLink = navBrand && navBrand.querySelector('.button');
  if (brandLink) {
    brandLink.className = '';
    const buttonContainer = brandLink.closest('.button-container');
    if (buttonContainer) buttonContainer.className = '';
  }

  const navSections = nav.querySelector('.nav-sections');
  if (navSections) {
    navSections.querySelectorAll(':scope .default-content-wrapper > ul > li').forEach((navSection) => {
      const subList = navSection.querySelector(':scope > ul');
      if (!subList) return;
      navSection.classList.add('nav-drop');
      // wrap the dropdown label in a button so it is announced as expandable
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-expanded', false);
      [...navSection.childNodes].forEach((node) => {
        if (node !== subList) button.append(node);
      });
      navSection.prepend(button);
      button.addEventListener('click', () => {
        const expanded = button.getAttribute('aria-expanded') === 'true';
        toggleAllNavSections(navSections);
        button.setAttribute('aria-expanded', String(!expanded));
      });
    });
  }

  // hamburger for mobile
  const hamburger = document.createElement('div');
  hamburger.classList.add('nav-hamburger');
  hamburger.innerHTML = `<button type="button" aria-controls="nav" aria-label="Open navigation">
      <span class="nav-hamburger-icon"></span>
    </button>`;
  nav.prepend(hamburger);
  const hamburgerButton = hamburger.querySelector('button');
  hamburgerButton.setAttribute('aria-expanded', 'false');
  hamburgerButton.addEventListener('click', () => toggleMenu(nav, navSections));
  window.addEventListener('keydown', closeOnEscape);
  nav.addEventListener('focusout', closeOnFocusLost);
  // prevent mobile nav behavior on window resize
  toggleMenu(nav, navSections, false);
  isDesktop.addEventListener('change', () => toggleMenu(nav, navSections, false));

  let navTools = nav.querySelector('.nav-tools');
  if (!navTools) {
    navTools = document.createElement('div');
    navTools.classList.add('nav-tools');
    nav.append(navTools);
  }
  const navToolsContent = navTools.querySelector('.default-content-wrapper') || navTools;

  /* ======================================
   LUXORA HEADER ICONS
====================================== */

  const navIcons = document.createElement('div');
  navIcons.classList.add('nav-icons');

  const searchForm = document.createElement('form');
  searchForm.classList.add('nav-search');
  searchForm.setAttribute('role', 'search');
  searchForm.method = 'get';
  searchForm.action = '/pages/category';

  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.name = 'q';
  searchInput.value = new URLSearchParams(window.location.search).get('q')?.trim() || '';
  searchInput.placeholder = 'Search for products';
  searchInput.setAttribute('aria-label', 'Search products');

  const searchButton = document.createElement('button');
  searchButton.type = 'submit';
  searchButton.setAttribute('aria-label', 'Search');

  const searchImg = document.createElement('img');
  searchImg.src = getAuthoredNavIcon(navToolsContent, 'search') || '/icons/search-icon.webp';
  searchImg.alt = '';
  searchButton.append(searchImg);
  searchForm.append(searchInput, searchButton);
  navSections.after(searchForm);

  /* Profile */

  const profileLink = document.createElement('a');
  profileLink.href = '/pages/account';
  profileLink.classList.add('nav-icon', 'profile-icon');
  profileLink.setAttribute('aria-label', 'Profile');

  const profileImg = document.createElement('img');
  profileImg.src = getAuthoredNavIcon(navToolsContent, 'profile') || '/icons/profile-icon.webp';
  profileImg.alt = '';

  profileLink.append(profileImg);

  /* Cart */

  const cartLink = document.createElement('a');
  cartLink.href = '/pages/cart';
  cartLink.classList.add('nav-icon', 'cart-icon');
  cartLink.setAttribute('aria-label', 'Cart');

  const cartImg = document.createElement('img');
  cartImg.src = getAuthoredNavIcon(navToolsContent, 'cart') || '/icons/cart-icon.png';
  cartImg.alt = '';

  const cartCount = document.createElement('span');
  cartCount.classList.add('cart-count');
  cartCount.hidden = true;
  cartCount.setAttribute('aria-live', 'polite');

  cartLink.append(cartImg, cartCount);
  const refreshCartCount = () => {
    try {
      updateCartCount(cartLink, cartCount);
    } catch (error) {
      console.error('Unable to update cart count', error);
    }
  };
  refreshCartCount();
  window.addEventListener('thilothi-store-updated', refreshCartCount);
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY || event.key === null) refreshCartCount();
  });

  /* Append Icons */

  navIcons.append(
    profileLink,
    cartLink,
  );

  navToolsContent.replaceChildren(navIcons);

  const navWrapper = document.createElement('div');
  navWrapper.className = 'nav-wrapper';
  navWrapper.append(nav);

  if (promoBar) block.replaceChildren(promoBar, navWrapper);
  else block.replaceChildren(navWrapper);
}
