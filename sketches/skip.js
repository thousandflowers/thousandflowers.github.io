/* Tommaso: one of the 2025 originals.
   Every 1.5s the sentence is re-distorted from the original: d/b, p/q, m/n,
   h/n, u/v swap with 10% probability each, and a space is injected at a random
   index 20% of the time. Words also step back a pixel or two at random while
   wrapping, so the line never sits still. Drawing logic unchanged. */

window.RTME = window.RTME || {};

window.RTME.skip = {
  label: 'Tommaso',
  bio: 'who skips lines',
  interactive: false,
  it: 'Salto righe, difficoltà di concentrazione e se leggo ad alta voce non capisco cosa leggo a volte sbaglio e leggo cose diverse ad esempio di sera una frase come amori in corsa io leggo amori in corsia',
  en: 'I skip lines, I lose concentration, and if I read aloud I do not understand what I am reading. Sometimes I get it wrong and read something else. In the evening a phrase like "amori in corsa" I read as "amori in corsia".',
  does: 'The sentence is rebuilt wrong every second and a half. The breaks land where they were not.',

  build: function (p, ctx) {
    var textToShow = 'Salto righe, difficoltà di concentrazione e se leggo ad alta voce non capisco cosa leggo a volte sbaglio e leggo cose diverse ad esempio di sera una frase come amori in corsa io leggo amori in corsia';
    var processedText = '';
    var swaps = [['d', 'b'], ['p', 'q'], ['m', 'n'], ['h', 'n'], ['u', 'v']];
    var distortInterval = 1500;
    var nextDistort = 0;
    var fontSize;                                   // FIX 1: was a constant 120

    function fitFontSize() {
      // FIX 1: the block has to fit the container in BOTH axes: roughly
      // len*fs*0.5 of glyph run, wrapped at `width`, stacked at fs line height.
      var len = textToShow.length;
      // a little air around the block: it filled the frame to the edge
      var target = Math.sqrt((p.height * 0.66 * p.width) / (len * 0.55 * 1.06));
      fontSize = p.constrain(target, 9, 120);
      p.textSize(fontSize);
    }

    function distortText(inputText) {
      var distorted = inputText.split('').map(function (char) {
        if (p.random(100) < 10) {
          for (var i = 0; i < swaps.length; i++) {
            if (char === swaps[i][0]) return swaps[i][1];
            if (char === swaps[i][1]) return swaps[i][0];
          }
        }
        return char;
      }).join('');

      if (p.random(100) < 20) {
        var index = Math.floor(p.random(distorted.length));
        distorted = distorted.substring(0, index) + ' ' + distorted.substring(index);
      }
      return distorted;
    }

    p.setup = function () {
      p.createCanvas(ctx.w(), ctx.h());
      p.textFont('Arial');
      p.textAlign(p.LEFT, p.TOP);
      fitFontSize();
      processedText = textToShow;
      ctx.path = function (u) { return { x: u * p.width, y: p.height / 2 }; };
    };

    p.relayout = function () {                      // FIX 3
      p.resizeCanvas(ctx.w(), ctx.h());
      fitFontSize();
      if (ctx.reduced) p.redraw();
    };

    p.draw = function () {
      p.background(255);
      p.noStroke();
      p.fill(0);

      var xOffset = Math.max(fontSize * 0.17, 24);  // the original 20 : 120, never under 24px
      var yOffset = fontSize * 0.83;                // the original 100 : 120
      var lineStep = fontSize * 1.0;                // the original 120 : 120
      var maxWidth = p.width - xOffset * 2;

      var x = xOffset, y = yOffset;
      var words = (ctx.reduced ? textToShow : processedText).split(' ');

      for (var i = 0; i < words.length; i++) {
        if (!ctx.reduced && p.random(100) < 5) x -= p.random(2);
        var wordWidth = p.textWidth(words[i] + ' ');

        if (x + wordWidth > xOffset + maxWidth) { x = xOffset; y += lineStep; }

        p.text(words[i], x, y);
        x += wordWidth;
      }

      if (ctx.reduced) { p.noLoop(); return; }       // composed and static

      if (p.millis() > nextDistort) {
        processedText = distortText(textToShow);
        nextDistort = p.millis() + distortInterval;
      }
    };
  }
};
