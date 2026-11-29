import { readCollection, updateCollection } from '../../scripts/store.js';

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

function createRemoveIcon() {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 18 18');
  icon.setAttribute('width', '16');
  icon.setAttribute('height', '16');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M3 5h12M7 5V3h4v2m3 0-.7 10H4.7L4 5m3 3v4m4-4v4');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.5');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  icon.append(path);

  return icon;
}

function createCartItem(item, index, changeQuantity, removeItem) {
  const row = createElement('li', 'cart-item');
  const media = createElement('div', 'cart-item-media');

  if (item.image) {
    const image = createElement('img', 'cart-item-image');
    image.src = item.image;
    image.alt = item.title || 'Product';
    media.append(image);
  }

  const details = createElement('div', 'cart-item-details');
  details.append(createElement('h2', 'cart-item-title', item.title || 'Product'));

  const attributes = [];
  if (item.size) attributes.push(`Size: ${item.size}`);
  if (item.color) attributes.push(`Color: ${item.color}`);
  if (attributes.length) {
    details.append(createElement('p', 'cart-item-attributes', attributes.join(' | ')));
  }

  const price = createElement('p', 'cart-item-price', inrFormatter.format(item.price));
  const quantity = createElement('div', 'cart-item-quantity');
  const decrease = createElement('button', 'cart-quantity-button', '−');
  decrease.type = 'button';
  decrease.disabled = item.quantity === 1;
  decrease.setAttribute('aria-label', `Decrease quantity of ${item.title || 'product'}`);
  decrease.addEventListener('click', () => changeQuantity(index, -1));

  const quantityValue = createElement('span', 'cart-quantity-value', String(item.quantity));
  quantityValue.setAttribute('aria-live', 'polite');

  const increase = createElement('button', 'cart-quantity-button', '+');
  increase.type = 'button';
  increase.setAttribute('aria-label', `Increase quantity of ${item.title || 'product'}`);
  increase.addEventListener('click', () => changeQuantity(index, 1));
  quantity.append(decrease, quantityValue, increase);

  const remove = createElement('button', 'cart-remove-button');
  remove.type = 'button';
  remove.setAttribute('aria-label', `Remove ${item.title || 'product'} from cart`);
  remove.append(createRemoveIcon());
  remove.addEventListener('click', () => removeItem(index));

  row.append(media, details, price, quantity, remove);
  return row;
}

function renderCartError(block) {
  block.replaceChildren(
    createElement('p', 'cart-error', 'Unable to update your cart. Please try again.'),
  );
}

function renderCart(block, cartItems) {
  const content = createElement('div', 'cart-content');
  const main = createElement('section', 'cart-main');
  const itemCount = cartItems.reduce((total, item) => total + item.quantity, 0);
  const title = createElement('h1', 'cart-title', `Your Cart (${itemCount})`);
  main.append(title);

  if (!cartItems.length) {
    main.append(createElement('p', 'cart-empty', 'Your cart is empty.'));
  } else {
    const itemList = createElement('ul', 'cart-items');
    const updateCart = (update) => {
      try {
        renderCart(block, updateCollection('cart', update));
      } catch (error) {
        console.error('Unable to update cart', error);
        renderCartError(block);
      }
    };

    cartItems.forEach((item, index) => {
      itemList.append(createCartItem(
        item,
        index,
        (itemIndex, difference) => {
          updateCart((items) => {
            if (!items[itemIndex]) throw new Error('Cart item no longer exists');
            if (items[itemIndex].quantity + difference < 1) return items;
            return items.map((cartItem, currentIndex) => (
              currentIndex === itemIndex
                ? { ...cartItem, quantity: cartItem.quantity + difference }
                : cartItem
            ));
          });
        },
        (itemIndex) => updateCart(
          (items) => items.filter((_, currentIndex) => currentIndex !== itemIndex),
        ),
      ));
    });
    main.append(itemList);
  }

  const subtotal = cartItems.reduce((total, item) => total + item.price * item.quantity, 0);
  const summary = createElement('aside', 'cart-summary');
  summary.append(createElement('h2', 'cart-summary-title', 'Order Summary'));

  const rows = createElement('div', 'cart-summary-rows');
  [
    ['Subtotal', inrFormatter.format(subtotal)],
    ['Shipping', 'Free'],
    ['Estimated Tax', inrFormatter.format(0)],
  ].forEach(([label, value]) => {
    const row = createElement('div', 'cart-summary-row');
    row.append(
      createElement('span', 'cart-summary-label', label),
      createElement('span', 'cart-summary-value', value),
    );
    rows.append(row);
  });

  const total = createElement('div', 'cart-summary-total');
  total.append(
    createElement('span', 'cart-total-label', 'Total'),
    createElement('strong', 'cart-total', inrFormatter.format(subtotal)),
  );
  const checkout = createElement('a', 'cart-checkout', 'Proceed to Checkout');
  checkout.href = '/pages/checkout';
  const arrow = createElement('span', 'cart-checkout-arrow', '→');
  arrow.setAttribute('aria-hidden', 'true');
  checkout.append(arrow);

  summary.append(rows, total, checkout);
  content.append(main, summary);
  block.replaceChildren(content);
}

export default function decorate(block) {
  try {
    renderCart(block, readCartItems());
  } catch (error) {
    console.error('Unable to load cart', error);
    block.replaceChildren(
      createElement('p', 'cart-error', 'Unable to load your cart. Please try again.'),
    );
  }
}
