import { readCollection, updateCollection } from './store.js';

function createElement(tag, className, text) {
  const el = document.createElement(tag);

  if (className) {
    el.className = className;
  }

  if (text) {
    el.textContent = text;
  }

  return el;
}

function createIcon(name) {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('width', '16');
  icon.setAttribute('height', '16');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  path.setAttribute(
    'd',
    name === 'cart'
      ? 'M3 4h2l2.2 10.1a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 1.9-1.4L22 8H6'
      : 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z',
  );
  icon.append(path);

  if (name === 'cart') {
    ['10', '18'].forEach((cx) => {
      const wheel = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'circle',
      );
      wheel.setAttribute('cx', cx);
      wheel.setAttribute('cy', '20');
      wheel.setAttribute('r', '1');
      wheel.setAttribute('fill', 'currentColor');
      icon.append(wheel);
    });
  }

  return icon;
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  currencyDisplay: 'symbol',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatPrice(value) {
  if (value === null || value === undefined || value === '') {
    return 'Price unavailable';
  }

  const amount = typeof value === 'number'
    ? value
    : Number(String(value || '').replace(/[^\d.-]/g, ''));

  if (!Number.isFinite(amount)) return 'Price unavailable';

  return inrFormatter.format(amount);
}

function getProductDetailValue(cell, key, pageUrl) {
  let value = cell.textContent.trim();
  if (key === 'image' || key === 'video') {
    const media = key === 'image'
      ? cell.querySelector('img')
      : cell.querySelector('video');
    value = media?.getAttribute('src')
      || media?.querySelector('source')?.getAttribute('src')
      || cell.querySelector('a')?.getAttribute('href')
      || value;
    if (value) value = new URL(value, pageUrl).href;
  }
  return value;
}

function getProductFromMarkup(markup, productPath, pageUrl) {
  const parsedPage = new DOMParser().parseFromString(markup, 'text/html');
  const productDetail = parsedPage.querySelector('.product-detail');
  if (!productDetail) return null;

  const product = { id: productPath };
  [...productDetail.children].forEach((row) => {
    const [labelCell, valueCell] = [...row.children];
    const key = labelCell?.textContent.trim().toLowerCase();
    if (!key || !valueCell) return;
    product[key] = getProductDetailValue(valueCell, key, pageUrl);
  });

  return product.title ? product : null;
}

function saveCartItem(cartItem) {
  updateCollection('cart', (cartItems) => {
    const existingItem = cartItems.find(
      (item) => item
        && String(item.productId) === cartItem.productId
        && item.size === cartItem.size,
    );

    if (!existingItem) return [...cartItems, cartItem];

    const savedQuantity = Number(existingItem.quantity);
    if (!Number.isInteger(savedQuantity) || savedQuantity < 1) {
      throw new Error('Cart item has an invalid quantity');
    }

    return cartItems.map((item) => (item === existingItem
      ? { ...item, quantity: savedQuantity + cartItem.quantity }
      : item));
  });
}

function getWishlistItems() {
  const wishlistItems = readCollection('wishlist');
  if (!Array.isArray(wishlistItems)) {
    throw new Error('Wishlist data must be an array');
  }

  return wishlistItems;
}

function updateWishlistItem(product, shouldSave) {
  const productId = String(product.ID ?? product.id);
  updateCollection('wishlist', (wishlistItems) => {
    const itemIndex = wishlistItems.findIndex(
      (item) => item && String(item.productId) === productId,
    );
    if (shouldSave && itemIndex === -1) {
      return [
        ...wishlistItems,
        {
          productId,
          title: product.Title || product.title || 'Product',
          image:
            product['Image URL']
            || product.thumbnail
            || product.image
            || product.images?.[0]
            || '',
          price: product.price ?? null,
        },
      ];
    }
    if (!shouldSave && itemIndex !== -1) {
      return wishlistItems.filter((_, index) => index !== itemIndex);
    }
    return wishlistItems;
  });
}

