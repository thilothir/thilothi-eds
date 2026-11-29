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

function readWishlistItems() {
  const wishlistItems = readCollection('wishlist');
  if (!Array.isArray(wishlistItems)) {
    throw new Error('Wishlist data must be an array');
  }

  wishlistItems.forEach((item) => {
    if (!item || typeof item !== 'object' || item.productId === undefined) {
      throw new Error('Wishlist contains an invalid item');
    }
  });

  return wishlistItems;
}

function formatPrice(value) {
  if (value === null || value === undefined || value === '') return 'Price unavailable';
  const amount = typeof value === 'number'
    ? value
    : Number(String(value).replace(/[^\d.-]/g, ''));

  return Number.isFinite(amount) ? inrFormatter.format(amount) : 'Price unavailable';
}

function createWishlistItem(item, onRemove) {
  const row = createElement('li', 'wishlist-item');
  const link = createElement('a', 'wishlist-item-link');
  link.href = `/pages/product?id=${encodeURIComponent(item.productId)}`;

  if (item.image) {
    const image = createElement('img', 'wishlist-item-image');
    image.src = item.image;
    image.alt = item.title || '';
    link.append(image);
  }

  const details = createElement('div', 'wishlist-item-details');
  details.append(
    createElement('h2', 'wishlist-item-title', item.title || 'Product'),
    createElement('p', 'wishlist-item-price', formatPrice(item.price)),
  );
  link.append(details);

  const removeButton = createElement('button', 'wishlist-remove', 'Remove');
  removeButton.type = 'button';
  removeButton.setAttribute(
    'aria-label',
    `Remove ${item.title || 'product'} from wishlist`,
  );
  removeButton.addEventListener('click', onRemove);

  row.append(link, removeButton);
  return row;
}

export default function decorate(block) {
  try {
    const wishlistItems = readWishlistItems();
    const content = createElement('div', 'wishlist-content');
    content.append(createElement('h1', 'wishlist-title', 'My Wishlist'));

    if (!wishlistItems.length) {
      content.append(createElement('p', 'wishlist-empty', 'Your wishlist is empty.'));
      block.replaceChildren(content);
      return;
    }

    const list = createElement('ul', 'wishlist-items');
    wishlistItems.forEach((item) => {
      const removeItem = () => {
        try {
          updateCollection(
            'wishlist',
            (savedItems) => savedItems.filter(
              (savedItem) => String(savedItem.productId) !== String(item.productId),
            ),
          );
          decorate(block);
        } catch (error) {
          console.error('Unable to remove wishlist item', error);
          const message = createElement(
            'p',
            'wishlist-error',
            'Unable to update wishlist. Please try again.',
          );
          message.setAttribute('role', 'status');
          block.append(message);
        }
      };

      list.append(createWishlistItem(item, removeItem));
    });

    content.append(list);
    block.replaceChildren(content);
  } catch (error) {
    console.error('Unable to load wishlist', error);
    block.replaceChildren(
      createElement('p', 'wishlist-error', 'Unable to load your wishlist. Please try again.'),
    );
  }
}
