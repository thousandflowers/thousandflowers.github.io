/* lightbox.js: click a picture, see it at the size it was made.
   Every <a> that wraps an <img> (or a <picture>) and points at an image file joins the group it
   sits in; arrows and swipe move within that group, Esc closes. No library. */

(function () {
  'use strict';

  var links = [].slice.call(document.querySelectorAll('a > img, a > picture > img'))
    .map(function (img) { return img.closest('a'); })
    .filter(function (a) { return /\.(jpe?g|png|gif|webp|avif)$/i.test(a.getAttribute('href') || ''); });
  if (!links.length) return;

  // A group is the nearest container the pictures share, so arrows stay inside a set.
  // .gallery is the one the photographs page actually uses: without it every set
  // on that page fell back to <section> and the arrows walked out of the series.
  links.forEach(function (a) {
    a.classList.add('zoomable');
    a.dataset.lbGroup = groupKey(a);
  });
  function groupKey(a) {
    var p = a.closest('.gallery, .strip, .photos-row, section, main');
    return p ? (p.className || p.tagName) + ':' + [].indexOf.call(document.querySelectorAll('.gallery, .strip, .photos-row, section, main'), p) : 'all';
  }

  var box = document.createElement('div');
  box.className = 'lb';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'Picture, full size');
  box.innerHTML =
    '<img alt="">' +
    '<button class="lb-close" aria-label="Close">×</button>' +
    '<button class="lb-prev"  aria-label="Previous">‹</button>' +
    '<button class="lb-next"  aria-label="Next">›</button>' +
    '<span class="lb-count"></span>';
  document.body.appendChild(box);

  var pic   = box.querySelector('img');
  var count = box.querySelector('.lb-count');
  var group = [], at = 0, opener = null;

  function show(i) {
    at = (i + group.length) % group.length;
    var a = group[at];
    pic.src = a.getAttribute('href');
    pic.alt = (a.querySelector('img') || {}).alt || '';
    count.textContent = group.length > 1 ? (at + 1) + ' / ' + group.length : '';
    box.querySelector('.lb-prev').hidden = group.length < 2;
    box.querySelector('.lb-next').hidden = group.length < 2;
  }

  // Everything but the dialog is inert while it is open, so Tab and a screen
  // reader stay inside it, as aria-modal says they will.
  function setInert(on) {
    [].forEach.call(document.body.children, function (el) { if (el !== box) el.inert = on; });
  }

  function open(a) {
    var key = a.dataset.lbGroup;
    group = links.filter(function (x) { return x.dataset.lbGroup === key; });
    opener = a;
    box.hidden = false;
    document.body.style.overflow = 'hidden';
    setInert(true);
    show(group.indexOf(a));
    box.querySelector('.lb-close').focus();
  }

  function close() {
    box.hidden = true;
    pic.removeAttribute('src');
    document.body.style.overflow = '';
    setInert(false);
    if (opener) { opener.focus(); opener = null; }
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.zoomable');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    open(a);
  });

  box.addEventListener('click', function (e) {
    if (e.target.classList.contains('lb-close') || e.target === box) return close();
    if (e.target.classList.contains('lb-prev')) return show(at - 1);
    if (e.target.classList.contains('lb-next')) return show(at + 1);
  });

  document.addEventListener('keydown', function (e) {
    if (box.hidden) return;
    if (e.key === 'Escape')     { e.preventDefault(); close(); }
    if (e.key === 'ArrowLeft')  { e.preventDefault(); show(at - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1); }
  });

  // swipe, for the strip on a phone
  var x0 = null;
  box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 45) show(at + (dx < 0 ? 1 : -1));
    x0 = null;
  }, { passive: true });
})();
