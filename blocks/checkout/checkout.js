import {
  readCollection, readProfile, updateStore, validateProfile,
} from '../../scripts/store.js';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function readCartItems() {
  const cartItems = readCollection('cart');
  if (!Array.isArray(cartItems)) {
    throw new Error('Cart data must be an array');
  }

  cartItems.forEach((item) => {
    if (
      !item
      || typeof item !== 'object'
      || !Number.isFinite(item.price)
      || !Number.isInteger(item.quantity)
      || item.quantity < 1
    ) {
      throw new Error('Cart contains an invalid item');
    }
  });

  return cartItems;
}

function createStep(number, label, active = false) {
  const step = createElement('li', `checkout-step${active ? ' active' : ''}`);
  const marker = createElement('span', 'checkout-step-marker', String(number));
  marker.setAttribute('aria-hidden', 'true');
  const text = createElement('span', 'checkout-step-label', label);
  step.append(marker, text);
  if (active) step.setAttribute('aria-current', 'step');
  return step;
}

function createLockIcon() {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 20 20');
  icon.setAttribute('width', '18');
  icon.setAttribute('height', '18');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M6 8V5a4 4 0 0 1 8 0v3m-9 0h10v9H5V8zm5 4v2');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.8');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  icon.append(path);

  return icon;
}

function createProduct(item) {
  const product = createElement('li', 'checkout-product');
  if (item.image) {
    const image = createElement('img', 'checkout-product-image');
    image.src = item.image;
    image.alt = item.title || 'Product';
    product.append(image);
  } else {
    product.append(createElement('div', 'checkout-product-image-placeholder'));
  }

  const details = createElement('div', 'checkout-product-details');
  details.append(
    createElement('h3', 'checkout-product-title', item.title || 'Product'),
    createElement('p', 'checkout-product-price', inrFormatter.format(item.price * item.quantity)),
  );
  product.append(details);
  return product;
}

function createSuccessIcon() {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 32 32');
  icon.setAttribute('width', '32');
  icon.setAttribute('height', '32');
  icon.setAttribute('aria-hidden', 'true');

  const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circle.setAttribute('cx', '16');
  circle.setAttribute('cy', '16');
  circle.setAttribute('r', '14');
  circle.setAttribute('fill', 'none');
  circle.setAttribute('stroke', 'currentColor');
  circle.setAttribute('stroke-width', '2');

  const check = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  check.setAttribute('d', 'm9 16 5 5 9-10');
  check.setAttribute('fill', 'none');
  check.setAttribute('stroke', 'currentColor');
  check.setAttribute('stroke-width', '2');
  check.setAttribute('stroke-linecap', 'round');
  check.setAttribute('stroke-linejoin', 'round');
  icon.append(circle, check);

  return icon;
}

function createConfirmationDialog() {
  const dialog = createElement('dialog', 'checkout-confirmation');
  dialog.setAttribute('aria-labelledby', 'checkout-confirmation-title');
  dialog.setAttribute('aria-describedby', 'checkout-confirmation-message');

  const content = createElement('div', 'checkout-confirmation-content');
  const spinner = createElement('span', 'checkout-spinner');
  spinner.setAttribute('role', 'status');
  spinner.setAttribute('aria-label', 'Loading');

  const successIcon = createElement('span', 'checkout-success-icon');
  successIcon.append(createSuccessIcon());
  successIcon.hidden = true;

  const title = createElement('h2', 'checkout-confirmation-title', 'Payment successful!');
  title.id = 'checkout-confirmation-title';
  const message = createElement(
    'p',
    'checkout-confirmation-message',
    'Payment confirmed. Preparing your order...',
  );
  message.id = 'checkout-confirmation-message';
  message.setAttribute('aria-live', 'polite');

  const continueShopping = createElement('a', 'checkout-confirmation-action', 'Continue Shopping');
  continueShopping.href = '/';
  continueShopping.hidden = true;

  const close = createElement('button', 'checkout-confirmation-close', 'Close');
  close.type = 'button';
  close.hidden = true;
  close.addEventListener('click', () => dialog.close());

  content.append(spinner, successIcon, title, message, continueShopping, close);
  dialog.append(content);

  return {
    dialog,
    spinner,
    successIcon,
    title,
    message,
    continueShopping,
    close,
  };
}

