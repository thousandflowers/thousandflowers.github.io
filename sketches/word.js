/* Silvia: one of the 2025 originals.
   Only what falls inside the breathing focus blob is the real letter; every
   other second character is swapped for a random one, refreshed every 1.5s.
   Drawing logic unchanged; the page fixes are marked. */

window.RTME = window.RTME || {};

window.RTME.word = {
  label: 'Silvia',
  bio: 'who reads one word at a time',
  interactive: true,
  it: 'Per la maggior parte delle volte leggo parole a caso quando in realtà non sono quelle.',
  en: 'Most of the time I read random words when in fact they are not those words.',
  does: 'Outside the focus the words are not the words. Only inside it are they what they say.',

  build: function (p, ctx) {
    var textInput = 'Per la maggior parte delle volte \nleggo parole a caso \nquando in realtà non sono quelle.';

    var fontSize, letterSpacing, focusRadiusBase;   // FIX 1: were constants (100 / 50 / 60)
    var focusX, focusY;
    var randomLetters = [];
    var lastChangeTime = 0;
    var changeInterval = 1500;

    function getRandomLetter() {
      var letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
      return letters.charAt(Math.floor(p.random(letters.length)));
    }

    function layout() {
      var lines = textInput.split('\n');
      var longest = 0;
      for (var i = 0; i < lines.length; i++) longest = Math.max(longest, lines[i].length);

      // FIX 1: characters are placed at i * letterSpacing, so the spacing has
      // to come from the container or the longest line runs off both edges.
      letterSpacing = (p.width * 0.95) / longest;
      fontSize = letterSpacing * 2;                 // the original ratio, 100 : 50
      focusRadiusBase = letterSpacing * 1.2;        // the original ratio, 60 : 50

      p.textSize(fontSize);
      focusX = p.width / 2;
      focusY = p.height / 2;

      ctx.path = function (u) {
        return { x: u * p.width, y: p.height / 2 + fontSize * 1.5 };
      };
    }

    p.setup = function () {
      p.createCanvas(ctx.w(), ctx.h());
      p.textFont('Arial');
      p.textAlign(p.CENTER, p.CENTER);
      layout();
      randomLetters = [];
      for (var i = 0; i < textInput.length; i++) randomLetters.push(getRandomLetter());
    };

    p.relayout = function () {                      // FIX 3
      p.resizeCanvas(ctx.w(), ctx.h());
      layout();
      if (ctx.reduced) p.redraw();
    };

    p.draw = function () {
      p.background(255);
      var lines = textInput.split('\n');
      var lineHeight = fontSize * 1.5;
      var i, j, charX, charY;

      if (ctx.reduced) {                            // composed and static
        p.noStroke();
        p.fill(0);
        for (j = 0; j < lines.length; j++) {
          for (i = 0; i < lines[j].length; i++) {
            charX = p.width / 2 + i * letterSpacing - lines[j].length * letterSpacing / 2;
            charY = p.height / 2 + j * lineHeight;
            p.text(lines[j][i], charX, charY);
          }
        }
        p.noLoop();
        return;
      }

      var ptr = ctx.pointer(p);
      focusX = p.lerp(focusX, ptr.x, 0.05);
      focusY = p.lerp(focusY, ptr.y, 0.05);

      var dynamicRadius = focusRadiusBase + p.sin(p.frameCount * 0.02) * (letterSpacing * 0.4);

      if (p.millis() - lastChangeTime > changeInterval) {
        for (i = 0; i < randomLetters.length; i++) {
          if (i % 2 === 0) randomLetters[i] = getRandomLetter();
        }
        lastChangeTime = p.millis();
      }

      p.noStroke();
      for (j = 0; j < lines.length; j++) {
        for (i = 0; i < lines[j].length; i++) {
          charX = p.width / 2 + i * letterSpacing - lines[j].length * letterSpacing / 2;
          charY = p.height / 2 + j * lineHeight;

          var distance = p.dist(focusX, focusY, charX, charY);

          if (distance < dynamicRadius) {
            p.fill(0);
            p.text(lines[j][i], charX, charY);
          } else if (i % 2 === 0) {
            p.fill(0, 50);
            p.text(randomLetters[i], charX, charY);
          }
        }
      }

      p.noFill();
      p.stroke(255, 0, 0);
      p.strokeWeight(2);
      p.beginShape();
      for (i = 0; i < 360; i += 10) {
        var angle = p.radians(i);
        var radius = dynamicRadius + p.noise(i * 0.05, p.frameCount * 0.01) * (letterSpacing * 0.3);
        p.vertex(focusX + p.cos(angle) * radius, focusY + p.sin(angle) * radius);
      }
      p.endShape(p.CLOSE);

      p.fill(0, 0, 255);
      p.noStroke();
      p.circle(ptr.x, ptr.y, letterSpacing * 0.2);
    };
  }
};
