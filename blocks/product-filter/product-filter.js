function emitFilterChange(block) {
  const activeFilters = {};

  block.querySelectorAll('input[type="checkbox"]:checked').forEach((input) => {
    const { filterKey } = input.dataset;
    activeFilters[filterKey] = activeFilters[filterKey] || [];
    activeFilters[filterKey].push(input.value);
  });

  block.querySelectorAll('.color-swatch.selected').forEach((btn) => {
    const { filterKey, filterValue } = btn.dataset;
    activeFilters[filterKey] = activeFilters[filterKey] || [];
    activeFilters[filterKey].push(filterValue);
  });

  const priceGroup = block.querySelector('.price-range-group');
  const minPrice = priceGroup?.querySelector('.price-range-min');
  const maxPrice = priceGroup?.querySelector('.price-range-max');
  if (minPrice && maxPrice && priceGroup.dataset.filterActive === 'true') {
    activeFilters.price = {
      min: Number(minPrice.value),
      max: Number(maxPrice.value),
    };
  }

  window.dispatchEvent(new CustomEvent('eds:filter-change', { detail: activeFilters }));
}

function parsePriceAmount(value) {
  const amount = Number(value.replace(/[^\d.]/g, ''));
  return Number.isFinite(amount) ? amount : null;
}

function normalizeFilterKey(value) {
  const key = value.toLowerCase().replace(/\s+/g, '');
  if (key === 'category' || key === 'categories') return 'category';
  if (key === 'size' || key === 'sizes') return 'size';
  if (['color', 'colors', 'colour', 'colours'].includes(key)) return 'color';
  if (key === 'pricerange') return 'price';
  return key;
}

function getFilterOption(item) {
  const [rawValue, ...rawLabels] = item.split(':');
  const value = rawValue.trim().replace(/\s*\(\d+\)\s*$/, '');
  const label = rawLabels.length ? rawLabels.join(':').trim() : rawValue.trim();

  return { value, label };
}

function getPriceConfig(rawValues) {
  const averageMatch = rawValues.match(/average(?:\s+price)?\s*:?\s*[$₹]?\s*([\d,.\s]+)/i);
  const boundsText = rawValues.replace(averageMatch?.[0] || '', '');
  const currencyBounds = [...boundsText.matchAll(/[$₹]\s*([\d,]+(?:\s+\d{3})?)/g)]
    .map((match) => parsePriceAmount(match[1]))
    .filter((amount) => amount !== null);
  const rangeMatch = boundsText.match(
    /([\d,.\s]+?)\s*(?:-|–|—|to)\s*([\d,.\s]+)/i,
  );
  const rangeBounds = rangeMatch
    ? [parsePriceAmount(rangeMatch[1]), parsePriceAmount(rangeMatch[2])]
      .filter((amount) => amount !== null)
    : [];
  const bounds = currencyBounds.length >= 2 ? currencyBounds : rangeBounds;
  const minPrice = bounds.length >= 2 ? Math.min(...bounds) : 0;
  const maxPrice = bounds.length >= 2 ? Math.max(...bounds) : 16000;
  const averagePrice = averageMatch
    ? parsePriceAmount(averageMatch[1]) || 1200
    : 1200;

  return {
    minPrice,
    maxPrice,
    domainMin: bounds.length >= 2 ? minPrice : 0,
    domainMax: bounds.length >= 2 ? Math.max(minPrice + 1, maxPrice) : 16000,
    averagePrice,
    hasBounds: bounds.length >= 2,
  };
}