function createShippingForm(profile) {
  const section = createElement('section', 'checkout-shipping');
  section.append(createElement('h1', 'checkout-section-title', 'Shipping Information'));

  const form = createElement('form', 'checkout-form');
  const fields = [
    {
      label: 'Full Name',
      name: 'name',
      type: 'text',
      autocomplete: 'name',
      value: profile.name || '',
    },
    {
      label: 'Email Address',
      name: 'email',
      type: 'email',
      autocomplete: 'email',
      value: profile.email || '',
    },
    {
      label: 'Phone Number',
      name: 'phone',
      type: 'tel',
      autocomplete: 'tel',
      value: profile.phone || '',
    },
    {
      label: 'Address',
      name: 'address',
      type: 'text',
      autocomplete: 'street-address',
      value: profile.address?.street || '',
    },
  ];

  fields.forEach(({
    label, name, type, autocomplete, value,
  }) => {
    const field = createElement('div', `checkout-field checkout-field-${name}`);
    const inputId = `checkout-${name}`;
    const labelElement = createElement('label', 'checkout-label', label);
    labelElement.htmlFor = inputId;
    labelElement.append(createElement('span', 'checkout-required', '*'));

    const input = createElement('input', 'checkout-input');
    input.id = inputId;
    input.name = name;
    input.type = type;
    input.autocomplete = autocomplete;
    input.value = value;
    input.required = true;
    field.append(labelElement, input);
    form.append(field);
  });

  const locationFields = [
    {
      label: 'City',
      name: 'city',
      autocomplete: 'address-level2',
      value: profile.address?.city || '',
    },
    {
      label: 'State',
      name: 'state',
      autocomplete: 'address-level1',
      value: profile.address?.state || '',
    },
    {
      label: 'ZIP Code',
      name: 'zip',
      autocomplete: 'postal-code',
      value: profile.address?.zip || '',
    },
  ];
  const location = createElement('div', 'checkout-location-fields');
  locationFields.forEach(({
    label, name, autocomplete, value,
  }) => {
    const field = createElement('div', 'checkout-field');
    const inputId = `checkout-${name}`;
    const labelElement = createElement('label', 'checkout-label', label);
    labelElement.htmlFor = inputId;
    labelElement.append(createElement('span', 'checkout-required', '*'));

    const input = createElement('input', 'checkout-input');
    input.id = inputId;
    input.name = name;
    input.type = 'text';
    input.autocomplete = autocomplete;
    input.value = value;
    input.required = true;
    field.append(labelElement, input);
    location.append(field);
  });
  form.append(location);

  const saveAddressLabel = createElement('label', 'checkout-save-address');
  const saveAddress = createElement('input', 'checkout-save-address-input');
  saveAddress.type = 'checkbox';
  saveAddress.name = 'save-address';
  saveAddress.checked = Boolean(profile.address?.street);
  saveAddressLabel.append(
    saveAddress,
    createElement('span', '', 'Save this address for future orders'),
  );
  form.append(saveAddressLabel);

  const submit = createElement('button', 'checkout-continue', 'Continue to Payment');
  submit.type = 'submit';
  const arrow = createElement('span', 'checkout-continue-arrow', '→');
  arrow.setAttribute('aria-hidden', 'true');
  submit.append(arrow);
  form.append(submit);

  const confirmation = createConfirmationDialog();
  let orderStatus = 'idle';
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (orderStatus === 'processing' || orderStatus === 'placed') return;

    orderStatus = 'processing';
    submit.disabled = true;
    confirmation.spinner.hidden = false;
    confirmation.successIcon.hidden = true;
    confirmation.continueShopping.hidden = true;
    confirmation.close.hidden = true;
    confirmation.title.textContent = 'Payment successful!';
    confirmation.message.textContent = 'Payment confirmed. Preparing your order...';
    confirmation.dialog.showModal();
    window.setTimeout(() => {
      if (orderStatus !== 'processing') return;
      confirmation.title.textContent = 'Placing your order...';
      confirmation.message.textContent = 'Please wait while we finish placing your order.';
    }, 1000);

    window.setTimeout(() => {
      if (orderStatus !== 'processing') return;
      try {
        const formData = new FormData(form);
        const shippingAddress = Object.fromEntries(formData.entries());
        shippingAddress.saveAddress = saveAddress.checked;
        updateStore((collections) => {
          const cart = collections.find((collection) => collection.type === 'cart');
          const orders = collections.find((collection) => collection.type === 'orders');
          const profileCollection = collections.find((collection) => collection.type === 'profile');
          if (!cart || !orders || !profileCollection || !cart.items.length) {
            throw new Error('Cart is empty or order storage is unavailable');
          }
          if (profileCollection.items.length > 1) {
            throw new Error('Saved profile contains multiple users');
          }

          const savedProfile = profileCollection.items[0] || {};
          if (!savedProfile || typeof savedProfile !== 'object' || Array.isArray(savedProfile)) {
            throw new Error('Saved profile is invalid');
          }

          const items = cart.items.map((item) => ({ ...item }));
          const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
          profileCollection.items = [validateProfile({
            ...savedProfile,
            name: String(formData.get('name') || '').trim(),
            email: String(formData.get('email') || '').trim(),
            phone: String(formData.get('phone') || '').trim(),
            ...(saveAddress.checked
              ? {
                address: {
                  street: String(formData.get('address') || '').trim(),
                  city: String(formData.get('city') || '').trim(),
                  state: String(formData.get('state') || '').trim(),
                  zip: String(formData.get('zip') || '').trim(),
                },
              }
              : {}),
          })];
          orders.items.unshift({
            orderId: `#LUX${Date.now()}`,
            createdAt: new Date().toISOString(),
            status: 'Processing',
            items,
            shippingAddress,
            subtotal: total,
            total,
          });
          cart.items = [];
        });
        orderStatus = 'placed';
        confirmation.spinner.hidden = true;
        confirmation.successIcon.hidden = false;
        confirmation.title.textContent = 'Order placed!';
        confirmation.message.textContent = 'Your order has been placed successfully.';
        confirmation.continueShopping.hidden = false;
      } catch (error) {
        console.error('Unable to place order', error);
        orderStatus = 'failed';
        confirmation.spinner.hidden = true;
        confirmation.title.textContent = 'Unable to place your order';
        confirmation.message.textContent = 'Your order could not be saved. Please try again.';
        confirmation.close.hidden = false;
        submit.disabled = false;
      }
    }, 2200);
  });

  confirmation.dialog.addEventListener('cancel', (event) => {
    if (orderStatus === 'processing') event.preventDefault();
  });

  section.append(form, confirmation.dialog);
  return section;
}

