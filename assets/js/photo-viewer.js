// One viewer for the project index, standalone studies, research and the project dialog.
export const photoDialog = document.createElement('dialog');
photoDialog.className = 'photo-dialog';
photoDialog.id = 'photo-dialog';
photoDialog.setAttribute('aria-labelledby', 'photo-caption');
photoDialog.innerHTML = `
  <form method="dialog">
    <button type="button" class="dialog-close" aria-label="Previous image">←</button>
    <button type="button" class="dialog-close" aria-label="Next image">→</button>
    <button type="button" class="dialog-close" aria-controls="large-photo">Zoom in</button>
    <button class="dialog-close" type="submit" aria-label="Close enlarged image" autofocus>Close</button>
  </form>
  <figure>
    <div class="photo-pan" role="region" aria-label="Enlarged image"><img id="large-photo" alt="" decoding="sync"></div>
    <figcaption id="photo-caption" aria-live="polite"></figcaption>
  </figure>`;
document.body.append(photoDialog);

const [previous, next, zoom] = photoDialog.querySelectorAll('button');
const pan = photoDialog.querySelector('.photo-pan');
const photo = photoDialog.querySelector('img');
const caption = photoDialog.querySelector('figcaption');
let gallery = [];
let current = 0;
let restoreGallery;

function fitPhoto() {
  zoom.textContent = 'Zoom in';
  pan.removeAttribute('tabindex');
  photo.style.removeProperty('width');
  pan.scrollTo(0, 0);
}

zoom.addEventListener('click', () => {
  if (photo.style.width) return fitPhoto();
  const width = photo.clientWidth;
  if (!width) return;
  // Leave both ends of the handwritten name visible on narrow screens.
  const centred = photo.hasAttribute('data-center-zoom');
  const maxZoom = centred ? 2.12 : 3.5;
  photo.style.width = Math.min(width * maxZoom, Math.max(width * 1.5, photo.naturalWidth)) + 'px';
  zoom.textContent = 'Fit image';
  pan.tabIndex = 0;
  pan.focus({ preventScroll: true });
  // Keep diagram labels at the upper left in view. Centre portrait subjects.
  if (photo.naturalHeight > photo.naturalWidth || centred) {
    // The printed details on a credential may sit to one side of its logo.
    const centerX = Number(photo.dataset.centerZoom) || .5;
    pan.scrollTo(pan.scrollWidth * centerX - pan.clientWidth / 2, (pan.scrollHeight - pan.clientHeight) / 2);
  }
});

function showPhoto(index) {
  fitPhoto();
  current = (index + gallery.length) % gallery.length;
  const button = gallery[current];
  const source = button.querySelector('img');
  if (source.naturalWidth) {
    photo.width = source.naturalWidth;
    photo.height = source.naturalHeight;
  } else {
    photo.removeAttribute('width');
    photo.removeAttribute('height');
  }
  photo.src = button.dataset.photo || source.currentSrc || source.src;
  photo.alt = source.alt;
  if (source.hasAttribute('data-center-zoom')) photo.dataset.centerZoom = source.dataset.centerZoom;
  else delete photo.dataset.centerZoom;
  const detail = button.matches('[data-certificate]') || button.closest('.build-photos')
    ? source.alt : button.closest('figure').querySelector('figcaption').textContent;
  const count = gallery.length > 1 ? `${current + 1} of ${gallery.length} · ` : '';
  caption.textContent = count + detail;
}

// A gallery that displays just one object can follow the last enlarged image.
export function bindPhotoGallery(container, onReturn) {
  const buttons = [...container.querySelectorAll('[data-photo]')];
  function open(index, trigger = buttons[index]) {
    gallery = buttons;
    restoreGallery = () => {
      onReturn?.(current);
      const target = trigger?.getClientRects().length ? trigger : buttons[current];
      if (target.getClientRects().length) target.focus({ preventScroll: true });
    };
    previous.hidden = next.hidden = gallery.length < 2;
    showPhoto(index);
    photoDialog.showModal();
  }
  buttons.forEach((button, index) => {
    if (!button.hasAttribute('aria-label')) {
      button.setAttribute('aria-label', 'Enlarge photo · ' + button.querySelector('img').alt);
    }
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', () => open(index));
  });
  return open;
}

// Leave the full images and their credits readable without JavaScript.
export function enhancePhotos(figure) {
  for (const image of figure.querySelectorAll('img')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.photo = '';
    image.replaceWith(button);
    button.append(image);
  }
  bindPhotoGallery(figure);
}
for (const figure of document.querySelectorAll('.build-photos')) enhancePhotos(figure);

previous.addEventListener('click', () => showPhoto(current - 1));
next.addEventListener('click', () => showPhoto(current + 1));
photoDialog.addEventListener('keydown', event => {
  if (event.target === pan || gallery.length < 2 || !['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
  event.preventDefault();
  showPhoto(current + (event.key === 'ArrowRight' ? 1 : -1));
});
photoDialog.addEventListener('click', event => {
  if (event.target !== photoDialog) return;
  const bounds = photoDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) photoDialog.close();
});
photoDialog.addEventListener('close', () => {
  // A new image may already be open when the previous close event arrives.
  if (photoDialog.open) return;
  photo.removeAttribute('src');
  restoreGallery?.();
  restoreGallery = null;
  gallery = [];
});
