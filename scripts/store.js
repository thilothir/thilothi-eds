export const STORAGE_KEY = 'thilothi-store';
const COLLECTION_TYPES = ['cart', 'wishlist', 'orders', 'profile'];
const LEGACY_KEYS = {
  cart: 'thilothi-cart',
  wishlist: 'thilothi-wishlist',
  orders: 'thilothi-orders',
};

function createDefaultProfile() {
  return {
    name: 'thilothi',
    phone: '9876543210',
    address: {
      street: 'mgm flat',
      city: 'chennai',
      state: '',
      zip: '600028',
    },
  };
}

function createEmptyStore() {
  return COLLECTION_TYPES.map((type) => ({ type, items: [] }));
}

function ensureDefaultProfile(store) {
  const profileCollection = store.find((collection) => collection.type === 'profile');
  if (profileCollection && profileCollection.items.length === 0) {
    profileCollection.items = [createDefaultProfile()];
  }
  return store;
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
    const store = ensureDefaultProfile(normalizeStore(JSON.parse(savedStore)));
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
  return persistStore(ensureDefaultProfile(store));
}

export function readCollection(type) {
  const collection = readStore().find((item) => item.type === type);
  if (!collection) throw new Error(`Unknown stored collection: ${type}`);
  return collection.items;
}

export function validateProfile(profile) {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
    throw new Error('Stored profile is invalid');
  }

  ['name', 'email', 'phone'].forEach((key) => {
    if (profile[key] !== undefined && typeof profile[key] !== 'string') {
      throw new Error(`Stored profile ${key} is invalid`);
    }
  });

  if (profile.address !== undefined) {
    if (!profile.address || typeof profile.address !== 'object' || Array.isArray(profile.address)) {
      throw new Error('Stored profile address is invalid');
    }
    ['street', 'city', 'state', 'zip'].forEach((key) => {
      if (profile.address[key] !== undefined && typeof profile.address[key] !== 'string') {
        throw new Error(`Stored profile address ${key} is invalid`);
      }
    });
  }

  return profile;
}

export function readProfile() {
  const profiles = readCollection('profile');
  if (profiles.length > 1) {
    throw new Error('Stored profile contains multiple users');
  }
  return profiles.length ? validateProfile(profiles[0]) : {};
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

export function updateProfile(updates) {
  if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
    throw new Error('Profile updates must be an object');
  }

  let updatedProfile;
  updateCollection('profile', (profiles) => {
    if (profiles.length > 1) {
      throw new Error('Stored profile contains multiple users');
    }
    const currentProfile = profiles.length ? validateProfile(profiles[0]) : {};
    updatedProfile = validateProfile({ ...currentProfile, ...updates });
    return [updatedProfile];
  });
  return updatedProfile;
}
