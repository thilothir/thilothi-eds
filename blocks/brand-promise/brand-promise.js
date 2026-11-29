const promiseItems = [
  {
    matches: /made\s+in\s+india/i,
    label: 'Made In India',
    icon: '/icons/made-in-india.svg',
  },
  {
    matches: /assured\s+quality/i,
    label: 'Assured Quality',
    icon: '/icons/assured-quality.svg',
  },
  {
    matches: /secur(?:e|ed)\s+payments/i,
    label: 'Secure Payments',
    icon: '/icons/secure-payments.svg',
  },
  {
    matches: /empowering\s+weavers/i,
    label: 'Empowering Weavers',
    icon: '/icons/empowering-weavers.svg',
  },
];

/**
 * Decorates the brand promises, keeping unknown author-provided cells intact.
 * @param {Element} block The brand-promise block
 */
export default function decorate(block) {
  const itemsContainer = block.firstElementChild;
  if (!itemsContainer) return;

  const items = [...itemsContainer.children]
    .map((element, index) => {
      const label = element.textContent.trim().replace(/\s+/g, ' ');
      return { element, index, label };
    })
    .filter(({ label }) => label);

  if (!items.length) return;

  const getOrder = (label) => {
    const index = promiseItems.findIndex(({ matches }) => matches.test(label));
    return index === -1 ? promiseItems.length : index;
  };
  items.sort((a, b) => getOrder(a.label) - getOrder(b.label) || a.index - b.index);

  itemsContainer.classList.add('brand-promise-items');
  itemsContainer.setAttribute('role', 'list');

  items.forEach(({ element, label }) => {
    const promise = promiseItems.find(({ matches }) => matches.test(label));
    const existingIcon = element.querySelector('img');
    const iconSource = promise?.icon || existingIcon?.currentSrc || existingIcon?.src;
    const content = [];
    if (iconSource) {
      const icon = document.createElement('img');
      icon.src = iconSource;
      icon.alt = '';
      icon.setAttribute('aria-hidden', 'true');
      content.push(icon);
    }

    const text = document.createElement('span');
    text.textContent = promise?.label || label;
    content.push(text);

    element.classList.add('brand-promise-item');
    element.setAttribute('role', 'listitem');
    element.replaceChildren(...content);
    itemsContainer.append(element);
  });
}