function createOrderSummary(cartItems) {
  const summary = createElement('aside', 'checkout-summary');
  summary.append(createElement('h2', 'checkout-summary-title', 'Order Summary'));

  const products = createElement('ul', 'checkout-products');
  cartItems.forEach((item) => products.append(createProduct(item)));
  summary.append(products);

  const subtotal = cartItems.reduce((total, item) => total + item.price * item.quantity, 0);
  const rows = createElement('div', 'checkout-summary-rows');
  [
    ['Subtotal', inrFormatter.format(subtotal)],
    ['Shipping', 'Free'],
    ['Estimated Tax', inrFormatter.format(0)],
  ].forEach(([label, value]) => {
    const row = createElement('div', 'checkout-summary-row');
    row.append(
      createElement('span', 'checkout-summary-label', label),
      createElement('span', 'checkout-summary-value', value),
    );
    rows.append(row);
  });

  const total = createElement('div', 'checkout-summary-total');
  total.append(
    createElement('span', 'checkout-total-label', 'Total'),
    createElement('strong', 'checkout-total', inrFormatter.format(subtotal)),
  );

  const secure = createElement('div', 'checkout-secure');
  const lock = createElement('span', 'checkout-lock');
  lock.append(createLockIcon());
  const secureText = createElement('div', 'checkout-secure-text');
  secureText.append(
    createElement('strong', '', 'Secure Checkout'),
    createElement('span', '', 'Your information is safe with us.'),
  );
  secure.append(lock, secureText);

  summary.append(rows, total, secure);
  return summary;
}

export default function decorate(block) {
  try {
    const cartItems = readCartItems();
    if (!cartItems.length) {
      const empty = createElement('div', 'checkout-empty');
      empty.append(
        createElement('p', '', 'Your cart is empty.'),
      );
      const cartLink = createElement('a', 'checkout-empty-link', 'Return to Cart');
      cartLink.href = '/pages/cart';
      empty.append(cartLink);
      block.replaceChildren(empty);
      return;
    }

    const profile = readProfile();
    const content = createElement('div', 'checkout-content');
    const progress = createElement('ol', 'checkout-progress');
    progress.setAttribute('aria-label', 'Checkout progress');
    progress.append(
      createStep(1, 'Shipping', true),
      createStep(2, 'Payment'),
      createStep(3, 'Review'),
    );

    const layout = createElement('div', 'checkout-layout');
    layout.append(createShippingForm(profile), createOrderSummary(cartItems));
    content.append(progress, layout);
    block.replaceChildren(content);
  } catch (error) {
    console.error('Unable to load checkout', error);
    block.replaceChildren(
      createElement('p', 'checkout-error', 'Unable to load checkout. Please try again.'),
    );
  }
}