export default async function decorate(block) {
  try {
    const isProductDetailBlock = block.classList.contains('product-detail');
    let productPath;
    let product;

    if (isProductDetailBlock) {
      productPath = window.location.pathname;
      product = getProductFromMarkup(block.outerHTML, productPath, window.location.href);
      block.classList.add('product');
    } else {
      const params = new URLSearchParams(window.location.search);
      productPath = params.get('id');
      if (!productPath) {
        block.textContent = 'Product ID missing';
        return;
      }

      if (!productPath.startsWith('/') || productPath.startsWith('//')) {
        throw new Error('Product path must be a site-relative path');
      }

      const productPageUrl = new URL(productPath, window.location.origin);
      if (productPageUrl.origin !== window.location.origin) {
        throw new Error('Product path must be same-origin');
      }
      productPageUrl.pathname = `${productPageUrl.pathname.replace(/\/+$/, '')}.plain.html`;
      productPageUrl.search = '';
      productPageUrl.hash = '';

      const response = await fetch(productPageUrl);
      if (!response.ok) {
        throw new Error(`Unable to load product details (${response.status})`);
      }

      const markup = await response.text();
      product = getProductFromMarkup(markup, productPath, productPageUrl);
    }

    if (!product) {
      block.textContent = 'Product not found';
      return;
    }

    document.title = product.title;
    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription) {
      metaDescription.setAttribute('content', product.description || '');
    }

    const wrapper = createElement('div', 'pdp');

    const left = createElement('div', 'pdp-gallery');

    const mediaContainer = createElement('div', 'pdp-media-container');

    /* Image */
    const imageWrapper = createElement('div', 'pdp-image-wrapper');

    const image = document.createElement('img');
    image.src = product.image || '';
    image.alt = product.title || 'Product';

    imageWrapper.append(image);
    mediaContainer.append(imageWrapper);

    /* Video */
    const videoUrl = product.video || '';
    if (videoUrl) {
      const videoWrapper = createElement('div', 'pdp-video-wrapper');

      const video = document.createElement('video');
      video.src = videoUrl;
      video.autoplay = true;
      video.controls = true;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = 'auto';

      videoWrapper.append(video);
      mediaContainer.append(videoWrapper);
    }

    left.append(mediaContainer);

    const right = createElement('div', 'pdp-content');

    const category = createElement('div', 'pdp-category', product.category);

    const title = createElement('h1', 'pdp-title', product.title || 'Product');

    const rawRating = product.rating;
    const ratingValue = typeof rawRating === 'string' && !rawRating.trim()
      ? Number.NaN
      : Number(rawRating);
    let rating;
    if (Number.isFinite(ratingValue) && ratingValue >= 0 && ratingValue <= 5) {
      rating = createElement('div', 'pdp-rating');
      rating.setAttribute('role', 'img');
      rating.setAttribute(
        'aria-label',
        `Rated ${ratingValue.toFixed(1)} out of 5`,
      );
      const stars = createElement('span', 'pdp-rating-stars', '★★★★★');
      stars.style.setProperty('--rating-fill', `${ratingValue * 20}%`);
      stars.setAttribute('aria-hidden', 'true');
      const score = createElement(
        'span',
        'pdp-rating-score',
        `${ratingValue.toFixed(1)} / 5`,
      );
      rating.append(stars, score);
    }

    const price = createElement('div', 'pdp-price', formatPrice(product.price));

    const description = createElement(
      'p',
      'pdp-description',
      product.description,
    );

    const controls = createElement('div', 'pdp-controls');
    const sizeSection = createElement('div', 'pdp-option-row');
    const sizeLabel = createElement('span', 'pdp-size-label', 'Size');
    const sizeWrapper = createElement('div', 'pdp-sizes');

    const sizes = String(product.size || '')
      .split(/[,;/|]/)
      .map((size) => size.trim())
      .filter(Boolean);

    sizes.filter(Boolean).forEach((size) => {
      const button = createElement('button', 'size-btn', size);
      button.type = 'button';
      button.setAttribute('aria-pressed', 'false');

      button.addEventListener('click', () => {
        sizeWrapper.querySelectorAll('button').forEach((btn) => {
          btn.classList.remove('active');
          btn.setAttribute('aria-pressed', 'false');
        });

        button.classList.add('active');
        button.setAttribute('aria-pressed', 'true');
      });

      sizeWrapper.append(button);
    });

    sizeSection.append(sizeLabel, sizeWrapper);

    const quantitySection = createElement('div', 'pdp-option-row');
    const quantityLabel = createElement('span', 'pdp-size-label', 'Quantity');
    const quantityControl = createElement('div', 'pdp-quantity');
    const decreaseQuantity = createElement(
      'button',
      'pdp-quantity-button',
      '−',
    );
    const quantityValue = createElement('span', 'pdp-quantity-value', '1');
    const increaseQuantity = createElement(
      'button',
      'pdp-quantity-button',
      '+',
    );

    decreaseQuantity.type = 'button';
    increaseQuantity.type = 'button';
    decreaseQuantity.setAttribute('aria-label', 'Decrease quantity');
    increaseQuantity.setAttribute('aria-label', 'Increase quantity');
    quantityValue.setAttribute('aria-live', 'polite');

    const updateQuantity = (quantity) => {
      quantityValue.textContent = String(quantity);
      quantityControl.classList.toggle('has-selection', quantity !== 1);
    };

    decreaseQuantity.addEventListener('click', () => {
      updateQuantity(Math.max(1, Number(quantityValue.textContent) - 1));
    });
    increaseQuantity.addEventListener('click', () => {
      updateQuantity(Number(quantityValue.textContent) + 1);
    });

    quantityControl.append(decreaseQuantity, quantityValue, increaseQuantity);
    quantitySection.append(quantityLabel, quantityControl);
    controls.append(sizeSection, quantitySection);

    const actions = createElement('div', 'pdp-actions');
    const addToCart = createElement('button', 'add-cart-btn');
    addToCart.type = 'button';
    addToCart.append(
      createIcon('cart'),
      document.createTextNode('Add to Cart'),
    );

    const addToWishlist = createElement('button', 'add-wishlist-btn');
    addToWishlist.type = 'button';
    addToWishlist.setAttribute('aria-pressed', 'false');
    addToWishlist.append(
      createIcon('heart'),
      document.createTextNode('Add to Wishlist'),
    );
    const wishlistMessage = createElement('span', 'pdp-wishlist-message');
    wishlistMessage.setAttribute('aria-live', 'polite');

    try {
      const isWishlisted = getWishlistItems().some(
        (item) => item && String(item.productId) === String(product.id),
      );
      addToWishlist.setAttribute('aria-pressed', String(isWishlisted));
      addToWishlist.classList.toggle('active', isWishlisted);
    } catch (error) {
      console.error('Unable to load wishlist state', error);
      wishlistMessage.textContent = 'Unable to load wishlist.';
    }

    addToWishlist.addEventListener('click', () => {
      const isActive = addToWishlist.getAttribute('aria-pressed') !== 'true';
      try {
        updateWishlistItem(product, isActive);
        addToWishlist.setAttribute('aria-pressed', String(isActive));
        addToWishlist.classList.toggle('active', isActive);
        wishlistMessage.textContent = '';

        if (isActive) {
          addToWishlist.querySelector('.pdp-wishlist-heart')?.remove();
          const floatingHeart = createElement(
            'span',
            'pdp-wishlist-heart',
            '♥',
          );
          floatingHeart.setAttribute('aria-hidden', 'true');
          floatingHeart.addEventListener(
            'animationend',
            () => floatingHeart.remove(),
            { once: true },
          );
          addToWishlist.append(floatingHeart);
        }
      } catch (error) {
        console.error('Unable to update wishlist', error);
        wishlistMessage.textContent = 'Unable to update wishlist. Please try again.';
      }
    });

    const cartDialog = createElement('dialog', 'pdp-cart-dialog');
    cartDialog.setAttribute('aria-labelledby', 'pdp-cart-dialog-title');
    cartDialog.setAttribute('aria-describedby', 'pdp-cart-dialog-item');

    const dialogTitle = createElement(
      'h2',
      'pdp-cart-dialog-title',
      'Added to cart!',
    );
    dialogTitle.id = 'pdp-cart-dialog-title';
    const dialogItem = createElement(
      'p',
      'pdp-cart-dialog-item',
      product.Title || product.title || 'Product',
    );
    dialogItem.id = 'pdp-cart-dialog-item';
    const dialogQuantity = createElement('p', 'pdp-cart-dialog-quantity');
    const dialogClose = createElement(
      'button',
      'pdp-cart-dialog-close',
      'Continue shopping',
    );
    dialogClose.type = 'button';
    dialogClose.autofocus = true;
    dialogClose.addEventListener('click', () => window.history.back());

    const dialogCheckout = createElement(
      'button',
      'pdp-cart-dialog-checkout',
      'Checkout',
    );
    dialogCheckout.type = 'button';
    dialogCheckout.hidden = true;
    dialogCheckout.addEventListener('click', () => {
      window.location.href = '/pages/checkout';
    });

    const dialogActions = createElement('div', 'pdp-cart-dialog-actions');
    dialogActions.append(dialogCheckout, dialogClose);
    cartDialog.append(dialogTitle, dialogItem, dialogQuantity, dialogActions);
    cartDialog.addEventListener('click', (event) => {
      if (event.target === cartDialog) cartDialog.close();
    });
    addToCart.addEventListener('click', () => {
      const selectedSize = sizeWrapper.querySelector('.size-btn.active')?.textContent || '';
      if (sizeWrapper.children.length && !selectedSize) {
        dialogTitle.textContent = 'Select a size';
        dialogItem.textContent = 'Choose a size before adding this item to your cart.';
        dialogQuantity.textContent = '';
        dialogCheckout.hidden = true;
        if (!cartDialog.open) cartDialog.showModal();
        return;
      }

      const itemPrice = typeof product.price === 'number'
        ? product.price
        : Number(String(product.price || '').replace(/[^\d.-]/g, ''));

      try {
        if (!Number.isFinite(itemPrice)) {
          throw new Error('Product price is unavailable');
        }

        const quantity = Number(quantityValue.textContent);
        saveCartItem({
          productId: String(product.id),
          title: product.Title || product.title || 'Product',
          image: product.image || '',
          price: itemPrice,
          size: selectedSize,
          quantity,
        });
        dialogTitle.textContent = 'Added to cart!';
        dialogItem.textContent = product.Title || product.title || 'Product';
        dialogQuantity.textContent = `Size: ${selectedSize || 'One size'} · Quantity: ${quantity}`;
        dialogCheckout.hidden = false;
      } catch (error) {
        console.error('Unable to save product to cart', error);
        dialogTitle.textContent = 'Unable to add to cart';
        dialogItem.textContent = 'Your item could not be saved. Please try again.';
        dialogQuantity.textContent = '';
        dialogCheckout.hidden = true;
      }

      if (!cartDialog.open) cartDialog.showModal();
    });

    actions.append(addToCart, addToWishlist, wishlistMessage);

    right.append(category, title);
    if (rating) right.append(rating);
    right.append(price, description, controls, actions);

    wrapper.append(left, right);

    block.replaceChildren(wrapper, cartDialog);
  } catch (error) {
    console.error(error);
    block.textContent = 'Unable to load product details';
  }
}
