function updateActiveSlide(slide) {
  const block = slide.closest('.carousel');
  const slideIndex = Number(slide.dataset.slideIndex);

  block.dataset.activeSlide = slideIndex;

  block.querySelectorAll('.carousel-slide').forEach((item, index) => {
    item.setAttribute('aria-hidden', index !== slideIndex);

    item.querySelectorAll('a').forEach((link) => {
      if (index !== slideIndex) {
        link.setAttribute('tabindex', '-1');
      } else {
        link.removeAttribute('tabindex');
      }
    });
  });

  block.querySelectorAll('.carousel-slide-indicator button')
    .forEach((button, index) => {
      if (index === slideIndex) {
        button.disabled = true;
        button.setAttribute('aria-current', 'true');
      } else {
        button.disabled = false;
        button.removeAttribute('aria-current');
      }
    });
}

function loadSlideImages(slide) {
  slide.querySelectorAll('img[loading="lazy"]').forEach((image) => {
    image.loading = 'eager';
    image.fetchPriority = 'high';
  });
}

function createResponsiveSrcset(src, widths) {
  const baseUrl = new URL(src, window.location.href);
  return widths.map((width) => {
    const candidateUrl = new URL(baseUrl);
    candidateUrl.searchParams.set('width', String(width));
    return `${candidateUrl.href} ${width}w`;
  }).join(', ');
}

function setResponsiveImageSources(slide) {
  slide.querySelectorAll('picture').forEach((picture) => {
    picture.querySelectorAll('source[srcset]').forEach((source) => {
      const src = source.getAttribute('srcset').trim().split(/\s+/)[0];
      const widths = source.media
        ? [640, 960, 1200, 1600, 2000]
        : [320, 400, 480, 640, 750];
      source.srcset = createResponsiveSrcset(src, widths);
      source.sizes = '100vw';
    });

    const image = picture.querySelector('img[src]');
    if (image) {
      image.srcset = createResponsiveSrcset(
        image.getAttribute('src'),
        [320, 400, 480, 640, 750, 1200, 1600, 2000],
      );
      image.sizes = '100vw';
    }
  });
}

function showSlide(block, slideIndex = 0) {
  const slides = [...block.querySelectorAll('.carousel-slide')];

  if (!slides.length) return;

  let index = slideIndex;

  if (index < 0) {
    index = slides.length - 1;
  }

  if (index >= slides.length) {
    index = 0;
  }

  const activeSlide = slides[index];
  loadSlideImages(activeSlide);
  const slidesWrapper = block.querySelector('.carousel-slides');
  const scrollLeft = slidesWrapper.scrollLeft
    + activeSlide.getBoundingClientRect().left
    - slidesWrapper.getBoundingClientRect().left;

  updateActiveSlide(activeSlide);

  slidesWrapper.scrollTo({
    left: scrollLeft,
    behavior: 'smooth',
  });
}

function bindEvents(block) {
  const indicators = block.querySelectorAll('.carousel-slide-indicator button');

  indicators.forEach((button) => {
    button.addEventListener('click', (event) => {
      const slide = Number(event.currentTarget.parentElement.dataset.targetSlide);

      showSlide(block, slide);
    });
  });

  const prev = block.querySelector('.slide-prev');
  const next = block.querySelector('.slide-next');

  if (prev) {
    prev.addEventListener('click', () => {
      showSlide(
        block,
        Number(block.dataset.activeSlide) - 1,
      );
    });
  }

  if (next) {
    next.addEventListener('click', () => {
      showSlide(
        block,
        Number(block.dataset.activeSlide) + 1,
      );
    });
  }

  const observerThreshold = 0.6;
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.intersectionRatio >= observerThreshold) {
          updateActiveSlide(entry.target);
        }
      });
    },
    {
      threshold: observerThreshold,
    },
  );

  block.querySelectorAll('.carousel-slide').forEach((slide) => {
    observer.observe(slide);
  });
}

function createSlide(row, slideIndex, carouselId) {
  const slide = document.createElement('li');

  slide.classList.add('carousel-slide');
  slide.dataset.slideIndex = slideIndex;

  slide.id = `carousel-${carouselId}-slide-${slideIndex}`;

  const columns = [...row.querySelectorAll(':scope > div')];

  if (columns.length === 1) {
    const [column] = columns;
    const image = column.querySelector('picture, img');

    if (image) {
      slide.classList.add('carousel-slide-content-after-image');

      let imageContent = image;

      while (imageContent.parentElement !== column && imageContent.parentElement) {
        imageContent = imageContent.parentElement;
      }

      const content = document.createElement('div');
      content.classList.add('carousel-slide-content');

      [...column.childNodes].forEach((node) => {
        if (node !== imageContent) {
          content.append(node);
        }
      });

      column.classList.add('carousel-slide-image');
      slide.append(column);

      if (content.childElementCount > 0) {
        slide.append(content);
      }

      return slide;
    }
  }

  columns.forEach((column, index) => {
    column.classList.add(
      `carousel-slide-${index === 0 ? 'image' : 'content'}`,
    );

    slide.append(column);
  });

  return slide;
}

