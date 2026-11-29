export const STORAGE_KEY = 'thilothi-store';
const COLLECTION_TYPES = ['cart', 'wishlist', 'orders'];
const LEGACY_KEYS = {
  cart: 'thilothi-cart',
  wishlist: 'thilothi-wishlist',
  orders: 'thilothi-orders',
};

function createEmptyStore() {
  return COLLECTION_TYPES.map((type) => ({ type, items: [] }));
}

function normalizeStore(value) {
  if (!Array.isArray(value)) {
    throw new Error('Stored data must be an array');
  }

  const collections = new Map();
  value.forEach((collection) => {
    if (
      !collection
      || typeof collection.type !== 'string'
      || !collection.type
      || !Array.isArray(collection.items)
      || collections.has(collection.type)
    ) {
      throw new Error('Stored data contains an invalid collection');
    }
    collections.set(collection.type, collection.items);
  });

  const normalized = createEmptyStore();
  COLLECTION_TYPES.forEach((type) => {
    if (collections.has(type)) {
      normalized.find((collection) => collection.type === type).items = collections.get(type);
      collections.delete(type);
    }
  });

  collections.forEach((items, type) => normalized.push({ type, items }));
  return normalized;
}

function readLegacyCollection(type) {
  const savedItems = window.localStorage.getItem(LEGACY_KEYS[type]);
  if (savedItems === null) return [];

  const items = JSON.parse(savedItems);
  if (!Array.isArray(items)) {
    throw new Error(`Legacy ${type} data must be an array`);
  }
  return items;
}

function removeLegacyKeys() {
  Object.values(LEGACY_KEYS).forEach((key) => window.localStorage.removeItem(key));
}

function persistStore(store) {
  const normalized = normalizeStore(store);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  removeLegacyKeys();
  window.dispatchEvent(new Event('thilothi-store-updated'));
  return normalized;
}

export function readStore() {
  const savedStore = window.localStorage.getItem(STORAGE_KEY);
  if (savedStore !== null) {
    const store = normalizeStore(JSON.parse(savedStore));
    if (JSON.stringify(store) !== savedStore) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    }
    removeLegacyKeys();
    return store;
  }

  const store = createEmptyStore();
  store.find((collection) => collection.type === 'cart').items = readLegacyCollection('cart');
  store.find((collection) => collection.type === 'wishlist').items = readLegacyCollection('wishlist');
  store.find((collection) => collection.type === 'orders').items = readLegacyCollection('orders');
  return persistStore(store);
}

export function readCollection(type) {
  const collection = readStore().find((item) => item.type === type);
  if (!collection) throw new Error(`Unknown stored collection: ${type}`);
  return collection.items;
}

export function updateStore(update) {
  if (typeof update !== 'function') {
    throw new Error('Store update must be a function');
  }

  const store = readStore();
  update(store);
  return persistStore(store);
}

export function updateCollection(type, update) {
  if (typeof update !== 'function') {
    throw new Error('Collection update must be a function');
  }

  let updatedItems;
  updateStore((store) => {
    const collection = store.find((item) => item.type === type);
    if (!collection) throw new Error(`Unknown stored collection: ${type}`);
    updatedItems = update(collection.items);
    if (!Array.isArray(updatedItems)) {
      throw new Error(`Updated ${type} data must be an array`);
    }
    collection.items = updatedItems;
  });
  return updatedItems;
}
