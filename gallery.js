// Product photo gallery: one big photo you can swipe on a phone, with
// arrows and small thumbnails on a computer. Used by the tap-to-open
// product pop-ups (products.html, index.html) and by product.html.
//
// Only products that have extra photos (the `gallery` list set in the admin
// page) use it. A product without extra photos keeps its single photo,
// exactly as before.
//
//   const g = BGallery.create(boxElement, { imgClass: 'modal-main-img', thumbs: 'desktop' });
//   g.set(['first.jpg', 'second.jpg', ...]);   // build the slides, show the first
//   g.setFirst('navy.jpg');                    // swap the first photo (chosen colour) and jump back to it
(function () {
  if (window.BGallery) return;

  const css = `
.bg-wrap{position:relative;width:100%;height:100%}
.bg-track{position:relative;display:flex;width:100%;height:100%;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scroll-behavior:smooth;-webkit-overflow-scrolling:touch;scrollbar-width:none;overscroll-behavior-x:contain}
.bg-track::-webkit-scrollbar{display:none}
.bg-slide{flex:0 0 100%;width:100%;scroll-snap-align:start;scroll-snap-stop:always;display:flex;align-items:center;justify-content:center}
.bg-slide img{display:block}
.bg-arrow{position:absolute;top:50%;transform:translateY(-50%);width:38px;height:38px;border-radius:50%;border:none;background:rgba(255,255,255,.9);box-shadow:0 2px 10px rgba(0,0,0,.15);color:#1a1a1a;display:flex;align-items:center;justify-content:center;cursor:pointer;opacity:0;transition:opacity .2s;z-index:2}
.bg-wrap:hover .bg-arrow{opacity:1}
.bg-arrow:disabled{opacity:0!important;pointer-events:none}
.bg-prev{left:12px}.bg-next{right:12px}
.bg-count{position:absolute;right:12px;bottom:12px;background:rgba(0,0,0,.55);color:#fff;font-size:11px;font-weight:700;letter-spacing:.06em;padding:4px 9px;border-radius:20px;z-index:2;pointer-events:none}
.bg-dots{position:absolute;left:0;right:0;bottom:12px;display:flex;justify-content:center;gap:5px;z-index:2;pointer-events:none}
.bg-dot{width:6px;height:6px;border-radius:50%;background:rgba(0,0,0,.22);transition:background .2s,transform .2s}
.bg-dot.on{background:rgba(0,0,0,.7);transform:scale(1.2)}
.bg-thumbs{display:flex;gap:8px;overflow-x:auto;padding:10px 12px;scrollbar-width:thin}
.bg-thumb{flex:0 0 auto;width:54px;height:68px;border-radius:6px;overflow:hidden;border:2px solid transparent;padding:0;background:#eee;cursor:pointer;transition:border-color .2s}
.bg-thumb.on{border-color:#0054A5}
.bg-thumb img{width:100%;height:100%;object-fit:cover;display:block}
@media(hover:none){.bg-arrow{display:none}}
.bg-hint{display:none}
@media(max-width:768px){
.bg-peek .bg-track{height:auto;gap:8px;padding:0 16px;scroll-padding:0 16px}
.bg-peek .bg-track::after{content:'';flex:0 0 8px}
.bg-peek .bg-slide{flex:0 0 auto;align-self:flex-start;width:min(80vw,38svh);height:calc(min(80vw,38svh) * 1.25);border-radius:10px;overflow:hidden;background:#fff;isolation:isolate;-webkit-mask-image:-webkit-radial-gradient(white,black)}
.bg-peek .bg-slide img{width:100%;height:100%;max-height:none;aspect-ratio:auto;object-fit:contain;border-radius:10px;background:#fff}
.bg-peek .bg-count{display:none!important}
.bg-peek .bg-dots{display:none!important}
.bg-peek+.bg-thumbs{gap:6px;padding:10px 16px 0}
.bg-peek+.bg-thumbs .bg-thumb{width:44px;height:56px}
.bg-hint{display:block;padding:8px 16px 12px;font-size:12px;color:#6b6b6b;letter-spacing:.02em}
.bg-hint b{color:#1a1a1a;font-weight:700}
}
@media(max-width:900px){.bg-thumbs.bg-desktop{display:none}}
@media(min-width:901px){.bg-dots{display:none}}
`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  // Small version of a Cloudinary photo for the thumbnails.
  function thumbUrl(u) {
    return String(u || '').replace(/\/image\/upload\/f_auto,q_auto,w_\d+\//, '/image/upload/f_auto,q_auto,w_160/');
  }

  const arrow = d => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="${d}"/></svg>`;

  function create(box, opts) {
    opts = opts || {};
    box.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'bg-wrap' + (opts.peek ? ' bg-peek' : '');
    const track = document.createElement('div');
    track.className = 'bg-track';
    const prev = document.createElement('button');
    prev.type = 'button'; prev.className = 'bg-arrow bg-prev'; prev.setAttribute('aria-label', 'Previous photo');
    prev.innerHTML = arrow('15 18 9 12 15 6');
    const next = document.createElement('button');
    next.type = 'button'; next.className = 'bg-arrow bg-next'; next.setAttribute('aria-label', 'Next photo');
    next.innerHTML = arrow('9 18 15 12 9 6');
    const count = document.createElement('div');
    count.className = 'bg-count';
    const dots = document.createElement('div');
    dots.className = 'bg-dots';
    wrap.append(track, prev, next, count, dots);
    box.appendChild(wrap);

    let thumbs = null;
    if (opts.thumbsBox || opts.thumbs) {
      thumbs = opts.thumbsBox || document.createElement('div');
      thumbs.classList.add('bg-thumbs');
      if (opts.thumbs === 'desktop') thumbs.classList.add('bg-desktop');
      if (!opts.thumbsBox) box.appendChild(thumbs);
    }
    // Phone pop-ups: a short line under the small photos, e.g. "Photo 1 of 12 · swipe for more".
    let hint = null;
    if (opts.peek) {
      hint = document.createElement('div');
      hint.className = 'bg-hint';
      box.appendChild(hint);
    }

    let urls = [];
    let current = 0;

    // Where slide i sits in the scrolling strip (works for full-width slides
    // and for the narrower phone slides that let the next photo peek in).
    function slideLeft(i) {
      const s = track.children[i], first = track.children[0];
      return s && first ? s.offsetLeft - first.offsetLeft : 0;
    }
    function nearest() {
      const x = track.scrollLeft;
      if (x >= track.scrollWidth - track.clientWidth - 2) return urls.length - 1;
      let best = 0;
      for (let k = 1; k < urls.length; k++) {
        if (Math.abs(slideLeft(k) - x) < Math.abs(slideLeft(best) - x)) best = k;
      }
      return best;
    }

    function mark(i) {
      current = i;
      count.textContent = (i + 1) + ' / ' + urls.length;
      if (hint) hint.innerHTML = '<b>Photo ' + (i + 1) + ' of ' + urls.length + '</b>' + (i < urls.length - 1 ? ' · swipe for more' : '');
      dots.querySelectorAll('.bg-dot').forEach((d, k) => d.classList.toggle('on', k === i));
      if (thumbs) {
        thumbs.querySelectorAll('.bg-thumb').forEach((t, k) => t.classList.toggle('on', k === i));
        const on = thumbs.children[i];
        if (on && thumbs.scrollWidth > thumbs.clientWidth) {
          thumbs.scrollTo({ left: on.offsetLeft - thumbs.clientWidth / 2 + on.clientWidth / 2, behavior: 'smooth' });
        }
      }
      prev.disabled = i === 0;
      next.disabled = i >= urls.length - 1;
    }

    function go(i, instant) {
      i = Math.max(0, Math.min(urls.length - 1, i));
      track.scrollTo({ left: slideLeft(i), behavior: instant ? 'auto' : 'smooth' });
      mark(i);
    }

    let t = null;
    track.addEventListener('scroll', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const i = nearest();
        if (i !== current) mark(i);
      }, 60);
    }, { passive: true });
    prev.addEventListener('click', e => { e.stopPropagation(); go(current - 1); });
    next.addEventListener('click', e => { e.stopPropagation(); go(current + 1); });

    function makeImg(src, i) {
      const img = document.createElement('img');
      if (opts.imgClass) img.className = opts.imgClass;
      img.alt = (opts.alt || '') + (i ? ' — photo ' + (i + 1) : '');
      img.draggable = false;
      if (i > 1) img.loading = 'lazy';
      img.src = src;
      return img;
    }

    function set(list, alt) {
      if (alt !== undefined) opts.alt = alt;
      urls = (list || []).filter(Boolean);
      track.innerHTML = '';
      dots.innerHTML = '';
      if (thumbs) thumbs.innerHTML = '';
      urls.forEach((u, i) => {
        const s = document.createElement('div');
        s.className = 'bg-slide';
        s.appendChild(makeImg(u, i));
        track.appendChild(s);
        if (urls.length <= 12) {
          const d = document.createElement('span');
          d.className = 'bg-dot';
          dots.appendChild(d);
        }
        if (thumbs) {
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'bg-thumb'; b.setAttribute('aria-label', 'Show photo ' + (i + 1));
          const ti = document.createElement('img');
          ti.src = thumbUrl(u); ti.alt = ''; ti.loading = 'lazy';
          b.appendChild(ti);
          b.addEventListener('click', e => { e.stopPropagation(); go(i); });
          thumbs.appendChild(b);
        }
      });
      const many = urls.length > 1;
      count.style.display = many && (opts.peek || urls.length > 12) ? '' : 'none';
      if (hint) hint.style.display = many ? '' : 'none';
      dots.style.display = many && urls.length <= 12 ? '' : 'none';
      prev.style.display = next.style.display = many ? '' : 'none';
      if (thumbs) thumbs.style.display = many ? '' : 'none';
      track.scrollLeft = 0;
      mark(0);
      // The pop-up may still be opening (zero width); settle on photo 1 once it has a size.
      requestAnimationFrame(() => { track.scrollLeft = 0; });
    }

    function setFirst(src) {
      if (!src || !urls.length) { go(0); return; }
      urls[0] = src;
      const img = track.querySelector('.bg-slide img');
      if (img) img.src = src;
      const ti = thumbs && thumbs.querySelector('.bg-thumb img');
      if (ti) ti.src = thumbUrl(src);
      go(0);
    }

    return { set, setFirst, go, get length() { return urls.length; } };
  }

  // First photo (chosen colour, else the main photo) followed by the shared
  // extra photos, without repeats.
  function photoList(first, gallery) {
    const out = [];
    [first].concat(Array.isArray(gallery) ? gallery : []).forEach(u => {
      if (typeof u === 'string' && u && !out.includes(u)) out.push(u);
    });
    return out;
  }

  window.BGallery = { create, photoList };
})();
