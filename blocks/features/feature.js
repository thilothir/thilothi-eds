export default function decorate(block) {
  const rows = [...block.children];

  const wrapper = document.createElement('div');
  wrapper.classList.add('features-container');

  rows.slice(1).forEach((row) => {
    const feature = document.createElement('div');
    feature.classList.add('feature-item');

    const [iconCol, textCol] = [...row.children];

    const icon = document.createElement('div');
    icon.classList.add('feature-icon');

    const img = iconCol.querySelector('img');

    if (img) {
      icon.append(img.cloneNode(true));
    }

    const text = document.createElement('div');
    text.classList.add('feature-text');
    text.textContent = textCol.textContent.trim();

    feature.append(icon, text);
    wrapper.append(feature);
  });

  block.textContent = '';
  block.append(wrapper);
}
