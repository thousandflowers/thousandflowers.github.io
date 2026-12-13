/* Elena: one of the 2025 originals.
   Two balls cross the text on their own. The red one disturbs whatever it
   touches: shifting, rotating or fading it, switching mode every 200 frames.
   The green one puts back what it passes over. Neither is under your control.
   Drawing logic unchanged; every constant is scaled from the original 2400px
   canvas by the same factor, which is the whole of FIX 1 here. */

window.RTME = window.RTME || {};

window.RTME.attention = {
  label: 'Elena',
  bio: 'who struggles to hold attention',
  interactive: false,
  it: 'Perdo la concentrazione facilmente quando leggo. Rileggo spesso le frasi per capirle.',
  en: 'I lose concentration easily when I read. I often re-read sentences to understand them.',
  does: 'One sphere takes the sentence apart, the other puts it back. You steer neither.',

  build: function (p, ctx) {
    var textContent = 'Perdo la concentrazione facilmente quando leggo.              Rileggo spesso le frasi per capirle.';

    var letters = [];
    var k = 1;                       // container / 2400, the original canvas width
    var lineHeight, maxLineWidth, xOffset0;
    var restoreBall, disturbBall;
    var disturbTimer = 0;

    function createBall(x, y, size, color, type) {
      return {
        x: x, y: y, size: size, color: color, type: type,
        xSpeed: p.random(6, 15) * k,
        ySpeed: p.random(6, 15) * k
      };
    }

    function layout() {
      k = p.width / 2400;            // FIX 1: every constant below was authored
      // the text never drops below 15px: on a phone k alone made it 10px and unreadable
      var tk = Math.max(k, 15 / 72);
      lineHeight   = 96 * tk;        //          against a fixed 2400x1200 canvas
      xOffset0     = Math.max(150 * k, 16);
      maxLineWidth = p.width - 2 * xOffset0;
      p.textSize(72 * tk);

      // the original pushes the second sentence to its own line with a run of spaces;
      // on a phone the text wraps on its own, so the run collapses to one space
      var words = (tk > k ? textContent.replace(/\s{2,}/g, ' ') : textContent).split(' ');
      var currentLine = '';
      var lines = [];
      for (var w = 0; w < words.length; w++) {
        if (p.textWidth(currentLine + words[w]) < maxLineWidth) {
          currentLine += words[w] + ' ';
        } else {
          lines.push(currentLine.trim());
          currentLine = words[w] + ' ';
        }
      }
      lines.push(currentLine.trim());

      letters = [];
      var yOffset = p.height / 2 - (lines.length * lineHeight) / 2;
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        var xOffset = xOffset0;
        for (var j = 0; j < line.length; j++) {
          var charWidth = p.textWidth(line[j]);
          var x = xOffset;
          var y = yOffset + i * lineHeight;
          xOffset += charWidth;
          letters.push({
            char: line[j], x: x, y: y, homeX: x, homeY: y, angle: 0, opacity: 255
          });
        }
      }

      restoreBall = createBall(p.random(p.width), p.random(p.height), p.random(150, 240) * k, [0, 255, 0], 'restore');
      disturbBall = createBall(p.random(p.width), p.random(p.height), p.random(150, 240) * k, [255, 0, 0], 'disturb');

      ctx.path = function (u) { return { x: u * p.width, y: p.height / 2 }; };
    }

    function moveBall(ball) {
      ball.x += ball.xSpeed;
      ball.y += ball.ySpeed;
      if (ball.x > p.width || ball.x < 0) ball.xSpeed *= -1;
      if (ball.y > p.height || ball.y < 0) ball.ySpeed *= -1;
    }

    function disturbLetter(letter) {
      if (disturbBall.type === 'move') {
        var offset = p.random(-45, 45) * k;
        letter.x += offset;
        letter.y += offset;
      } else if (disturbBall.type === 'rotate') {
        letter.angle += p.random(-0.6, 0.6);
      } else if (disturbBall.type === 'disappear') {
        letter.opacity = Math.max(0, letter.opacity - 30);
      }
    }

    function drawText() {
      for (var i = 0; i < letters.length; i++) {
        var letter = letters[i];
        p.push();
        p.translate(letter.x, letter.y);
        p.rotate(letter.angle);
        p.fill(0, letter.opacity);
        p.text(letter.char, 0, 0);
        p.pop();
      }
    }

    p.setup = function () {
      p.createCanvas(ctx.w(), ctx.h());
      p.textFont('Arial');
      p.textAlign(p.LEFT, p.CENTER);
      p.noStroke();
      layout();
    };

    p.relayout = function () {                      // FIX 3
      p.resizeCanvas(ctx.w(), ctx.h());
      layout();
      if (ctx.reduced) p.redraw();
    };

    p.draw = function () {
      p.background(255);                           // white, like the other four pages
      p.noStroke();

      if (ctx.reduced) {                            // composed and static
        p.fill(0);
        for (var n = 0; n < letters.length; n++) {
          p.text(letters[n].char, letters[n].homeX, letters[n].homeY);
        }
        p.noLoop();
        return;
      }

      drawText();

      moveBall(restoreBall);
      p.fill(restoreBall.color);
      p.ellipse(restoreBall.x, restoreBall.y, restoreBall.size);

      var i, d;
      for (i = 0; i < letters.length; i++) {
        d = p.dist(restoreBall.x, restoreBall.y, letters[i].x, letters[i].y);
        if (d < restoreBall.size / 2) {
          letters[i].x = letters[i].homeX;
          letters[i].y = letters[i].homeY;
          letters[i].opacity = 255;
        }
      }

      moveBall(disturbBall);
      p.fill(disturbBall.color);
      p.ellipse(disturbBall.x, disturbBall.y, disturbBall.size);

      for (i = 0; i < letters.length; i++) {
        d = p.dist(disturbBall.x, disturbBall.y, letters[i].x, letters[i].y);
        if (d < disturbBall.size / 2) disturbLetter(letters[i]);
      }

      disturbTimer++;
      if (disturbTimer > 200) {
        disturbBall.type = p.random(['move', 'rotate', 'disappear']);
        disturbTimer = 0;
      }
    };
  }
};
