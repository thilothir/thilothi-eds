import { getMetadata } from '../../scripts/aem.js';

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export default async function decorate(block) {
  const footerMeta = getMetadata('footer');
  const footerPath = footerMeta
    ? new URL(footerMeta, window.location).pathname
    : '/footer';
  const response = await fetch(`${footerPath}.plain.html`);
  if (!response.ok) {
    throw new Error(`Unable to load footer content from ${footerPath}: ${response.status}`);
  }

  const source = new DOMParser().parseFromString(await response.text(), 'text/html');
  const content = createElement('div', 'footer-content');
  const main = createElement('div', 'footer-main');
  const brand = createElement('section', 'footer-brand');

  brand.append(
    createElement('h2', 'footer-brand-name', 'LUXORA'),
    createElement(
      'p',
      'footer-brand-description',
      'Elevated style, thoughtfully chosen. Discover timeless pieces for every occasion.',
    ),
  );
  main.append(brand);

  const links = source.querySelector('.footer-links');
  if (links) {
    links.querySelectorAll('h4').forEach((heading) => {
      const sectionHeading = document.createElement('h3');
      [...heading.attributes].forEach(({ name, value }) => {
        sectionHeading.setAttribute(name, value);
      });
      sectionHeading.append(...heading.childNodes);
      heading.replaceWith(sectionHeading);
    });
    main.append(links);
  }
  content.append(main);

  const newsletter = source.querySelector('.footer-newsletter');
  const social = source.querySelector('.footer-social');
  if (newsletter || social) {
    const engagement = createElement('div', 'footer-engagement');
    if (newsletter) engagement.append(newsletter);
    if (social) engagement.append(social);
    content.append(engagement);
  }

  const copyright = [...source.querySelectorAll('p')]
    .find((paragraph) => /^copyright/i.test(paragraph.textContent.trim()));
  const legalLinks = copyright?.nextElementSibling;
  const bottom = createElement('div', 'footer-bottom');
  const copyrightText = copyright
    || createElement('p', '', `© ${new Date().getFullYear()} Luxora. All rights reserved.`);
  copyrightText.classList.add('footer-copyright');
  bottom.append(copyrightText);
  if (legalLinks) {
    legalLinks.classList.add('footer-legal-links');
    bottom.append(legalLinks);
  }

  content.append(bottom);
  block.replaceChildren(content);
}