function addCategoryProcession(block) {
  const categoryPath = window.location.pathname.replace(/\/+$/, '');
  const carouselSection = block.closest('.section');
  if (categoryPath !== '/pages/category'
    || !carouselSection
    // || document.querySelector('.category-procession')
  ) {
    return;
  }

  const section = document.createElement('div');
  section.className = 'section category-procession-container';
  section.style.display = 'none';

  // const procession = document.createElement('div');
  // procession.className = 'category-procession';
  // procession.setAttribute('role', 'img');
  // procession.setAttribute('aria-label', 'Traditional wedding procession illustration');

  // const track = document.createElement('div');
  // track.className = 'category-procession-track';
  // track.setAttribute('aria-hidden', 'true');

  // const widths = [480, 800, 1254];
  // for (let index = 0; index < 2; index += 1) {
  //   const panel = document.createElement('div');
  //   // panel.className = 'category-procession-panel';

  //   const image = document.createElement('img');
  //   image.src = new URL('./category-procession-1254.webp', import.meta.url).href;
  //   image.srcset = widths
  //     .map((width) => `${new URL(`./category-procession-${width}.webp`, import.meta.url).href} ${width}w`)
  //     .join(', ');
  //   image.sizes = '100vw';
  //   image.width = 1254;
  //   image.height = 454;
  //   image.alt = '';
  //   image.loading = index === 0 ? 'eager' : 'lazy';
  //   image.fetchPriority = index === 0 ? 'high' : 'low';

  //   panel.append(image);
  //   track.append(panel);
  // }

  procession.append(track);
  section.append(procession);
  carouselSection.after(section);
}

let carouselId = 0;

export default function decorate(block) {
  carouselId += 1;

  block.id = `carousel-${carouselId}`;

  const rows = [...block.querySelectorAll(':scope > div')];

  const isSingleSlide = rows.length <= 1;
  const isCategoryPage = window.location.pathname.replace(/\/+$/, '') === '/pages/category';

  block.setAttribute('role', 'region');

  block.setAttribute(
    'aria-roledescription',
    'Carousel',
  );

  const container = document.createElement('div');
  container.classList.add('carousel-slides-container');

  const slidesWrapper = document.createElement('ul');
  slidesWrapper.classList.add('carousel-slides');

  rows.forEach((row, index) => {
    slidesWrapper.append(
      createSlide(row, index, carouselId),
    );

    row.remove();
  });

  container.append(slidesWrapper);

  block.innerHTML = '';
  block.append(container);

  if (!isSingleSlide) {
    const indicatorsNav = document.createElement('nav');

    indicatorsNav.setAttribute(
      'aria-label',
      'Carousel slide controls',
    );

    const indicators = document.createElement('ol');
    indicators.className = 'carousel-slide-indicators';

    rows.forEach((_, index) => {
      const indicator = document.createElement('li');

      indicator.className = 'carousel-slide-indicator';
      indicator.dataset.targetSlide = index;

      indicator.innerHTML = `
        <button
          type="button"
          aria-label="Slide ${index + 1}">
        </button>
      `;

      indicators.append(indicator);
    });

    indicatorsNav.append(indicators);
    block.append(indicatorsNav);

    const navigation = document.createElement('div');
    navigation.className = 'carousel-navigation-buttons';

    navigation.innerHTML = `
      <button
        type="button"
        class="slide-prev"
        aria-label="Previous Slide">
      </button>
 
      <button
        type="button"
        class="slide-next"
        aria-label="Next Slide">
      </button>
    `;

    container.append(navigation);

    bindEvents(block);
  }

  block.dataset.activeSlide = 0;

  const firstSlide = block.querySelector('.carousel-slide');

  if (firstSlide) {
    block.querySelectorAll('.carousel-slide').forEach(setResponsiveImageSources);
    loadSlideImages(firstSlide);
    updateActiveSlide(firstSlide);
  }

  addCategoryProcession(block);

  if (!isSingleSlide && !isCategoryPage) {
    const autoplayId = window.setInterval(() => {
      if (!block.isConnected) {
        window.clearInterval(autoplayId);
        return;
      }

      showSlide(block, Number(block.dataset.activeSlide) + 1);
    }, 5000);
  }
}
