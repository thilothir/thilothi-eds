import {
  readCollection,
  readProfile,
  updateProfile,
} from '../../scripts/store.js';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatCurrency(value) {
  return Number.isFinite(value) ? inrFormatter.format(value) : 'Price unavailable';
}

function formatOrderDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function validateOrders(orders) {
  if (!Array.isArray(orders)) {
    throw new Error('Order history must be an array');
  }

  orders.forEach((order) => {
    if (
      !order
      || typeof order.orderId !== 'string'
      || !Array.isArray(order.items)
      || !order.items.every((item) => (
        item
        && Number.isFinite(item.price)
        && Number.isInteger(item.quantity)
        && item.quantity > 0
      ))
      || !Number.isFinite(order.total)
      || Number.isNaN(Date.parse(order.createdAt))
    ) {
      throw new Error('Order history contains an invalid order');
    }
  });

  return orders;
}

function getAddressState(profile) {
  return {
    line1: profile.address?.street || '',
    line2: [
      profile.address?.city,
      profile.address?.state,
      profile.address?.zip,
    ].filter(Boolean).join(', '),
  };
}

export default function decorate(block) {
  const config = {};

  // Helper to create elements cleanly without innerHTML
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  // Helper to build SVG icons via DOM APIs
  const createSvgIcon = (type) => {
    const svgNS = 'http://w3.org';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');

    const paths = {
      orders: [
        ['path', { d: 'M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z' }],
        ['line', {
          x1: '3', y1: '6', x2: '21', y2: '6',
        }],
        ['path', { d: 'M16 10a4 4 0 0 1-8 0' }],
      ],
      addresses: [
        ['rect', {
          x: '3', y: '5', width: '18', height: '14', rx: '2',
        }],
        ['polyline', { points: '3 7 12 13 21 7' }],
      ],
      wishlist: [
        ['path', { d: 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z' }],
      ],
      signout: [
        ['path', { d: 'M18.36 6.64a9 9 0 1 1-12.73 0' }],
        ['line', {
          x1: '12', y1: '2', x2: '12', y2: '12',
        }],
      ],
      pin: [
        ['path', { d: 'M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z' }],
        ['circle', { cx: '12', cy: '10', r: '3' }],
      ],
    };

    const key = Object.keys(paths).find((k) => type.toLowerCase().includes(k)) || 'orders';
    paths[key].forEach(([tagName, attrs]) => {
      const shape = document.createElementNS(svgNS, tagName);
      Object.entries(attrs).forEach(([attr, val]) => shape.setAttribute(attr, val));
      svg.append(shape);
    });

    return svg;
  };

  // 1. Parse authored DA table rows using querySelectorAll
  block.querySelectorAll(':scope > div').forEach((row) => {
    const cells = row.querySelectorAll(':scope > div');
    const key = cells[0]?.textContent.trim().toLowerCase();
    const valCell = cells[1];
    if (!key || !valCell) return;

    if (key !== 'user' && key !== 'avatar') config[key] = valCell.textContent.trim();
  });

  // 2. Dashboard State
  let savedOrders;
  let savedWishlist;
  let savedProfile;
  try {
    savedOrders = readCollection('orders');
    savedWishlist = readCollection('wishlist');
    savedProfile = readProfile();
    validateOrders(savedOrders);
    savedWishlist.forEach((item) => {
      if (!item || item.productId === undefined) {
        throw new Error('Wishlist contains an invalid item');
      }
    });
  } catch (error) {
    console.error('Unable to load account history', error);
    block.replaceChildren(el('p', 'account-data-error', 'Unable to load your account history.'));
    return;
  }

  const orders = savedOrders.sort(
    (first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt),
  );
  const state = {
    orders,
    profile: savedProfile,
    address: getAddressState(savedProfile),
    wishlist: savedWishlist,
  };

  // 3. Build Main Grid & Left Sidebar
  const grid = el('div', 'account-grid');
  const sidebar = el('aside', 'account-sidebar');
  const profileCard = el('div', 'account-profile');
  const avatarSlot = el('div', 'account-avatar');
  const avatarInitial = el('span', 'avatar-fallback');
  const accountName = el('h2', 'account-name');
  const accountEmail = el('p', 'account-email');
  const accountPhone = el('p', 'account-phone');
  const renderProfile = () => {
    const userName = state.profile.name || '';
    avatarInitial.textContent = userName.trim().charAt(0).toUpperCase() || '?';
    accountName.textContent = userName || 'Account';
    accountEmail.textContent = state.profile.email || '';
    accountEmail.hidden = !state.profile.email;
    accountPhone.textContent = state.profile.phone || '';
    accountPhone.hidden = !state.profile.phone;
  };
  avatarSlot.append(avatarInitial);
  profileCard.append(avatarSlot, accountName, accountEmail, accountPhone);
  renderProfile();

  const nav = el('nav', 'account-nav');
  nav.setAttribute('aria-label', 'Account navigation');

  const navItems = (config.nav || 'My Orders, Addresses, Wishlist, Sign Out')
    .split(',')
    .map((s) => s.trim());

  navItems.forEach((label, idx) => {
    const btn = el('button', `account-nav-btn${idx === 0 ? ' active' : ''}`);
    btn.type = 'button';
    btn.dataset.tab = label.toLowerCase();

    const iconWrap = el('span', 'nav-icon');
    iconWrap.append(createSvgIcon(label));

    btn.append(iconWrap, el('span', '', label));
    nav.append(btn);
  });

  sidebar.append(profileCard, nav);

  // 4. Build Right Content Panels
  const content = el('div', 'account-content');

  // Panel A: Recent Orders
  const ordersCard = el('section', 'account-card');
  ordersCard.dataset.panel = 'my orders';

  const ordersHeader = el('div', 'card-header');
  const viewAllLink = el('a', 'card-action', 'View All →');
  viewAllLink.href = 'pages/account/orders';
  ordersHeader.append(el('h3', '', 'Recent Orders'), viewAllLink);

  const orderList = el('div', 'order-list');
  const orderDialog = el('dialog', 'order-detail-dialog');
  orderDialog.setAttribute('aria-labelledby', 'order-detail-title');
  orderDialog.addEventListener('click', (event) => {
    if (event.target === orderDialog) orderDialog.close();
  });

  const showOrderDetails = (order) => {
    const details = el('div', 'order-detail-content');
    const heading = el('h2', 'order-detail-title', `Order ${order.orderId}`);
    heading.id = 'order-detail-title';
    const closeButton = el('button', 'order-detail-close', 'Close');
    closeButton.type = 'button';
    closeButton.addEventListener('click', () => orderDialog.close());

    const orderInfo = el('p', 'order-detail-info');
    orderInfo.textContent = `${formatOrderDate(order.createdAt)} · ${order.status}`;
    const items = el('ul', 'order-detail-items');
    order.items.forEach((item) => {
      const itemRow = el('li', 'order-detail-item');
      itemRow.append(
        el('span', '', `${item.title || 'Product'} × ${item.quantity}`),
        el('strong', '', formatCurrency(item.price * item.quantity)),
      );
      items.append(itemRow);
    });

    details.append(heading, orderInfo, items);
    if (order.shippingAddress) {
      const shipping = el('div', 'order-detail-shipping');
      shipping.append(
        el('h3', '', 'Shipping Address'),
        el('p', '', [
          order.shippingAddress.address,
          order.shippingAddress.city,
          order.shippingAddress.state,
          order.shippingAddress.zip,
        ].filter(Boolean).join(', ')),
      );
      details.append(shipping);
    }

    const total = el('div', 'order-detail-total');
    total.append(
      el('span', '', 'Total'),
      el('strong', '', formatCurrency(order.total)),
    );
    details.append(total, closeButton);
    orderDialog.replaceChildren(details);
    orderDialog.showModal();
  };

  const renderOrders = () => {
    orderList.replaceChildren();
    if (!state.orders.length) {
      orderList.append(el('p', 'order-empty-state', 'No recent orders yet.'));
      return;
    }

    state.orders.slice(0, 3).forEach((order) => {
      const row = el('div', 'order-row');
      const firstProduct = order.items[0];
      const img = el('img', 'order-thumb');
      img.src = firstProduct?.image || '/icons/cart-icon.png';
      img.alt = firstProduct?.title || order.orderId;
      img.loading = 'lazy';

      const meta = el('div', 'order-meta');
      meta.append(
        el('strong', '', order.orderId),
        el('span', '', formatOrderDate(order.createdAt)),
      );

      const status = order.status || 'Processing';
      const statusClass = status.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const badge = el('span', `status-badge status-${statusClass}`, status);
      const viewButton = el('button', 'order-link', 'View Order →');
      viewButton.type = 'button';
      viewButton.addEventListener('click', () => showOrderDetails(order));

      row.append(img, meta, el('div', 'order-price', formatCurrency(order.total)), badge, viewButton);
      orderList.append(row);
    });
  };
  renderOrders();

  ordersCard.append(ordersHeader, orderList);

  // Panel B: Saved Address
  const addressCard = el('section', 'account-card');
  addressCard.dataset.panel = 'addresses';

  const addressHeader = el('div', 'card-header');
  addressHeader.append(el('h3', '', 'Saved Address'));

  const addressBox = el('div', 'address-box');
  addressCard.append(addressHeader, addressBox);

  // Panel C: Wishlist
  const wishlistCard = el('section', 'account-card');
  wishlistCard.dataset.panel = 'wishlist';
  wishlistCard.style.display = 'none';

  const wishHeader = el('div', 'card-header');
  wishHeader.append(el('h3', '', 'Saved Wishlist'));

  const wishList = el('div', 'order-list');
  if (!state.wishlist.length) {
    wishList.append(el('p', 'wishlist-empty-state', 'Your wishlist is empty.'));
  }
  state.wishlist.forEach((item) => {
    const row = el('div', 'order-row');

    const img = el('img', 'order-thumb');
    img.src = item.image || '/icons/wishlist-icon.png';
    img.alt = item.title;
    img.loading = 'lazy';

    const meta = el('div', 'order-meta');
    meta.append(el('strong', '', item.title), el('span', '', 'In Stock'));

    const link = el('a', 'order-link', 'View Item →');
    link.href = `/pages/product?id=${encodeURIComponent(item.productId)}`;

    row.append(img, meta, el('div', 'order-price', formatCurrency(item.price)), link);
    wishList.append(row);
  });

  wishlistCard.append(wishHeader, wishList);

  content.append(ordersCard, addressCard, wishlistCard);
  grid.append(sidebar, content);
  block.replaceChildren(grid, orderDialog);

  const refreshOrders = () => {
    if (!block.isConnected) return;

    try {
      state.orders = validateOrders(readCollection('orders')).sort(
        (first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt),
      );
      renderOrders();
    } catch (error) {
      console.error('Unable to refresh account orders', error);
      orderList.replaceChildren(
        el('p', 'account-data-error', 'Unable to load your order history.'),
      );
    }
  };

  // 5. Render & Inline-Edit Address via querySelector
  const renderAddress = (isEditing = false) => {
    const box = block.querySelector('.address-box');
    box.replaceChildren();

    if (isEditing) {
      const form = el('form', 'address-edit-form');
      const input1 = el('input');
      input1.type = 'text';
      input1.name = 'line1';
      input1.value = state.address.line1;
      input1.required = true;

      const input2 = el('input');
      input2.type = 'text';
      input2.name = 'line2';
      input2.value = state.address.line2;
      input2.required = true;

      const actions = el('div', 'form-actions');
      const saveBtn = el('button', 'save-btn', 'Save');
      saveBtn.type = 'submit';

      const cancelBtn = el('button', 'cancel-btn', 'Cancel');
      cancelBtn.type = 'button';

      actions.append(saveBtn, cancelBtn);
      form.append(input1, input2, actions);

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const line1 = form.querySelector('input[name="line1"]').value.trim();
        const line2 = form.querySelector('input[name="line2"]').value.trim();
        const [city = '', addressState = '', zip = ''] = line2
          .split(',')
          .map((part) => part.trim());

        try {
          state.profile = updateProfile({
            address: {
              street: line1,
              city,
              state: addressState,
              zip,
            },
          });
          state.address = getAddressState(state.profile);
          renderAddress(false);
        } catch (error) {
          console.error('Unable to save account address', error);
          let errorMessage = form.querySelector('.account-data-error');
          if (!errorMessage) {
            errorMessage = el('p', 'account-data-error', 'Unable to save your address.');
            form.append(errorMessage);
          }
        }
      });

      cancelBtn.addEventListener('click', () => renderAddress(false));
      box.append(form);
    } else {
      const row = el('div', 'address-row');
      const pinWrap = el('span', 'pin-icon');
      pinWrap.append(createSvgIcon('pin'));

      const textWrap = el('div', 'address-text');
      if (state.address.line1 || state.address.line2) {
        if (state.address.line1) textWrap.append(el('div', '', state.address.line1));
        if (state.address.line2) textWrap.append(el('div', '', state.address.line2));
      } else {
        textWrap.append(el('div', '', 'No saved address.'));
      }

      const editBtn = el('button', 'edit-btn', 'Edit');
      editBtn.type = 'button';
      editBtn.addEventListener('click', () => renderAddress(true));

      row.append(pinWrap, textWrap, editBtn);
      box.append(row);
    }
  };

  renderAddress(false);

  const refreshProfile = () => {
    if (!block.isConnected) return;

    try {
      const nextProfile = readProfile();
      const profileChanged = JSON.stringify(nextProfile) !== JSON.stringify(state.profile);
      const addressChanged = JSON.stringify(nextProfile.address || {})
        !== JSON.stringify(state.profile.address || {});
      state.profile = nextProfile;
      if (profileChanged) renderProfile();
      if (addressChanged) {
        state.address = getAddressState(nextProfile);
        renderAddress(false);
      }
    } catch (error) {
      console.error('Unable to refresh account profile', error);
      state.profile = {};
      state.address = { line1: '', line2: '' };
      renderProfile();
      block.querySelector('.address-box').replaceChildren(
        el('p', 'account-data-error', 'Unable to load saved profile details.'),
      );
    }
  };
  const refreshAccount = () => {
    refreshOrders();
    refreshProfile();
  };
  window.addEventListener('thilothi-store-updated', refreshAccount);
  window.addEventListener('storage', refreshAccount);
  window.addEventListener('focus', refreshAccount);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshAccount();
  });

  // 6. Attach Sidebar Tab Events via querySelectorAll
  block.querySelectorAll('.account-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const { tab } = btn.dataset;
      if (tab === 'sign out') {
        window.location.href = '/login';
        return;
      }

      block.querySelectorAll('.account-nav-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      block.querySelectorAll('.account-card').forEach((panel) => {
        if (tab === 'my orders') {
          panel.style.display = panel.dataset.panel === 'wishlist' ? 'none' : '';
        } else {
          panel.style.display = panel.dataset.panel === tab ? '' : 'none';
        }
      });
    });
  });
}