function createPriceRange(block, rawValues) {
  const config = getPriceConfig(rawValues);
  let {
    domainMin,
    domainMax,
  } = config;
  const {
    minPrice,
    maxPrice,
    averagePrice,
    hasBounds,
  } = config;
  const group = document.createElement('section');
  group.className = 'filter-group price-range-group';
  group.innerHTML = `
    <h3 class="price-range-title">Price Range</h3>
    <output class="price-range-value" aria-live="polite"></output>
    <p class="price-range-average"></p>
    <div class="price-range-slider" role="group" aria-label="Price range">
      <div class="price-range-track"></div>
      <div class="price-range-selection"></div>
      <input class="price-range-input price-range-min" type="range"
        min="${domainMin}" max="${domainMax}" step="1" value="${minPrice}"
        aria-label="Minimum price">
      <input class="price-range-input price-range-max" type="range"
        min="${domainMin}" max="${domainMax}" step="1" value="${maxPrice}"
        aria-label="Maximum price">
    </div>
  `;

  const minInput = group.querySelector('.price-range-min');
  const maxInput = group.querySelector('.price-range-max');
  const valueOutput = group.querySelector('.price-range-value');
  const averageOutput = group.querySelector('.price-range-average');
  const slider = group.querySelector('.price-range-slider');
  const formatPrice = (price) => new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(price);

  averageOutput.textContent = `Average price: ₹${formatPrice(averagePrice)}`;

  const updateRange = () => {
    const min = Number(minInput.value);
    const max = Number(maxInput.value);
    const range = domainMax - domainMin;
    const start = ((min - domainMin) / range) * 100;
    const end = ((max - domainMin) / range) * 100;

    slider.style.setProperty('--range-start', `${start}%`);
    slider.style.setProperty('--range-end', `${end}%`);
    valueOutput.textContent = `₹${formatPrice(min)} - ₹${formatPrice(max)}`;
    minInput.setAttribute('aria-valuetext', `₹${formatPrice(min)}`);
    maxInput.setAttribute('aria-valuetext', `₹${formatPrice(max)}`);
  };

  const updateCatalogRange = (event) => {
    if (hasBounds || group.dataset.filterActive === 'true') return;

    const { min: rangeMin, max: rangeMax } = event.detail || {};
    const min = Number(rangeMin);
    const max = Number(rangeMax);
    if (!Number.isFinite(min) || !Number.isFinite(max)) return;

    domainMin = Math.floor(min);
    domainMax = Math.max(domainMin + 1, Math.ceil(max));
    [minInput, maxInput].forEach((input) => {
      input.min = String(domainMin);
      input.max = String(domainMax);
    });
    minInput.value = String(domainMin);
    maxInput.value = String(domainMax);
    updateRange();
  };

  window.addEventListener('eds:products-loaded', updateCatalogRange);

  const emitRangeChange = () => {
    const min = Number(minInput.value);
    const max = Number(maxInput.value);
    if (min >= max) {
      if (document.activeElement === minInput) {
        minInput.value = String(max - Number(minInput.step));
      } else {
        maxInput.value = String(min + Number(maxInput.step));
      }
    }
    updateRange();
    group.dataset.filterActive = 'true';
    emitFilterChange(block);
  };

  minInput.addEventListener('input', emitRangeChange);
  maxInput.addEventListener('input', emitRangeChange);
  updateRange();
  return group;
}

export default function decorate(block) {
  const rows = [...block.children];
  const firstRow = rows[0];
  const firstCells = firstRow ? [...firstRow.children] : [];
  const firstLabel = firstCells[0]?.textContent.trim().toLowerCase() || '';
  const isHeadingRow = firstCells.length < 2
    || !firstLabel
    || firstLabel === 'filter'
    || firstLabel === 'filters';
  const heading = isHeadingRow
    ? firstCells[1]?.textContent.trim() || firstCells[0]?.textContent.trim() || 'Filter'
    : 'Filter';
  if (isHeadingRow) rows.shift();

  const container = document.createElement('aside');
  container.className = 'filter-panel';
  container.innerHTML = `<h2 class="filter-heading">${heading}</h2><div class="filter-card"></div>`;
  const card = container.querySelector('.filter-card');

  rows.forEach((row) => {
    const [labelCell, valuesCell] = [...row.children];
    const groupName = labelCell?.textContent.trim();
    const rawValues = valuesCell?.textContent.trim();
    if (!groupName || !rawValues) return;

    const key = normalizeFilterKey(groupName);
    if (key === 'price') {
      card.append(createPriceRange(block, rawValues));
      return;
    }
    if (key === 'category' || key === 'color') return;

    const details = document.createElement('details');
    details.className = 'filter-group';
    details.open = window.matchMedia('(min-width: 900px)').matches;

    const summary = document.createElement('summary');
    summary.textContent = groupName;
    details.append(summary);

    const list = document.createElement('div');
    list.className = key === 'color' ? 'filter-swatches' : 'filter-options';

    rawValues.split(',').forEach((item) => {
      const trimmed = item.trim();
      if (key === 'color') {
        const [colorName, hex] = trimmed.split(':').map((s) => s.trim());
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'color-swatch';
        btn.style.backgroundColor = hex || colorName;
        btn.dataset.filterKey = key;
        btn.dataset.filterValue = colorName;
        btn.setAttribute('aria-label', colorName);
        btn.addEventListener('click', () => {
          btn.classList.toggle('selected');
          emitFilterChange(block);
        });
        list.append(btn);
      } else {
        const { value, label } = getFilterOption(trimmed);

        const labelEl = document.createElement('label');
        labelEl.className = 'filter-checkbox';
        labelEl.innerHTML = `
          <input type="checkbox" data-filter-key="${key}" value="${value}">
          <span>${label}</span>
          <span class="filter-count" data-count-for="${key}:${value}"></span>
        `;
        labelEl.querySelector('input').addEventListener('change', () => emitFilterChange(block));
        list.append(labelEl);
      }
    });

    details.append(list);
    card.append(details);
  });

  block.replaceChildren(container);
}
