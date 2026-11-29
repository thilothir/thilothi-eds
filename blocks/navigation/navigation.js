export default function decorate(block) {
  const links = [...block.querySelectorAll('a[href]')];
  if (!links.length || block.querySelector(':scope > ul')) return;

  const list = document.createElement('ul');
  links.forEach((link) => {
    const item = document.createElement('li');
    item.append(link);
    list.append(item);
  });
  block.replaceChildren(list);
}
