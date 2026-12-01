import { readCollection, updateCollection } from '../../scripts/store.js';

const BATCH_SIZE = 8;
const SWATCH_COLORS = {
  black: '#292521',
  blue: '#315b88',
  brown: '#795548',
  gold: '#c4a46b',
  green: '#718b68',
  grey: '#99958f',
  gray: '#99958f',
  multicolor: 'conic-gradient(#d2463a, #e1bd54, #6e9a6d, #4f74a2, #d2463a)',
  pink: '#d88f9f',
  red: '#b94742',
  silver: '#c6c6c6',
  white: '#f5f1e9',
};

function createButton(label, className) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = label;
  return button;
}

function getProductImage(product) {
  return (
    product.image
    || product.thumbnail
    || ''
  );
}

function formatPrice(value) {
  if (value === null || value === undefined || value === '') return '';

  const amount = typeof value === 'number'
    ? value
    : Number(String(value).replace(/[^\d.-]/g, ''));

  return Number.isFinite(amount)
    ? `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
    : '';
}

function getPriceAmount(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;

  const amount = typeof value === 'number'
    ? value
    : Number(String(value).replace(/[^\d.-]/g, ''));

  return Number.isFinite(amount) ? amount : null;
}

function getProductId(product) {
  const productId = product.id ?? product.ID ?? product.productId ?? product.path;
  return productId === undefined || productId === null ? '' : String(productId);
}

function getProductColors(product) {
  const value = product.colors || product.colours || product.color || product.colour;
  const values = Array.isArray(value) ? value : String(value || '').split(/[,;/|]/);

  return values
    .map((color) => (
      color && typeof color === 'object'
        ? { name: color.name || color.value || color.color || '', value: color.hex || color.color || color.value || '' }
        : { name: String(color).trim(), value: String(color).trim() }
    ))
    .filter((color) => color.name);
}

function getSwatchColor(color) {
  const normalizedColor = color.value.trim().toLowerCase();
  if (normalizedColor.startsWith('#')) return normalizedColor;
  return SWATCH_COLORS[normalizedColor] || SWATCH_COLORS[color.name.toLowerCase()] || '#b9aaa0';
}

function createProductIcon(name) {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('width', '24');
  icon.setAttribute('height', '24');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.6');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  path.setAttribute(
    'd',
    name === 'cart'
      ? 'M2.5 3.5h2.3l2.4 11a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 1.9-1.5L22 7H6'
      : 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z',
  );
  icon.append(path);

  if (name === 'cart') {
    ['10', '18'].forEach((cx) => {
      const wheel = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      wheel.setAttribute('cx', cx);
      wheel.setAttribute('cy', '20');
      wheel.setAttribute('r', '1');
      wheel.setAttribute('fill', 'currentColor');
      icon.append(wheel);
    });
  }

  return icon;
}

function addProductToCart(product, selectedColor) {
  const productId = getProductId(product);
  const price = product.price === null || product.price === undefined || product.price === ''
    ? null
    : getPriceAmount(product.price);
  if (!productId || price === null) {
    throw new Error('Product ID or price is unavailable');
  }

  const cartItem = {
    productId,
    title: product.title || product.name || product.productName || 'Product',
    image: getProductImage(product),
    price,
    quantity: 1,
  };
  if (selectedColor) cartItem.color = selectedColor;

  updateCollection('cart', (cartItems) => {
    const existingItem = cartItems.find((item) => (
      item
      && String(item.productId) === productId
      && !item.size
      && (item.color || '') === selectedColor
    ));

    if (!existingItem) return [...cartItems, cartItem];
    if (!Number.isInteger(existingItem.quantity) || existingItem.quantity < 1) {
      throw new Error('Cart item has an invalid quantity');
    }

    return cartItems.map((item) => (
      item === existingItem
        ? { ...item, quantity: item.quantity + 1 }
        : item
    ));
  });
}

function updateProductWishlist(product, shouldSave) {
  const productId = getProductId(product);
  if (!productId) throw new Error('Product ID is unavailable');

  updateCollection('wishlist', (items) => {
    const exists = items.some((item) => item && String(item.productId) === productId);
    if (shouldSave && !exists) {
      return [...items, {
        productId,
        title: product.title || product.name || product.productName || 'Product',
        image: getProductImage(product),
        price: getPriceAmount(product.price),
      }];
    }
    if (!shouldSave && exists) {
      return items.filter((item) => !item || String(item.productId) !== productId);
    }
    return items;
  });
}

function readWishlistIds() {
  const items = readCollection('wishlist');
  if (!Array.isArray(items)) throw new Error('Wishlist data must be an array');
  return new Set(items
    .filter((item) => item && item.productId !== undefined)
    .map((item) => String(item.productId)));
}

function getProducts(json) {
  let products = [];

  if (Array.isArray(json.data)) {
    products = json.data;
  } else if (Array.isArray(json)) {
    products = json;
  }

  return products
    .filter((product) => product && typeof product === 'object')
    .map((product, index) => ({
      id: product.id || product.productId || product.path || String(index + 1),
      path: product.path || '',
      title: product.title || '',
      description: product.description || '',
      image: product.image || '',
      category: product.category || '',
      price: product.price || '',
      rating: product.rating || '',
      availability: product.availability || '',
      size: product.size || '',
      colors: product.colors || '',
      ...product,
    }))
    .filter((product) => (
      typeof product.path === 'string'
      && product.path.startsWith('/')
      && !product.path.startsWith('//')
      && getPriceAmount(product.price) !== null
    ));
}

function normalizeFilterValue(value) {
  const normalizedValue = String(value)
    .trim()
    .toLowerCase()
    .replace(/\s*\(\d+\)\s*$/, '');
  if (normalizedValue === 'extra small') return 'xs';
  if (normalizedValue === 'small') return 's';
  if (normalizedValue === 'medium') return 'm';
  if (normalizedValue === 'large') return 'l';
  if (normalizedValue === 'extra large') return 'xl';
  if (normalizedValue === 'free size') return 'one size';
  if (normalizedValue.startsWith('us ')) return normalizedValue.slice(3);

  const categoryAliases = {
    jewellry: 'jewellery',
    jewelry: 'jewellery',
    jewlery: 'jewellery',
    jwelery: 'jewellery',
    jwellery: 'jewellery',
  };

  if (categoryAliases[normalizedValue]) return categoryAliases[normalizedValue];
  return normalizedValue;
}

function normalizeFilterKey(value) {
  const key = value.toLowerCase().replace(/[\s_-]+/g, '');
  if (key === 'category' || key === 'categories') return 'category';
  if (key === 'size' || key === 'sizes') return 'size';
  if (['color', 'colors', 'colour', 'colours'].includes(key)) return 'color';
  if (key === 'price' || key === 'pricerange') return 'price';
  return key;
}

function getCategoryFromUrl(pathname, search) {
  const categories = new Set(['women', 'men', 'accessories', 'jewellery']);
  const searchParams = new URLSearchParams(search);
  const categoryParam = [...searchParams.entries()]
    .find(([key]) => normalizeFilterKey(key) === 'category')?.[1];
  const pathCategories = pathname
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });
  const candidates = [
    ...(categoryParam ? categoryParam.split(',') : []),
    ...pathCategories,
  ];

  return candidates
    .map(normalizeFilterValue)
    .find((category) => categories.has(category)) || '';
}

function applyUrlCategory(filters, urlCategory) {
  const nextFilters = Object.fromEntries(
    Object.entries(filters).filter(([key]) => normalizeFilterKey(key) !== 'category'),
  );
  if (urlCategory) nextFilters.category = [urlCategory];
  return nextFilters;
}

function getProductFilterValues(product, key) {
  const normalizedKey = normalizeFilterKey(key);
  let value;

  if (normalizedKey === 'category') {
    value = product.categories || product.category;
  } else if (normalizedKey === 'size') {
    value = [
      product.sizes,
      product.size,
      product.availableSizes,
      product.availableSize,
      ...(Array.isArray(product.variants)
        ? product.variants.map((variant) => variant?.size)
        : []),
    ];
  } else {
    value = product[normalizedKey];
  }

  const values = Array.isArray(value) ? value.flat(Infinity) : [value];
  const normalizedValues = values
    .filter((item) => item !== undefined && item !== null)
    .flatMap((item) => {
      const text = typeof item === 'object'
        ? item.size || item.value || item.name || ''
        : item;
      return String(text)
        .replace(/^(?:available\s+)?sizes?\s*:\s*/i, '')
        .split(/[,;/|]/);
    })
    .map(normalizeFilterValue);

  if (normalizedKey !== 'size') return normalizedValues;

  return normalizedValues.flatMap((item) => {
    const clothingSizes = ['xxs', 'xs', 's', 'm', 'l', 'xl', 'xxl', 'xxxl'];
    const clothingRange = item.match(/^(xxs|xs|s|m|l|xl|xxl|xxxl)\s*[-–]\s*(xxs|xs|s|m|l|xl|xxl|xxxl)$/);
    if (clothingRange) {
      const start = clothingSizes.indexOf(clothingRange[1]);
      const end = clothingSizes.indexOf(clothingRange[2]);
      return start <= end ? clothingSizes.slice(start, end + 1) : [item];
    }

    const shoeRange = item.match(/^(\d+(?:\.5)?)\s*[-–]\s*(\d+(?:\.5)?)$/);
    if (shoeRange) {
      const start = Number(shoeRange[1]);
      const end = Number(shoeRange[2]);
      const sizes = [];
      for (let size = start; size <= end; size += 0.5) {
        sizes.push(String(size));
      }
      return sizes;
    }

    return [item];
  });
}

function matchesProductFilters(product, filters) {
  const priceFilter = Object.entries(filters)
    .find(([key]) => normalizeFilterKey(key) === 'price')?.[1];
  if (priceFilter) {
    const price = getPriceAmount(product.price);
    const bounds = Array.isArray(priceFilter)
      ? priceFilter.map(Number)
      : [Number(priceFilter.min), Number(priceFilter.max)];
    const minPrice = Math.min(...bounds);
    const maxPrice = Math.max(...bounds);
    if (price === null || price < minPrice || price > maxPrice) {
      return false;
    }
  }

  return Object.entries(filters)
    .filter(([key, selected]) => normalizeFilterKey(key) !== 'price'
      && Array.isArray(selected)
      && selected.length > 0)
    .every(([key, selected]) => {
      const productValues = getProductFilterValues(product, key);
      return selected.some((value) => productValues.includes(normalizeFilterValue(value)));
    });
}

function matchesProductSearch(product, query) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;

  const searchableText = [
    product.id,
    product.ID,
    product.productId,
    product.title,
    product.name,
    product.productName,
    product.description,
    product.category,
    product.categories,
    product.brand,
    product.sku,
    product.tags,
    product.color,
    product.colors,
    product.colour,
    product.colours,
    product.path,
    product.availability,
  ]
    .flat(Infinity)
    .filter((value) => typeof value === 'string' || typeof value === 'number')
    .join(' ')
    .toLowerCase();

  return terms.every((term) => searchableText.includes(term));
}

function arrangeProductCatalog(block) {
  const filterBlock = document.querySelector('.product-filter');
  const filterSection = filterBlock?.closest('.section');
  const listSection = block.closest('.section');

  if (!filterSection || !listSection) return;
  if (filterSection === listSection) {
    filterSection.classList.add('product-list-catalog-layout');
    return;
  }
  if (filterSection.parentElement !== listSection.parentElement) return;

  const sectionsAreAdjacent = filterSection.nextElementSibling === listSection
    || listSection.nextElementSibling === filterSection;
  if (!sectionsAreAdjacent) return;

  const firstSection = filterSection.nextElementSibling === listSection
    ? filterSection
    : listSection;
  const catalogLayout = document.createElement('div');
  catalogLayout.className = 'product-list-catalog-layout';
  firstSection.before(catalogLayout);
  catalogLayout.append(filterSection, listSection);
}

function createProductItem(product, wishlistIds) {
  const item = document.createElement('li');
  item.className = 'product-list-item';

  const titleText = product.title || product.name || product.productName || 'Untitled product';
  const productId = getProductId(product);
  const link = document.createElement('a');
  link.className = 'product-list-link';
  const productPath = typeof product.path === 'string' ? product.path.trim() : '';
  link.href = productPath;
  link.setAttribute('aria-label', `View ${titleText}`);

  const imageSource = getProductImage(product);
  if (imageSource) {
    const image = document.createElement('img');
    image.className = 'product-list-image';
    image.src = imageSource;
    image.alt = titleText;
    image.loading = 'lazy';
    link.append(image);
  }
  item.append(link);

  const content = document.createElement('div');
  content.className = 'product-list-content';
  const actionStatus = document.createElement('span');
  actionStatus.className = 'product-list-action-status';
  actionStatus.setAttribute('aria-live', 'polite');

  const actions = document.createElement('div');
  actions.className = 'product-list-card-actions';

  const badgeText = product.stitchingType
    || product.stitching
    || product.badge
    || product.availabilityStatus
    || product.availability
    || '';
  if (badgeText) {
    const badge = document.createElement('span');
    badge.className = 'product-list-badge';
    badge.textContent = badgeText;
    actions.append(badge);
  }

  const favorite = createButton('', 'product-list-favorite');
  favorite.append(createProductIcon('heart'));
  favorite.setAttribute('aria-pressed', String(wishlistIds.has(productId)));
  favorite.setAttribute(
    'aria-label',
    `${wishlistIds.has(productId) ? 'Remove' : 'Add'} ${titleText} ${wishlistIds.has(productId) ? 'from' : 'to'} wishlist`,
  );
  favorite.addEventListener('click', () => {
    const shouldSave = favorite.getAttribute('aria-pressed') !== 'true';
    try {
      updateProductWishlist(product, shouldSave);
      if (shouldSave) wishlistIds.add(productId);
      else wishlistIds.delete(productId);
      favorite.setAttribute('aria-pressed', String(shouldSave));
      favorite.setAttribute(
        'aria-label',
        `${shouldSave ? 'Remove' : 'Add'} ${titleText} ${shouldSave ? 'from' : 'to'} wishlist`,
      );
      actionStatus.textContent = shouldSave
        ? `${titleText} added to wishlist.`
        : `${titleText} removed from wishlist.`;
    } catch (error) {
      console.error('Unable to update product wishlist', error);
      actionStatus.textContent = 'Unable to update wishlist. Please try again.';
      actionStatus.classList.add('is-visible');
    }
  });
  actions.append(favorite);
  content.append(actions);

  const title = document.createElement('h3');
  const titleLink = document.createElement('a');
  titleLink.href = link.href;
  titleLink.textContent = titleText;
  title.append(titleLink);
  content.append(title);

  const price = document.createElement('p');
  price.className = 'product-list-price';
  price.textContent = formatPrice(product.price);
  content.append(price);

  const footer = document.createElement('div');
  footer.className = 'product-list-card-footer';
  const colors = getProductColors(product);
  const colorOptions = document.createElement('div');
  colorOptions.className = 'product-list-colors';
  colorOptions.setAttribute('role', 'group');
  colorOptions.setAttribute('aria-label', `Available colors for ${titleText}`);

  let selectedColor = colors[0]?.name || '';
  colors.forEach((color, index) => {
    const swatch = createButton('', 'product-list-color-swatch');
    swatch.style.setProperty('--swatch-color', getSwatchColor(color));
    swatch.setAttribute('aria-label', `Select ${color.name}`);
    swatch.setAttribute('aria-pressed', String(index === 0));
    swatch.addEventListener('click', () => {
      selectedColor = color.name;
      colorOptions.querySelectorAll('button').forEach((button) => {
        button.setAttribute('aria-pressed', String(button === swatch));
      });
    });
    colorOptions.append(swatch);
  });

  const addToCart = createButton('', 'product-list-add-cart');
  addToCart.append(createProductIcon('cart'));
  addToCart.setAttribute('aria-label', `Add ${titleText} to cart`);
  addToCart.addEventListener('click', () => {
    try {
      addProductToCart(product, selectedColor);
      actionStatus.textContent = `${titleText} added to cart.`;
    } catch (error) {
      console.error('Unable to add product to cart', error);
      actionStatus.textContent = 'Unable to add this product to cart. Please try again.';
      actionStatus.classList.add('is-visible');
    }
  });

  if (colors.length) footer.append(colorOptions);
  footer.append(addToCart);
  content.append(footer);

  item.append(content, actionStatus);

  return item;
}

export default async function decorate(block) {
  arrangeProductCatalog(block);

  const searchQuery = (new URLSearchParams(window.location.search).get('q') || '').trim();
  const urlCategory = getCategoryFromUrl(
    window.location.pathname,
    window.location.search,
  );

  const jsonPath = '/query-index.json';

  block.textContent = '';

  const status = document.createElement('p');
  status.className = 'product-list-status';
  status.textContent = 'Loading products…';
  status.setAttribute('role', 'status');

  block.append(status);

  let activeFilters = applyUrlCategory({}, urlCategory);
  let applyFilters = () => {};
  const handleFilterChange = (event) => {
    if (!block.isConnected) {
      window.removeEventListener('eds:filter-change', handleFilterChange);
      return;
    }
    const eventFilters = event.detail && typeof event.detail === 'object'
      ? event.detail
      : {};
    activeFilters = applyUrlCategory(eventFilters, urlCategory);
    applyFilters();
  };
  window.addEventListener('eds:filter-change', handleFilterChange);

  try {
    const response = await fetch(jsonPath);

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    const json = await response.json();
    const products = getProducts(json);

    block.textContent = '';

    if (products.length === 0) {
      window.removeEventListener('eds:filter-change', handleFilterChange);
      status.textContent = 'No products are available.';
      block.append(status);
      return;
    }

    const prices = products
      .map((product) => getPriceAmount(product.price))
      .filter((price) => price !== null);
    if (prices.length) {
      window.dispatchEvent(new CustomEvent('eds:products-loaded', {
        detail: {
          min: Math.min(...prices),
          max: Math.max(...prices),
        },
      }));
    }

    let wishlistIds = new Set();
    let wishlistReadError = false;
    try {
      wishlistIds = readWishlistIds();
    } catch (error) {
      console.error('Unable to read product wishlist state', error);
      wishlistReadError = true;
    }

    const list = document.createElement('ul');
    list.className = 'product-list-items';

    const emptyMessage = document.createElement('p');
    emptyMessage.className = 'product-list-status';
    emptyMessage.textContent = searchQuery
      ? `No products found for "${searchQuery}".`
      : 'No products match your filters.';

    const loader = document.createElement('div');
    loader.className = 'product-list-loader';
    loader.setAttribute('role', 'status');
    loader.setAttribute('aria-live', 'polite');
    loader.hidden = true;

    let loadedCount = 0;
    let isLoadingMore = false;
    let loadGeneration = 0;
    let loadTimer;
    let filteredProducts = products;

    const loadNextBatch = () => {
      if (isLoadingMore || loadedCount >= filteredProducts.length) return;

      isLoadingMore = true;
      const generation = loadGeneration;
      loader.hidden = false;
      loader.classList.add('is-loading');
      loader.textContent = 'Loading more products…';

      loadTimer = window.setTimeout(() => {
        if (generation !== loadGeneration || !block.isConnected) return;

        filteredProducts
          .slice(loadedCount, loadedCount + BATCH_SIZE)
          .forEach((product) => {
            list.append(createProductItem(product, wishlistIds));
            loadedCount += 1;
          });

        isLoadingMore = false;
        loader.classList.remove('is-loading');
        loader.textContent = '';
        loader.hidden = loadedCount >= filteredProducts.length;
      }, 300);
    };

    const loadMoreObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        loadNextBatch();
      }
    }, { rootMargin: '200px 0px' });
    loadMoreObserver.observe(loader);

    applyFilters = () => {
      loadGeneration += 1;
      window.clearTimeout(loadTimer);
      isLoadingMore = false;
      loader.classList.remove('is-loading');
      loader.textContent = '';

      filteredProducts = products.filter((product) => matchesProductFilters(
        product,
        activeFilters,
      ) && matchesProductSearch(product, searchQuery));
      loadedCount = Math.min(BATCH_SIZE, filteredProducts.length);
      list.replaceChildren(
        ...filteredProducts
          .slice(0, loadedCount)
          .map((product) => createProductItem(product, wishlistIds)),
      );
      emptyMessage.hidden = filteredProducts.length > 0;
      loader.hidden = loadedCount >= filteredProducts.length;
    };

    if (wishlistReadError) {
      const wishlistWarning = document.createElement('p');
      wishlistWarning.className = 'product-list-action-warning';
      wishlistWarning.setAttribute('role', 'status');
      wishlistWarning.textContent = 'Wishlist status is unavailable. Product browsing will continue.';
      block.append(wishlistWarning);
    }

    block.append(list, emptyMessage, loader);
    applyFilters();

    if (searchQuery) {
      block.scrollIntoView({ behavior: 'smooth' });
    }
  } catch (error) {
    window.removeEventListener('eds:filter-change', handleFilterChange);
    console.error('Unable to load product data:', error);

    status.textContent = 'Unable to load the products. Please try again later.';

    status.classList.add('product-list-error');
  }
}
