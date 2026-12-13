/* Nicola: one of the 2025 originals.
   Every 1.2s one word per line is run through the phonetic map (b/p, d/t,
   o/u, i/e, and the double-letter pairs). The decay is cumulative: a word that
   has already slipped can slip again. That is the original behaviour, kept. */

window.RTME = window.RTME || {};

window.RTME.phonetic = {
  label: 'Nicola',
  bio: 'who confuses phonetically close letters',
  interactive: false,
  it: 'Confondo spesso lettere morfologicamente simili (es. d e b). Uso il dito per seguire le parole sulla riga.',
  en: 'I often confuse letters that look alike (d and b, for instance). I use my finger to follow the words along the line.',
  does: 'One word a second slips into the letter it sounds like. Nothing slips back.',

  build: function (p, ctx) {
    var textInput = 'Confondo spesso lettere morfologicamente simili (es. d e b).\nUso il dito per seguire le parole sulla riga.';

    var fontSize;
    var lines;
    var displayLines = [];
    var lastChangeTime = 0;
    var changeInterval = 1200;

    var phoneticMappings = {
      b: 'p', p: 'b', d: 't', t: 'd', f: 'v', v: 'f', k: 'c', c: 'k',
      s: 'z', z: 's', g: 'j', j: 'g', o: 'u', u: 'o', i: 'e', e: 'i'
    };

    var doubleLetterMappings = { oo: 'u', ee: 'i', tt: 'd', ss: 'z', ll: 'r' };

    function transformText(input) {
      var transformedText = input;
      for (var pair in doubleLetterMappings) {
        transformedText = transformedText.replace(new RegExp(pair, 'g'), doubleLetterMappings[pair]);
      }
      return transformedText.split('').map(function (char) {
        return phoneticMappings[char] || char;
      }).join('');
    }

    function updateFontSize() {
      var longest = 0;
      for (var i = 0; i < lines.length; i++) longest = Math.max(longest, lines[i].length);
      // FIX 1: original read windowWidth and floored at 20px, which overflows
      // a narrow container. Fit the longest line to the container instead.
      fontSize = p.constrain(p.width / longest / 0.55, 8, 60);
      // on a narrow screen the lines are re-wrapped instead of shrunk below 14px
      if (fontSize < 14) {
        fontSize = 14;
        var perLine = Math.max(8, Math.floor(p.width * 0.92 / (fontSize * 0.55)));
        var words = textInput.replace(/\n/g, ' ').split(' '), cur = '', out = [];
        for (var w = 0; w < words.length; w++) {
          if ((cur + ' ' + words[w]).trim().length > perLine && cur) { out.push(cur.trim()); cur = words[w]; }
          else cur = (cur + ' ' + words[w]).trim();
        }
        if (cur) out.push(cur);
        lines = out;
        displayLines = lines.map(function (line) { return line.split(' '); });
      }
      p.textSize(fontSize);
    }

    p.setup = function () {
      p.createCanvas(ctx.w(), ctx.h());
      p.textFont('Arial');
      p.textAlign(p.CENTER, p.TOP);
      lines = textInput.split('\n');
      displayLines = lines.map(function (line) { return line.split(' '); });
      updateFontSize();
      ctx.path = function (u) { return { x: u * p.width, y: p.height / 2 }; };
    };

    p.relayout = function () {                       // FIX 3
      p.resizeCanvas(ctx.w(), ctx.h());
      updateFontSize();
      if (ctx.reduced) p.redraw();
    };

    p.draw = function () {
      p.background(255);
      p.noStroke();
      p.fill(0);

      var lineHeight = fontSize * 1.2;
      var source = displayLines;

      if (ctx.reduced) {                             // composed and static
        source = lines.map(function (line) { return line.split(' '); });
      } else if (p.millis() - lastChangeTime >= changeInterval) {
        for (var i = 0; i < displayLines.length; i++) {
          if (displayLines[i].length > 0) {
            var wordIndex = Math.floor(p.random(displayLines[i].length));
            displayLines[i][wordIndex] = transformText(displayLines[i][wordIndex]);
          }
        }
        lastChangeTime = p.millis();
      }

      var totalHeight = source.length * lineHeight;
      // the original nudged the block down by 80px on a 300px canvas; kept in proportion
      var y = p.height / 2 - totalHeight / 2 + fontSize * 1.33;

      for (var j = 0; j < source.length; j++) {
        p.text(source[j].join(' '), p.width / 2, y + lineHeight * j);
      }

      if (ctx.reduced) p.noLoop();
    };
  }
};
