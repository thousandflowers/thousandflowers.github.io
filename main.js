/* main.js: the page around the sketches.
   The sketches in sketches/*.js are the 2025 originals. Everything a standalone
   canvas did not have to worry about lives here: size from the container,
   resize, pausing what is off-screen, and reading the line for you when you
   have not touched anything for three seconds. */

(function () {
  'use strict';

  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COARSE  = window.matchMedia('(hover: none)').matches;
  var IDLE_MS = 3000;       // no pointer for this long and the page reads to you
  var SWEEP_S = 7.5;        // seconds for one automatic pass across the line

  function mount(fig) {
    var name  = fig.getAttribute('data-sketch');
    var def   = window.RTME && window.RTME[name];
    var stage = fig.querySelector('.stage');
    if (!def || !stage || typeof p5 !== 'function') return;

    // data-static marks a sketch used as a picture: composed, drawn once, inert.
    var isStatic = fig.hasAttribute('data-static');
    // A sketch lying in a card sits under the card's link, so it cannot hear the
    // pointer itself: the card listens for it, and the card says when it runs.
    var host     = fig.closest('[data-sketch-host]');
    var still    = REDUCED || isStatic;

    var st = { x: 0, y: 0, last: -1e9, t: 0 };

    var ctx = {
      w: function () { return Math.max(1, Math.round(stage.clientWidth)); },
      h: function () { return Math.max(1, Math.round(stage.clientHeight)); },
      reduced: still,
      path: null,
      // The pointer, or (after IDLE_MS with no pointer) the automatic reader
      // walking the path the sketch handed us during layout.
      pointer: function (p) {
        if (performance.now() - st.last < IDLE_MS) return { x: st.x, y: st.y };
        st.t += 1 / (SWEEP_S * 60);
        var u = st.t % 1;
        return ctx.path ? ctx.path(u) : { x: u * p.width, y: p.height / 2 };
      }
    };

    var inst = new p5(function (p) { def.build(p, ctx); }, stage);
    fig.sketchInstance = inst;   // so the page can pause a sketch nobody is watching

    if (!still && def.interactive) {
      var note = function (e) {
        var r = stage.getBoundingClientRect();
        st.x = e.clientX - r.left;
        st.y = e.clientY - r.top;
        st.last = performance.now();
      };
      var ears = host || stage;
      ears.addEventListener('pointermove', note, { passive: true });
      ears.addEventListener('pointerdown', note, { passive: true });
      ears.addEventListener('pointerleave', function () { st.last = -1e9; }, { passive: true });
    }

    // Five canvases on one page is four too many to run at once. A backdrop
    // sketch is excluded: a fixed layer never stops intersecting, so the
    // observer would immediately undo the pause that hover is meant to control.
    if (!still && 'IntersectionObserver' in window && !fig.closest('.backdrop') && !host) {
      new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) inst.loop(); else inst.noLoop();
        }
      }, { rootMargin: '120px' }).observe(fig);
    }

    if ('ResizeObserver' in window) {
      var raf = 0, first = true;
      new ResizeObserver(function () {
        if (first) { first = false; return; }   // fires once on observe; setup just ran
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () {
          if (typeof inst.relayout === 'function') inst.relayout();
        });
      }).observe(stage);
    }

    var hint = fig.querySelector('.hint');
    if (hint && !isStatic) {
      if (REDUCED) {
        hint.textContent = 'Motion is off in your system settings, shown composed.';
      } else if (def.interactive && COARSE) {
        // keep whose page it is: "Silvia. Move the pointer…" becomes "Silvia. Touch and drag."
        var who = (hint.textContent.match(/^([A-Z][a-z]+)\. /) || [])[1];
        hint.textContent = who ? who + '. Touch and drag.' : 'Touch and drag';
      }
    }

    if (host) fig.dispatchEvent(new CustomEvent('sketchready', { bubbles: true }));
  }

  /* p5 is 200KB, and most visits never see a sketch draw a single frame: the
     home paints one only behind a hovered phrase, and a page can be read to the
     end without the band ever coming into view. On a touch screen the backdrop
     never fires at all, so the whole library was being carried for nothing. It
     is fetched now at the moment something is about to need it. */

  var P5_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/p5.js/1.4.0/p5.min.js';
  var P5_SHA = 'sha384-DNa3EMEwCbXdWesI58M+KapvoPndaEq/H61SjvIbqhxlLG0vGzqAF3htFLNBL+Z2';
  var P5_WAIT = null;   // callbacks queued while the script is in flight

  function needP5(done) {
    if (typeof p5 === 'function') return done();
    if (P5_WAIT) return P5_WAIT.push(done);
    P5_WAIT = [done];

    var s = document.createElement('script');
    s.src = P5_SRC;
    s.integrity = P5_SHA;
    s.crossOrigin = 'anonymous';
    s.referrerPolicy = 'no-referrer';
    s.onload = function () {
      var queue = P5_WAIT; P5_WAIT = [];
      for (var i = 0; i < queue.length; i++) queue[i]();
    };
    s.onerror = function () {
      // The page stays readable without it - every sketch is an ornament on
      // text that is already there - but a silent blank is worth a word.
      P5_WAIT = [];
      if (window.console) console.warn('p5 did not load; the sketches stay still.');
    };
    document.head.appendChild(s);
  }

  // A sketch standing in the page is armed by coming near the window. A
  // backdrop sketch is never in the window at all - it is a fixed layer behind
  // the text - so it waits instead for the hover that asks for it, in wire().
  function arm(fig) {
    if (fig.closest('.backdrop')) return;
    var load = function () { needP5(function () { mount(fig); }); };
    if (!('IntersectionObserver' in window)) return load();

    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      load();
    }, { rootMargin: '400px' });
    io.observe(fig);
  }

  // The three pictures set in the headline belong to the hover: on a touch
  // screen the CSS hides them, but the browser fetched them all the same, so a
  // phone paid for three pictures it was never shown. They carry their address
  // in data-src and only a pointing device asks for it.
  function inlineThumbs() {
    if (COARSE) return;
    var thumbs = document.querySelectorAll('.thumb[data-src]');
    for (var i = 0; i < thumbs.length; i++) {
      thumbs[i].src = thumbs[i].getAttribute('data-src');
    }
  }

  function start() {
    var figs = document.querySelectorAll('[data-sketch]');
    for (var i = 0; i < figs.length; i++) arm(figs[i]);
    inlineThumbs();
    backdrops();
  }

  // Each phrase wears a different piece of its project every time it is
  // pointed at. Nothing is fetched on load: the picture arrives on the hover
  // that asks for it, and the sketch runs only while it is being looked at.
  function backdrops() {
    var links = document.querySelectorAll('a[data-bd]');
    for (var i = 0; i < links.length; i++) wire(links[i]);
    // Warming is for the hover that is coming. On a touch screen no hover is
    // ever coming - the phrases are plain links there and the work is shown by
    // the cards instead - so a phone was quietly pulling half a megabyte of
    // other projects' photographs it had no way to display.
    if (!COARSE) idle(warm);
  }

  function idle(fn) {
    if (window.requestIdleCallback) window.requestIdleCallback(fn, { timeout: 3000 });
    else setTimeout(fn, 1200);
  }

  // The first hover used to land on an empty panel while the project page was
  // being read and the first picture decoded. So the pools are warmed once the
  // page has gone quiet, one word at a time, and each keeps a first picture
  // ready. Still nothing at load: this waits for an idle moment.
  function warm() {
    var links = document.querySelectorAll('a[data-bd]');
    var i = 0;
    (function next() {
      if (i >= links.length) return;
      var link = links[i++];
      poolFor(link, function (list) {
        var panel = document.querySelector('.bd-' + link.getAttribute('data-bd'));
        if (panel && !panel.hasAttribute('data-sketch') && list && list.length) {
          show(panel, list, null, function () { idle(next); });
        } else {
          idle(next);
        }
      });
    })();
  }

  // What a phrase can wear is read from the project page it points at, at the
  // moment it is first hovered. Nothing is compiled into this page: add a
  // photograph to a project and it is already in the rotation, remove one and
  // it is already gone. Reading Through My Eyes has no photographs - it is the
  // sketches - so there the pool is the sketch registry itself, which is filled
  // by whichever sketches/*.js this page loads.
  var POOLS = {};
  var SERIES = {};                // href -> the page's sets, each one a list of src
  var SIZE = {};                  // src -> width / height, as the page declares it

  // A project page is not one heap of pictures: it is a few sets, each its own
  // series. Kept apart here so the wall can show one series on its own as well
  // as the whole page.
  function sets(doc, keep) {
    var out = [], galleries = doc.querySelectorAll('.gallery');
    for (var i = 0; i < galleries.length; i++) {
      var imgs = galleries[i].querySelectorAll('img[src]'), one = [];
      for (var j = 0; j < imgs.length; j++) {
        var src = imgs[j].getAttribute('src');
        if (src && keep[src]) one.push(src);
      }
      if (one.length >= LEAST_FOR_MOSAIC) out.push(one);
    }
    return out;
  }

  function poolFor(link, ready) {
    var href = link.getAttribute('href');
    if (POOLS[href]) return ready(POOLS[href]);

    if (link.getAttribute('data-bd') === 'reading') {
      var names = [];
      for (var k in window.RTME) {
        if (window.RTME[k] && typeof window.RTME[k].build === 'function') names.push(k);
      }
      POOLS[href] = names.sort();
      return ready(POOLS[href]);
    }

    fetch(href, { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var seen = {}, out = [];
        var imgs = doc.querySelectorAll('img[src]');
        for (var i = 0; i < imgs.length; i++) {
          var src = imgs[i].getAttribute('src');
          // a thumbnail stretched over the whole window is a smear, so anything
          // the page itself declares as small stays out of the rotation
          var w = parseInt(imgs[i].getAttribute('width') || '0', 10);
          var h = parseInt(imgs[i].getAttribute('height') || '0', 10);
          if (!src || seen[src] || (w && w < 500)) continue;
          // the project page already declares the shape of every picture, so
          // the mosaic can be decided on the whole set without fetching a byte
          if (w && h) SIZE[src] = w / h;
          seen[src] = 1; out.push(src);
        }
        POOLS[href] = out.length ? out : fallback(link);
        SERIES[href] = sets(doc, seen);
        ready(POOLS[href]);
      })
      .catch(function () { POOLS[href] = fallback(link); ready(POOLS[href]); });
  }

  // A page opened straight from the disk cannot read its neighbours - the
  // browser refuses the fetch on file:// - and a project page may also carry no
  // picture worth the whole window. The phrase still wears something: the
  // thumbnail it is already showing inline.
  function fallback(link) {
    var out = [], imgs = link.querySelectorAll('img[src]');
    for (var i = 0; i < imgs.length; i++) out.push(imgs[i].getAttribute('src'));
    return out;
  }

  // Which of the two inks can actually be read on this picture?
  //
  // An average is the wrong question: a dark alley with a bright wall in the
  // middle averages to something no pixel on the page is, and the sentence ends
  // up half unreadable either way. So both candidates are scored against the
  // pixels the words really sit on, with the WCAG contrast ratio, and the one
  // that leaves less of the sentence unreadable wins.

  var INK_L   = srgbL(0x1A, 0x18, 0x15);
  var IVORY_L = srgbL(0xF4, 0xF4, 0xF4);
  var READABLE = 4.5;             // WCAG AA for body text; large type is easier

  function channel(c) {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function srgbL(r, g, b) {
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  }

  function ratio(a, b) {
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  // object-fit: cover crops the source; this is the piece of the file that ends
  // up under the given rectangle of the page, for a given object-position.
  function coverSource(iw, ih, vw, vh, rect, px, py) {
    var scale = Math.max(vw / iw, vh / ih);
    var offX = (vw - iw * scale) * px, offY = (vh - ih * scale) * py;
    var sx = (rect.left - offX) / scale, sy = (rect.top - offY) / scale;
    var sw = rect.width / scale, sh = rect.height / scale;
    sx = Math.max(0, Math.min(iw - 1, sx));
    sy = Math.max(0, Math.min(ih - 1, sy));
    return { x: sx, y: sy, w: Math.max(1, Math.min(iw - sx, sw)), h: Math.max(1, Math.min(ih - sy, sh)) };
  }

  var scratch = null;
  function sample(source, iw, ih, rect, px, py) {
    if (!iw || !ih || !rect || !rect.width) return null;
    if (!scratch) {
      scratch = document.createElement('canvas');
      scratch.width = 32; scratch.height = 16;
    }
    var g = scratch.getContext('2d', { willReadFrequently: true });
    var src = coverSource(iw, ih, window.innerWidth, window.innerHeight, rect, px, py);
    try {
      g.clearRect(0, 0, 32, 16);
      g.drawImage(source, src.x, src.y, src.w, src.h, 0, 0, 32, 16);
      return g.getImageData(0, 0, 32, 16).data;
    } catch (e) {
      return null;                // unreadable canvas: leave the ink alone
    }
  }

  // The best of the two inks on this backdrop, and how much of the sentence it
  // still loses. Some pictures - a crowd cut out on white paper - are hostile
  // to any single colour: dark where one fails and white where the other does.
  // Those are not a colour problem, they are the wrong picture, and the caller
  // draws again rather than printing something nobody can read.
  var TOO_MUCH_LOST = 0.28;       // share of the sampled area the winner may lose

  // The third answer. When neither ink carries the sentence the caller draws
  // again, but a pool runs out of pictures and something has to be printed
  // anyway. Then a veil of black at this strength goes over the picture and
  // under the words: it darkens the whole ground by the same amount, enough to
  // hand ivory the win outright, and the photograph still reads through it.
  // Compositing black at alpha a leaves each channel at (1 - a) of itself.
  var VEIL = 0.3;

  function judge(source, iw, ih, rect, px, py) {
    var d = sample(source, iw, ih, rect, px, py);
    if (!d) return null;
    var inkFails = 0, ivoryFails = 0, veiledFails = 0;
    var inkSum = 0, ivorySum = 0, n = d.length / 4;
    var sum = 0, sq = 0;
    for (var i = 0; i < d.length; i += 4) {
      var L = srgbL(d[i], d[i + 1], d[i + 2]);
      var ri = ratio(INK_L, L), rv = ratio(IVORY_L, L);
      if (ri < READABLE) inkFails++;
      if (rv < READABLE) ivoryFails++;
      // the same pixel once the veil is over it, measured rather than assumed
      var Lv = srgbL(d[i] * (1 - VEIL), d[i + 1] * (1 - VEIL), d[i + 2] * (1 - VEIL));
      if (ratio(IVORY_L, Lv) < READABLE) veiledFails++;
      inkSum += ri; ivorySum += rv;
      sum += L; sq += L * L;
    }
    var ivoryWins = inkFails === ivoryFails ? ivorySum > inkSum : ivoryFails < inkFails;
    var lost = (ivoryWins ? ivoryFails : inkFails) / n;
    var usable = lost <= TOO_MUCH_LOST;
    // enough contrast is not the same as a quiet ground: a table of code sits
    // at one brightness and still shreds the sentence drawn across it
    var busy = Math.sqrt(Math.max(0, sq / n - (sum / n) * (sum / n)));

    // neither: the winner still loses too much, so the panel is veiled, and on
    // a veiled ground the ink is ivory whatever won on the bare picture
    return {
      ivory: usable ? ivoryWins : true,
      veil: !usable,
      lost: usable ? lost : veiledFails / n,
      bare: lost,
      usable: usable,
      busy: busy
    };
  }

  /* ---- a set shown as a set ------------------------------------------------
     A page scan is a portrait shape. Blown up to fill a landscape window it
     stops being a page and becomes a detail of its own margin, which is why
     the paper backdrop looked like fragments floating on white. So a pool of
     upright pictures is tiled instead: as many of them as fit, each at close
     to its own proportion.
     ponytail: twelve tiles, not the whole pool - the pages are ~350KB each and
     the whole set is 10MB. Raise TILES if the files ever get smaller. */

  var TILES = 26;   // ceiling on one hover: the sets are tens of megabytes
  var EVERY_SINGLE = 3;           // one hover in three is a single picture
  var LEAST_FOR_MOSAIC = 4;       // three pictures are a set, not a mosaic
  var SHAPES = {};                // href -> { mode, aspect }

  // The draw is tied to the hover, not to the visit: reloading the page and
  // pointing at the same phrase gives the same wall, pointing at it again gives
  // the next one. So the order comes from a counted seed rather than from
  // Math.random, which would reshuffle on every load.
  var DRAWS = {};

  function seeded(seed) {         // mulberry32: small, and enough for a shuffle
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function shuffled(list, seed) {
    var rand = seeded(seed), a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1)), t = a[i];
      a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function turnOf(key) {
    DRAWS[key] = (DRAWS[key] || 0) + 1;
    return DRAWS[key];
  }

  function seedOf(key, turn) {
    var h = turn;
    for (var i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
    return h;
  }

  // Is this pool upright? Measured on the first few files, once per project.
  function shape(link, list, done) {
    var href = link.getAttribute('href');
    if (SHAPES[href]) return done(SHAPES[href]);

    var known = list.filter(function (src) { return SIZE[src]; });
    if (known.length >= LEAST_FOR_MOSAIC) {
      var up = known.filter(function (src) { return SIZE[src] < 1; });
      SHAPES[href] = verdictShape(list, up.length, known.length,
        up.length ? up.reduce(function (t, src) { return t + SIZE[src]; }, 0) / up.length : 1.5);
      return done(SHAPES[href]);
    }

    var probe = list.slice(0, 3), left = probe.length, seen = 0, tall = 0, sum = 0;
    if (!left) return done({ mode: 'single', aspect: 1.5 });

    probe.forEach(function (src) {
      var im = new Image();
      im.onload = im.onerror = function () {
        if (im.naturalWidth && im.naturalHeight) {
          seen++; sum += im.naturalWidth / im.naturalHeight;
          if (im.naturalHeight > im.naturalWidth) tall++;
        }
        if (--left === 0) {
          SHAPES[href] = verdictShape(list, tall, seen, seen ? sum / seen : 1.5);
          done(SHAPES[href]);
        }
      };
      im.src = src;
    });
  }

  // Upright enough, and enough of them, to be worth tiling.
  function verdictShape(list, tall, seen, aspect) {
    var mosaic = seen && tall >= LEAST_FOR_MOSAIC && tall > seen / 2;
    return { mode: mosaic ? 'mosaic' : 'single', aspect: aspect };
  }

  /* Justified rows, the way the galleries on the project pages are laid out:
     every picture keeps its own proportion and a row of them shares one height,
     so a row fills the width exactly and nothing is cropped and nothing is left
     as a gap. The band decides how many rows, the row decides how many
     pictures. */

  var GAP = 12;                   // air between pictures: fewer, larger, calmer
  var ROW_MIN = 130;              // below this a picture is a stamp, not a picture

  // How many rows the window wants. With rows of even weight each one ends up
  // about width/(S/R) tall, so R rows stack to width*R*R/S; setting that equal
  // to the height of the window gives the count directly.
  function rowCount(rs, width, height) {
    var total = rs.reduce(function (t, r) { return t + r; }, 0);
    return Math.max(1, Math.round(Math.sqrt(height * total / width)));
  }

  // Deal the pictures into rows of roughly equal total width, so no row ends up
  // holding two pictures and blowing them up to fill the line. Greedy with one
  // step of lookahead - the same deal justify.js does for the galleries.
  function deal(rs, rows) {
    var total = rs.reduce(function (t, r) { return t + r; }, 0);
    var target = total / rows;
    var out = [], line = [], sum = 0;
    for (var i = 0; i < rs.length; i++) {
      var left = rs.length - i - 1, need = rows - out.length - 1;
      line.push(i); sum += rs[i];
      if (need > 0 && left >= need &&
          Math.abs(sum - target) <= Math.abs(sum + (rs[i + 1] || 0) - target)) {
        out.push(line); line = []; sum = 0;
      }
    }
    if (line.length) out.push(line);
    return out;
  }

  // One layout: these pictures, dealt into this many rows, each row filling the
  // width. Nothing is scaled and nothing is cropped, so the height is whatever
  // the pictures make it.
  function layRows(pool, rows, width) {
    var rs = pool.map(function (src) { return SIZE[src] || 1; });
    var out = [], total = 0;
    deal(rs, rows).forEach(function (line) {
      var sum = 0;
      line.forEach(function (i) { sum += rs[i]; });
      var h = (width - GAP * (line.length - 1)) / sum;
      out.push({
        h: h,
        items: line.map(function (i) { return { src: pool[i], r: rs[i], w: rs[i] * h }; })
      });
      total += h + GAP;
    });
    return { rows: out, height: Math.max(0, total - GAP) };
  }

  // The wall that comes closest to filling the window without ever passing its
  // edges. Two knobs, both discrete: how many rows, and how many pictures. More
  // rows makes the wall taller, more pictures in the same rows makes it shorter.
  // Nothing is ever scaled up to reach an edge - that is what used to cut the
  // pictures at the sides.
  var MOST_ROWS = 12;
  var SHIFTS = 6;                 // how many different starting points to try
  var SPARE = 16;                 // extra overshoot worth paying for more pictures
  var NEAR_FULL = 130;            // a wall this close to the edge counts as full

  function justify(pool, width, height) {
    var fits = [];

    // Which pictures, as well as how many: starting a few pictures further into
    // the shuffled pool changes the proportions on the wall, and with it the
    // height it lands on. More candidates, closer fit, less taken off the edges.
    for (var from = 0; from < SHIFTS && from < pool.length - LEAST_FOR_MOSAIC; from++) {
      var deck = pool.slice(from).concat(pool.slice(0, from));
      for (var rows = 1; rows <= MOST_ROWS && rows <= deck.length; rows++) {
        // fewer pictures makes this row count taller, so walk down from the full
        // pool and keep every layout on the way
        for (var n = deck.length; n >= Math.max(rows, LEAST_FOR_MOSAIC); n--) {
          var lay = layRows(deck.slice(0, n), rows, width);
          if (lay.rows.length !== rows) continue;
          fits.push(lay);
          if (lay.height > height) break;                // taller still from here on
        }
      }
    }
    if (!fits.length) return layRows(pool.slice(0, LEAST_FOR_MOSAIC), 1, width);

    // The space between the pictures is one number and stays that number, and
    // the wall has no margin, so the height has to be met by the pictures
    // themselves. Nothing lands on it exactly: the wall that overshoots by the
    // least is taken and centred, which spends the difference as a few pixels
    // off the top and bottom rows rather than as a band of paper or a stretched
    // picture. Under a wall too short to reach the edges at all, the fullest.
    var over = fits.filter(function (l) { return l.height >= height; });
    if (over.length) {
      var tight = over.reduce(function (a, b) { return b.height < a.height ? b : a; });
      var close = over.filter(function (l) { return l.height <= tight.height + SPARE; });
      return close.reduce(function (a, b) { return count(b) > count(a) ? b : a; });
    }
    var tallest = fits.reduce(function (a, b) { return b.height > a.height ? b : a; });
    var full = fits.filter(function (l) { return l.height >= tallest.height - NEAR_FULL; });
    return full.reduce(function (a, b) { return count(b) > count(a) ? b : a; });
  }

  function count(lay) {
    return lay.rows.reduce(function (t, r) { return t + r.items.length; }, 0);
  }

  // The mosaic takes the whole window - a wall of the project, in random order,
  // every picture whole. The sentence lies on top of it, so the ink is measured
  // against the wall that was actually built.
  function mosaic(panel, list, aspect, seed, done) {
    clear(panel);                 // a new draw every time the wall goes up

    var pool = shuffled(list.filter(function (src) { return SIZE[src]; }), seed);
    if (pool.length < LEAST_FOR_MOSAIC) return done(false);
    pool = pool.slice(0, TILES);

    var vw = window.innerWidth, vh = window.innerHeight;

    // How many pictures the window holds. Rows of even weight come out about
    // width/(S/R) tall, so R rows stack to width*R*R/S: the wall fills the
    // height when the pictures on it add up to width*R*R/height. Pictures are
    // taken until they do - never scaled past the edges, because a wall of
    // half-cropped pictures is not a wall of pictures.
    var lay = justify(pool, vw, vh);
    if (!lay.rows.length) return done(false);   // nothing fits: one picture instead

    var box = document.createElement('div');
    box.className = 'tiles';

    var left = 0;

    lay.rows.forEach(function (row) {
      var line = document.createElement('div');
      line.className = 'tiles-row';
      row.items.forEach(function (it) {
        var im = new Image();
        im.alt = '';
        im.decoding = 'async';
        im.style.width = it.w + 'px';
        im.style.height = row.h + 'px';
        left++;
        im.onload = im.onerror = function () { if (--left === 0) settle(); };
        im.src = it.src;
        it.node = im;
        line.appendChild(im);
      });
      box.appendChild(line);
    });

    panel.appendChild(box);
    panel.tiles = [box];
    panel.classList.add('tiled', 'ready');
    done(true, panel.verdict);    // show it now; the ink follows once it is read

    function settle() {
      panel.verdict = compose(lay, vw, vh);
      done(true, panel.verdict);
    }
  }

  // The wall drawn small, so the sentence lying on it can be given whichever of
  // the two inks survives it. The pictures are never moved for the words.
  function compose(lay, vw, vh) {
    var cw = 320, ch = Math.max(1, Math.round(320 * vh / vw)), k = cw / vw;
    var cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    var g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#F4F4F4';
    g.fillRect(0, 0, cw, ch);
    var y = Math.max(0, (vh - lay.height) / 2) * k;
    lay.rows.forEach(function (row) {
      var x = 0;
      row.items.forEach(function (it) {
        try { g.drawImage(it.node, x, y, it.w * k, row.h * k); } catch (e) { /* skip */ }
        x += (it.w + GAP) * k;
      });
      y += (row.h + GAP) * k;
    });
    var block = document.querySelector('.intro-block');
    return block ? judge(cv, cw, ch, block.getBoundingClientRect(), 0.5, 0.5) : null;
  }

  function clear(panel) {
    if (!panel.tiles) return;
    for (var i = 0; i < panel.tiles.length; i++) panel.removeChild(panel.tiles[i]);
    panel.tiles = null;
    panel.verdict = null;
    panel.classList.remove('tiled', 'ready');
  }

  // The layout is measured against the window, so a resize throws the mosaic
  // away too; the next hover lays a new one out, in a new order.
  window.addEventListener('resize', function () {
    var panels = document.querySelectorAll('.bd.tiled');
    for (var i = 0; i < panels.length; i++) clear(panels[i]);
  }, { passive: true });

  function tone(dark, veil) {
    clearTimeout(GRACE);
    document.body.classList.toggle('bd-dark', !!dark);
    document.body.classList.toggle('bd-veiled', !!veil);
  }

  // Between two phrases the pointer crosses the comma, and for those few frames
  // no word is hovered: the picture fell away and the ink snapped back, so a
  // sweep along the sentence flashed the page white at every gap. The picture
  // is held for a moment instead (the CSS fade carries the same delay), and the
  // hold is dropped the instant the next phrase takes over.
  var GRACE = null;
  var HOLD_MS = 180;

  // A fresh pick, and never the one just shown: repeating on the next hover
  // reads as a broken shuffle even when the draw was honest.
  function nextFrom(list, last, skip) {
    if (!list || !list.length) return null;
    var open = list.filter(function (x) { return !skip || skip.indexOf(x) < 0; });
    if (!open.length) return null;
    if (open.length === 1) return open[0];
    var pick;
    do { pick = open[Math.floor(Math.random() * open.length)]; } while (pick === last);
    return pick;
  }

  function wire(link) {
    var kind  = link.getAttribute('data-bd');
    var panel = document.querySelector('.bd-' + kind);
    if (!panel) return;

    var list = null;
    var isSketch = panel.hasAttribute('data-sketch');
    var last = isSketch ? panel.getAttribute('data-sketch') : null;
    var inside = false;

    if (panel.sketchInstance) panel.sketchInstance.noLoop();

    link.addEventListener('pointerenter', function () {
      inside = true;
      clearTimeout(GRACE);        // the next phrase cancels the hold of the last
      if (!list) return poolFor(link, function (found) {
        list = found;
        if (inside) enter();      // the pointer may have moved on while it loaded
      });
      enter();
    }, { passive: true });

    function enter() {
      var pick = nextFrom(list, last);
      if (!pick) return;
      if (isSketch) last = pick;

      if (isSketch) {
        needP5(function () {
          if (!inside) return;   // the pointer moved on while p5 was in flight
          remount(panel, pick);
          panel.classList.add('ready');
          if (panel.sketchInstance) panel.sketchInstance.loop();
        });
        // No measuring here: a p5 canvas comes back empty when it is read into
        // another canvas, so the sample would be of nothing at all. It does not
        // need measuring anyway - every sketch in sketches/ opens on a near
        // white ground, so the ink is always the readable one.
        tone(false);
        return;
      }

      if (!panel.querySelector('img')) return;
      shape(link, list, function (how) {
        if (!inside) return;
        function single(from) {
          clear(panel);           // whatever wall was up comes down first
          show(panel, from || list, last, function (chosen, v) {
            if (!chosen || !inside) return;
            last = chosen;
            tone(v && v.ivory, v && v.veil);
          });
        }
        if (how.mode !== 'mosaic') return single();

        var key = panel.classList[1];         // bd-raccoon, bd-reading, ...
        var turn = turnOf(key), seed = seedOf(key, turn);

        // Every third time the wall gives way to one picture across the whole
        // window. Only a wide file can carry that: an upright one blown up to
        // fill a landscape window becomes a detail of itself.
        if (turn % EVERY_SINGLE === 0) {
          var wide = list.filter(function (src) { return SIZE[src] > 1; });
          if (wide.length) return single(shuffled(wide, seed).slice(0, 1));
        }

        // and the walls alternate too: the whole page one time, a single series
        // on its own the next
        var wall = list;
        var series = SERIES[link.getAttribute('href')] || [];
        if (turn % EVERY_SINGLE === 2 && series.length) {
          wall = shuffled(series, seed)[0];
        }

        mosaic(panel, wall, how.aspect, seed, function (built, v) {
          if (!inside) return;
          if (built) tone(v && v.ivory, v && v.veil);
          else single();
        });
      });
    }

    link.addEventListener('pointerleave', function () {
      inside = false;
      clearTimeout(GRACE);
      GRACE = setTimeout(function () {
        tone(false);              // the ink comes back once the picture is really gone
        if (panel.sketchInstance) panel.sketchInstance.noLoop();
      }, HOLD_MS);
    }, { passive: true });
  }

  // Measured fresh every time: the answer depends on the window, because the
  // position of the sentence moves with it. The picture itself is always
  // centred - a single picture across the whole window is framed on its middle,
  // not slid around to suit the words.
  function read(source, w, h) {
    var block = document.querySelector('.intro-block');
    return block ? judge(source, w, h, block.getBoundingClientRect(), 0.5, 0.5) : null;
  }

  // Draw again until the picture can carry the sentence, then stop and keep the
  // least bad one. Every candidate is weighed on a detached image, never on the
  // one being looked at: putting each try on screen made the backdrop flick
  // through three rejects before settling. Verdicts are remembered per window
  // size, so a pool prunes itself as the visitor keeps hovering.
  var TRIES = 4;
  var VERDICTS = {};

  function verdictKey(src) {
    return src + '@' + Math.round(window.innerWidth / 40) + 'x' + Math.round(window.innerHeight / 40);
  }

  function weigh(src, done) {
    var known = VERDICTS[verdictKey(src)];
    if (known) return done(known);
    var probe = new Image();
    probe.onload = function () {
      var v = read(probe, probe.naturalWidth, probe.naturalHeight);
      if (v) VERDICTS[verdictKey(src)] = v;
      done(v);
    };
    probe.onerror = function () { done(null); };
    probe.src = src;
  }

  function show(panel, all, last, done) {
    var img = panel.querySelector('img');
    var tried = [], best = null, bestPick = null;

    // anything already judged unreadable at this window size is out of the draw,
    // so a pool improves as it is used instead of offering the same dud again
    var list = all.filter(function (src) {
      var v = VERDICTS[verdictKey(src)];
      return !v || v.usable;
    });
    if (!list.length) list = all;

    function attempt(i) {
      var pick = nextFrom(list, tried.length ? tried[tried.length - 1] : last, tried);
      if (!pick) return finish();
      tried.push(pick);
      weigh(pick, function (v) {
        if (v && (!best || v.lost < best.lost)) { best = v; bestPick = pick; }
        if (!bestPick) bestPick = pick;
        if (!v || v.usable || i + 1 >= TRIES) return finish();
        attempt(i + 1);
      });
    }

    function finish() {
      if (!bestPick) return done(null, null);
      if (img.getAttribute('src') !== bestPick) img.src = bestPick;
      img.style.objectPosition = '50% 50%';   // centred, always
      panel.classList.add('ready');   // only now is there anything worth showing
      done(bestPick, best);
    }

    attempt(0);
  }


  function remount(fig, name) {
    if (fig.getAttribute('data-sketch') === name && fig.sketchInstance) return;
    if (fig.sketchInstance) { fig.sketchInstance.remove(); fig.sketchInstance = null; }
    var stage = fig.querySelector('.stage');
    if (stage) stage.innerHTML = '';
    fig.setAttribute('data-sketch', name);
    mount(fig);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
