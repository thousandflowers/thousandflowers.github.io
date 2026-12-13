/* Bruno: one of the 2025 originals.
   Drawing logic is the original: scattered letters ease to their place when the
   red focus circle crosses their line, drift back when it leaves, and jitter
   +/-1px while they wait. Only the page fixes are added; they are marked. */

window.RTME = window.RTME || {};

window.RTME.fingerlines = {
  label: 'Bruno',
  bio: 'who follows the lines with a finger to read',
  interactive: true,
  it: 'Mi demoralizza vedere colleghi che studiando meno e dedicando molto meno tempo all studio di quello che ne dedico io riescano a passare facilmente esami per me sono uno scoglio.',
  en: 'It demoralises me to see classmates who study less, and give it far less time than I do, pass easily the exams that for me are a rock in the way.',
  does: 'The line only assembles where you are looking, and only on the line you point at.',

  build: function (p, ctx) {
    var textInput = [
      '  Mi demoralizza vedere colleghi che studiando meno  ',
      '  e dedicando molto meno tempo all studio di quello che  ',
      '  ne dedico io riescano a passare facilmente esami  ',
      '  per me sono uno scoglio.  '
    ];

    var fontSize, focusRadius, lineHeight;
    var letters = [];

    function layout() {
      var longest = 0, i;
      for (i = 0; i < textInput.length; i++) longest = Math.max(longest, textInput[i].length);

      // FIX 1: was a constant. Targets are spaced across the width, so a narrow
      // container could never compose the line without overlapping glyphs.
      fontSize = p.constrain(p.width / longest / 0.62, 8, 50);
      focusRadius = p.constrain(p.width * 0.13, 62, 150);
      lineHeight = fontSize * 1.6;

      p.textSize(fontSize);
      letters = [];

      for (var line = 0; line < textInput.length; line++) {
        var lineText = textInput[line];
        var totalLetters = lineText.length;

        for (var j = 0; j < totalLetters; j++) {
          var x = p.random(p.width);
          var y = p.random(p.height);

          var targetX = p.map(j, 0, totalLetters - 1, fontSize / 2, p.width - fontSize / 2);
          var targetY = p.height / 2 + (line - 1) * lineHeight
                      - ((textInput.length - 1) * lineHeight) / 2;

          letters.push({
            char: lineText[j],
            x: x, y: y,
            originalX: x, originalY: y,
            targetX: targetX, targetY: targetY,
            lineIndex: line,
            inFocus: false
          });
        }
      }

      // FIX 3b: the idle reader walks one line at a time, so the sentence
      // composes in the order it is meant to be read.
      ctx.path = function (u) {
        var n = textInput.length;
        var li = Math.min(n - 1, Math.floor(u * n));
        var f = u * n - li;
        return {
          x: p.map(f, 0, 1, -focusRadius * 0.5, p.width + focusRadius * 0.5),
          y: p.height / 2 + (li - 1) * lineHeight - ((n - 1) * lineHeight) / 2
        };
      };
    }

    p.setup = function () {
      p.createCanvas(ctx.w(), ctx.h());
      p.textFont('Arial');
      p.textAlign(p.CENTER, p.CENTER);
      layout();
    };

    // FIX 3: there was no resize handling at all.
    p.relayout = function () {
      p.resizeCanvas(ctx.w(), ctx.h());
      layout();
      if (ctx.reduced) p.redraw();
    };

    p.draw = function () {
      p.background(255);

      if (ctx.reduced) {                       // composed and static
        p.noStroke();
        p.fill(0);
        for (var k = 0; k < letters.length; k++) {
          p.text(letters[k].char, letters[k].targetX, letters[k].targetY);
        }
        p.noLoop();
        return;
      }

      var ptr = ctx.pointer(p);
      var focusX = ptr.x;
      var focusY = ptr.y;

      var focusedLine = Math.floor(
        (focusY - p.height / 2 + (textInput.length - 1) * lineHeight / 2) / lineHeight + 1.5
      );

      p.noStroke();
      for (var i = 0; i < letters.length; i++) {
        var letter = letters[i];
        var targetDistance = p.dist(focusX, focusY, letter.targetX, letter.targetY);

        if (targetDistance < focusRadius && letter.lineIndex === focusedLine) {
          letter.x = p.lerp(letter.x, letter.targetX, 0.2);
          letter.y = p.lerp(letter.y, letter.targetY, 0.2);
          letter.inFocus = true;
          p.fill(0);
        } else if (letter.inFocus) {
          letter.x = p.lerp(letter.x, letter.originalX, 0.05);
          letter.y = p.lerp(letter.y, letter.originalY, 0.05);
          if (p.dist(letter.x, letter.y, letter.originalX, letter.originalY) < 1) {
            letter.inFocus = false;
            letter.originalX = p.random(p.width);
            letter.originalY = p.random(p.height);
          }
          p.fill(100);
        } else {
          letter.x += p.random(-1, 1);
          letter.y += p.random(-1, 1);
          p.fill(0, 50);
        }

        p.text(letter.char, letter.x, letter.y);
      }

      p.noFill();
      p.stroke(255, 0, 0);
      p.strokeWeight(1);
      p.ellipse(focusX, focusY, focusRadius * 2);
    };
  }
};
