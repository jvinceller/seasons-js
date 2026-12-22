/*! seasons.js 1.1.0 - seasonal decorations for any web page. No dependencies. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.Seasons = factory(root);
})(typeof window !== 'undefined' ? window : globalThis, function (win) {
  'use strict';

  var doc = win.document;
  var DAY = 86400000, TAU = Math.PI * 2;

  /* ------------------------------------------------------------------ calendar */

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(d, n) { var c = new Date(d.getTime()); c.setDate(c.getDate() + n); return c; }

  function easterSunday(year) {
    var a = year % 19, b = Math.floor(year / 100), c = year % 100;
    var d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31);
    return new Date(year, month - 1, ((h + l - 7 * m + 114) % 31) + 1, 12);
  }

  /** n-th given weekday (0 = Sunday) of a month (1-12). */
  function nthWeekday(year, month, weekday, n) {
    var first = new Date(year, month - 1, 1, 12).getDay();
    return new Date(year, month - 1, 1 + (weekday - first + 7) % 7 + (n - 1) * 7, 12);
  }

  // Full moon instants (Meeus, Astronomical Algorithms ch. 49, main terms).
  function fullMoonTime(n) {
    var k = n + 0.5, T = k / 1236.85, r = Math.PI / 180;
    var M = (2.5534 + 29.1053567 * k) * r;
    var P = (201.5643 + 385.81693528 * k) * r;
    var F = (160.7108 + 390.67050284 * k) * r;
    var E = 1 - 0.002516 * T;
    var jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T
      - 0.40614 * Math.sin(P) + 0.17302 * E * Math.sin(M) + 0.01614 * Math.sin(2 * P)
      + 0.01043 * Math.sin(2 * F) + 0.00734 * E * Math.sin(P - M) - 0.00515 * E * Math.sin(P + M)
      + 0.00209 * E * E * Math.sin(2 * M) - 0.00111 * Math.sin(P - 2 * F);
    return (jde - 2440587.5) * DAY;
  }

  function hoursFromFullMoon(date) {
    var t = date.getTime();
    var n = Math.round((t / DAY + 2440587.5 - 2451550.1) / 29.530588861 - 0.5);
    var best = Infinity;
    for (var i = n - 1; i <= n + 1; i++) best = Math.min(best, Math.abs(t - fullMoonTime(i)));
    return best / 3600000;
  }

  function minutes(hhmm) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
    if (!m) throw new Error('Bad time "' + hhmm + '", use "HH:MM"');
    return +m[1] * 60 + +m[2];
  }

  function shiftMonths(mmdd, by) {
    var p = mmdd.split('-');
    var month = (+p[0] - 1 + by) % 12 + 1;
    var day = Math.min(+p[1], [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]);
    return pad(month) + '-' + pad(day);
  }

  /**
   * when = { dates: [['MM-DD','MM-DD'], ...], easter: [fromOffset, toOffset],
   *          time: ['HH:MM','HH:MM'], fullMoonHours: n }
   *          nth: [month, weekday, n], on: ['YYYY-MM-DD', ...], span: [fromOffset, toOffset]
   * "span" widens "nth" and "on" by days. All given conditions must hold. Ranges may wrap around New Year / midnight.
   */
  function matches(when, date, hemisphere, seasonal) {
    if (!when) return false;
    var day = date;
    if (when.time) {
      var now = date.getHours() * 60 + date.getMinutes();
      var from = minutes(when.time[0]), to = minutes(when.time[1]);
      if (from <= to) { if (now < from || now >= to) return false; }
      else if (now < to) day = addDays(date, -1);   // after midnight belongs to the evening before
      else if (now < from) return false;
    }
    if (when.dates) {
      var md = pad(day.getMonth() + 1) + '-' + pad(day.getDate());
      var shift = seasonal && hemisphere === 'south' ? 6 : 0;
      var inside = when.dates.some(function (r) {
        var a = shift ? shiftMonths(r[0], shift) : r[0];
        var b = shift ? shiftMonths(r[1], shift) : r[1];
        return a <= b ? md >= a && md <= b : md >= a || md <= b;
      });
      if (!inside) return false;
    }
    if (when.easter) {
      var noon = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12);
      var diff = Math.round((noon - easterSunday(day.getFullYear())) / DAY);
      if (diff < when.easter[0] || diff > when.easter[1]) return false;
    }
    if (when.nth || when.on) {
      var today = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12);
      var span = when.span || [0, 0];
      var anchors = when.nth
        ? [nthWeekday(day.getFullYear(), when.nth[0], when.nth[1], when.nth[2])]
        : when.on.map(function (v) { var p = v.split('-'); return new Date(+p[0], p[1] - 1, +p[2], 12); });
      var hit = anchors.some(function (a) { var d = Math.round((today - a) / DAY); return d >= span[0] && d <= span[1]; });
      if (!hit) return false;
    }
    if (when.fullMoonHours != null && hoursFromFullMoon(date) > when.fullMoonHours) return false;
    return true;
  }

  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }

  /* ------------------------------------------------------------------ drawing helpers */

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

  function circle(g, x, y, r, fill) {
    g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fillStyle = fill; g.fill();
  }
  function ellipse(g, x, y, rx, ry, fill, rot) {
    g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, TAU); g.fillStyle = fill; g.fill();
  }
  function line(g, pts, color, width) {
    g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
  }

  /** Generic falling/floating particle system used by snow, leaves, blossoms, hearts. */
  function drift(spec) {
    return function (env) {
      var count = Math.round(spec.count * Math.min(1.5, Math.max(0.4, env.width() / 1200)) * env.options.density);
      var list = [];
      function spawn(p, anywhere) {
        p.x = rand(0, env.width());
        p.y = anywhere ? rand(-env.height(), 0) : rand(-40, -10);
        if (spec.up) p.y = env.height() - p.y;
        p.size = rand(spec.size[0], spec.size[1]);
        p.speed = rand(spec.speed[0], spec.speed[1]);
        p.phase = rand(0, TAU); p.rot = rand(0, TAU); p.spin = rand(-1.2, 1.2);
        p.color = spec.colors ? pick(spec.colors) : null;
        return p;
      }
      for (var i = 0; i < count; i++) list.push(spawn({}, true));
      return {
        update: function (dt) {
          list.forEach(function (p) {
            p.phase += dt * 1.4; p.rot += p.spin * dt;
            p.y += (spec.up ? -1 : 1) * p.speed * dt;
            p.x += Math.sin(p.phase) * spec.sway * dt;
            if (spec.up ? p.y < -40 : p.y > env.height() + 20) spawn(p, false);
          });
        },
        draw: function (g) {
          list.forEach(function (p) {
            g.save(); g.translate(p.x, p.y); g.rotate(spec.spin ? p.rot : 0);
            spec.draw(g, p); g.restore();
          });
        }
      };
    };
  }

  function heart(g, s, color) {
    g.beginPath(); g.moveTo(0, s * 0.35);
    g.bezierCurveTo(-s, -s * 0.3, -s * 0.45, -s, 0, -s * 0.4);
    g.bezierCurveTo(s * 0.45, -s, s, -s * 0.3, 0, s * 0.35);
    g.fillStyle = color; g.fill();
  }

  /* ------------------------------------------------------------------ Halloween and Dia de Muertos */

  function ghosts(env) {
    var t = 0, list = [];
    for (var i = 0; i < 4; i++) list.push({ x: (i + rand(0.1, 0.9)) / 4, y: rand(0.2, 0.75), s: rand(0.8, 1.3), p: rand(0, TAU), v: rand(0.012, 0.03) * (i % 2 ? 1 : -1) });
    return {
      update: function (dt) { t += dt; list.forEach(function (q) { q.x = (q.x + q.v * dt + 1.2) % 1.2; }); },
      draw: function (g) {
        var fade = g.globalAlpha;
        list.forEach(function (q) {
          g.save();
          g.translate((q.x - 0.1) * env.width(), q.y * env.height() + Math.sin(t * 1.5 + q.p) * 22);
          g.scale(q.s, q.s); g.rotate(Math.sin(t + q.p) * 0.08);
          g.globalAlpha = fade * (0.6 + 0.35 * Math.sin(t * 0.8 + q.p));      // drift in and out of sight
          g.beginPath(); g.moveTo(-24, 30); g.lineTo(-24, -6);
          g.bezierCurveTo(-24, -42, 24, -42, 24, -6); g.lineTo(24, 30);
          for (var k = 0; k < 4; k++) g.quadraticCurveTo(18 - k * 12, 18 + Math.sin(t * 5 + k) * 3, 12 - k * 12, 30);
          g.fillStyle = '#f4f2fb'; g.fill(); g.strokeStyle = '#8b80ad'; g.lineWidth = 1.5; g.stroke();
          line(g, [-23, 2, -33, 8], '#8b80ad', 3); line(g, [23, 2, 33, -4], '#8b80ad', 3);
          ellipse(g, -8, -9, 4, 6, '#2d2238'); ellipse(g, 8, -9, 4, 6, '#2d2238'); ellipse(g, 0, 5, 4.5, 6.5, '#2d2238');
          g.restore();
        });
      }
    };
  }

  function pumpkin(g, x, y, s, face, glow) {
    g.save(); g.translate(x, y); g.scale(s, s);
    if (face) circle(g, 0, -22, 46, 'rgba(255,150,30,' + glow * 0.22 + ')');
    line(g, [0, -40, 2, -50, 9, -53], '#4d6b22', 6);
    [[-18, 15], [18, 15], [-9, 18], [9, 18], [0, 16]].forEach(function (r) {
      ellipse(g, r[0], -20, r[1], 22, '#ee7a0e');
      g.strokeStyle = '#b4530a'; g.lineWidth = 1.5; g.stroke();
    });
    if (face) {
      g.fillStyle = 'rgb(255,' + Math.round(190 + glow * 50) + ',60)';
      [-1, 1].forEach(function (d) {
        g.beginPath(); g.moveTo(d * 18, -23); g.lineTo(d * 10, -33); g.lineTo(d * 4, -23); g.fill();
      });
      g.beginPath(); g.moveTo(-19, -15);
      [[-12, -11], [-7, -15], [-2, -10], [4, -15], [10, -11], [19, -16], [10, -3], [3, -7], [-4, -2], [-11, -7]].forEach(function (p) { g.lineTo(p[0], p[1]); });
      g.fill();
    }
    g.restore();
  }

  function pumpkinPatch(face) {
    return function (env) {
      var t = 0;
      return {
        update: function (dt) { t += dt; },
        draw: function (g) {
          var w = env.width(), h = env.height() - 2, k = Math.max(0.6, Math.min(1, w / 1000));
          var glow = 0.7 + Math.sin(t * 9) * 0.15 + Math.sin(t * 23) * 0.15;
          pumpkin(g, 48 * k, h, 1.25 * k, face, glow);
          pumpkin(g, 106 * k, h, 0.75 * k, face, 1.4 - glow);
          pumpkin(g, w - 56 * k, h, k, face, glow);
        }
      };
    };
  }

  function spider(env) {
    var t = 0, fx = rand(0.15, 0.85);
    return {
      update: function (dt) { t += dt; },
      draw: function (g) {
        var x = env.width() * fx, y = Math.min(t * 90, env.height() * 0.3) + Math.sin(t * 2.4) * 10;
        line(g, [x, 0, x, y], 'rgba(140,140,150,.8)', 1);
        for (var i = 0; i < 4; i++) {
          var up = -9 + i * 6, wig = Math.sin(t * 7 + i) * 2;
          [-1, 1].forEach(function (d) { line(g, [x, y + 6, x + d * 13, y + up + wig, x + d * 19, y + up + 11], '#1f1a24', 1.8); });
        }
        circle(g, x, y + 8, 9, '#1f1a24'); circle(g, x, y + 18, 5, '#1f1a24');
        circle(g, x - 2, y + 19, 1.3, '#ff5a3c'); circle(g, x + 2, y + 19, 1.3, '#ff5a3c');
      }
    };
  }

  function calaveras(env) {
    return popIns(env, 5, 5, function () {
      var left = Math.random() < 0.5;
      return { t: 0, fx: left ? rand(0.02, 0.1) : rand(0.9, 0.98), fy: rand(0.2, 0.92), c: pick([['#e6007e', '#00a6a6'], ['#7b2ff7', '#ff8c00'], ['#0a9d4e', '#e6007e']]) };
    }, function (g, p, k) {
      g.save(); g.translate(p.fx * env.width(), p.fy * env.height()); g.scale(k, k); g.rotate(Math.sin(p.t * 3) * 0.1);
      g.fillStyle = '#fffdf7'; g.strokeStyle = '#4a3b52'; g.lineWidth = 1.5;
      g.beginPath(); g.rect(-13, 8, 26, 19); g.fill(); g.stroke();
      circle(g, 0, -4, 24, '#fffdf7'); g.stroke();
      [-9, 9].forEach(function (x) {
        for (var i = 0; i < 8; i++) circle(g, x + Math.cos(i * TAU / 8) * 8, -4 + Math.sin(i * TAU / 8) * 8, 3, p.c[0]);
        circle(g, x, -4, 6, '#251a2b');
      });
      heart(g, 6, '#251a2b'); 
      for (var i = 0; i < 5; i++) circle(g, -12 + i * 6, -21 + Math.abs(i - 2) * 2, 2.6, p.c[1]);
      line(g, [-11, 17, 11, 17], '#4a3b52', 1.5);
      [-6, 0, 6].forEach(function (x) { line(g, [x, 12, x, 23], '#4a3b52', 1.5); });
      g.restore();
    });
  }

  /* ------------------------------------------------------------------ garlands and lanterns */

  /** Flags on a sagging string along the top edge. shape: 'picado' (cut paper) or 'pennant'. */
  function garland(colors, shape) {
    return function (env) {
      var t = 0;
      return {
        update: function (dt) { t += dt; },
        draw: function (g) {
          var w = env.width(), swags = Math.max(1, Math.round(w / 420)), span = w / swags;
          var per = Math.max(3, Math.round(span / 60)), step = span / per;
          function sag(x) { var u = (x % span) / span; return 4 + 4 * u * (1 - u) * 22; }
          g.beginPath();
          for (var x = 0; x <= w; x += 12) g.lineTo(x, sag(x));
          g.strokeStyle = '#8a7a6a'; g.lineWidth = 1.5; g.stroke();
          for (var i = 0; i < swags * per; i++) {
            var cx = (i + 0.5) * step, y = sag(cx), half = step * 0.4;
            g.save(); g.translate(cx, y); g.transform(1, 0, Math.sin(t * 2 + i) * 0.09, 1, 0, 0);
            g.beginPath(); g.moveTo(-half, 0); g.lineTo(half, 0);
            if (shape === 'picado') {
              g.lineTo(half, 30);
              for (var k = 0; k < 4; k++) g.quadraticCurveTo(half - (k + 0.5) * half / 2, 42, half - (k + 1) * half / 2, 30);
            } else g.lineTo(0, 34);
            g.closePath(); g.fillStyle = colors[i % colors.length]; g.fill();
            g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1; g.stroke();
            if (shape === 'picado') {                     // the cut-out pattern
              circle(g, 0, 15, 5, 'rgba(255,255,255,.85)');
              for (var j = 0; j < 6; j++) circle(g, Math.cos(j * TAU / 6) * 10, 15 + Math.sin(j * TAU / 6) * 10, 2, 'rgba(255,255,255,.85)');
            }
            g.restore();
          }
        }
      };
    };
  }

  function lanterns(colors) {
    return function (env) {
      var t = 0;
      return {
        update: function (dt) { t += dt; },
        draw: function (g) {
          var w = env.width(), k = Math.max(0.65, Math.min(1, w / 1000));
          [0.03, 0.1, 0.9, 0.97].forEach(function (fx, i) {
            var drop = (i === 1 || i === 2 ? 74 : 40) * k;
            g.save(); g.translate(w * fx, 0); g.rotate(Math.sin(t * 1.4 + i) * 0.07);
            line(g, [0, 0, 0, drop], '#7a5a30', 1.5);
            g.translate(0, drop + 24 * k); g.scale(k, k);
            circle(g, 0, 0, 40, 'rgba(255,190,60,.2)');
            ellipse(g, 0, 0, 23, 24, colors[i % colors.length]);
            [8, 17].forEach(function (rx) { g.beginPath(); g.ellipse(0, 0, rx, 24, 0, 0, TAU); g.strokeStyle = 'rgba(255,215,110,.7)'; g.lineWidth = 1.2; g.stroke(); });
            g.fillStyle = '#c99a2e'; g.fillRect(-10, -28, 20, 6); g.fillRect(-10, 22, 20, 6);
            line(g, [-4, 28, -5, 42], '#c99a2e', 2); line(g, [0, 28, 0, 45], '#c99a2e', 2); line(g, [4, 28, 5, 42], '#c99a2e', 2);
            g.restore();
          });
        }
      };
    };
  }

  /* ------------------------------------------------------------------ visitors and flowers */

  function turkey(env) {
    var t = 0, seconds = Math.max(6, env.duration ? env.duration / 1000 : 16);
    return {
      update: function (dt) { t += dt; },
      draw: function (g) {
        var x = -60 + (t % seconds) / seconds * (env.width() + 120), bob = Math.abs(Math.sin(t * 7)) * 3, s = Math.sin(t * 7) * 6;
        g.save(); g.translate(x, env.height() - 30 - bob);
        ['#8c3b1b', '#c1440e', '#e07b00', '#d9a400', '#e07b00', '#c1440e', '#8c3b1b'].forEach(function (c, i) {
          var a = -2.9 + i * 0.33;
          ellipse(g, -10 + Math.cos(a) * 24, -8 + Math.sin(a) * 24, 20, 7.5, c, a);
        });
        line(g, [-4, 10, -4 + s, 28, 3 + s, 29], '#d08a1e', 3); line(g, [8, 10, 8 - s, 28, 15 - s, 29], '#d08a1e', 3);
        ellipse(g, 0, 0, 21, 17, '#6e3f22'); ellipse(g, -4, 2, 13, 9, '#87512c', -0.3);
        line(g, [14, -4, 22, -20], '#8a5a3a', 9);
        circle(g, 23, -23, 8, '#a9714b'); circle(g, 25, -25, 1.6, '#111');
        g.beginPath(); g.moveTo(30, -24); g.lineTo(39, -21); g.lineTo(30, -19); g.fillStyle = '#e8a820'; g.fill();
        ellipse(g, 28, -16, 2.6, 6, '#c0172c');
        g.restore();
      }
    };
  }

  function flowers(env) {
    var t = 0, list = [];
    for (var i = 0; i < 14; i++) {
      var side = i % 2 ? 1 : 0;
      list.push({ fx: side ? rand(0.83, 0.99) : rand(0.01, 0.17), h: rand(36, 105), c: pick(['#e6457a', '#f28c28', '#9b5de5', '#e63946', '#ff85a1']), d: rand(0, 1.5), p: rand(0, TAU) });
    }
    return {
      update: function (dt) { t += dt; },
      draw: function (g) {
        list.forEach(function (f) {
          var grow = Math.max(0, Math.min(1, (t - f.d) / 2.5));
          if (!grow) return;
          var x = f.fx * env.width(), base = env.height(), top = base - f.h * grow, sway = Math.sin(t * 1.3 + f.p) * 4;
          g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x, base - f.h * grow * 0.5, x + sway, top);
          g.strokeStyle = '#3f8f4e'; g.lineWidth = 2.5; g.stroke();
          ellipse(g, x + 7, base - f.h * grow * 0.35, 9, 3.5, '#4da65c', -0.6);
          var r = 8 * Math.max(0, grow * 2 - 1);
          for (var k = 0; k < 6; k++) circle(g, x + sway + Math.cos(k * TAU / 6) * r, top + Math.sin(k * TAU / 6) * r, r * 0.75, f.c);
          circle(g, x + sway, top, r * 0.6, '#ffd34d');
        });
      }
    };
  }

  /* ------------------------------------------------------------------ Santa */

  function reindeer(g, x, y, gait, red) {
    g.save(); g.translate(x, y);
    var brown = '#8a5a33', dark = '#5b3a20', s = Math.sin(gait) * 6;
    line(g, [-9, 4, -13 - s, 13, -15 - s, 18], dark, 2.4);
    line(g, [-6, 4, -7 + s, 13, -9 + s, 18], brown, 2.4);
    line(g, [8, 4, 12 + s, 12, 16 + s, 16], dark, 2.4);
    line(g, [10, 3, 16 - s, 10, 19 - s, 16], brown, 2.4);
    ellipse(g, 0, 0, 14, 7, brown);
    line(g, [9, -2, 16, -11], brown, 6);
    ellipse(g, 19, -13, 7, 4.5, brown, 0.25);
    ellipse(g, 14, -17, 1.8, 4, dark, -0.7);
    line(g, [16, -17, 13, -26, 8, -29], '#a9824f', 1.8);
    line(g, [13, -26, 16, -31], '#a9824f', 1.8);
    line(g, [18, -17, 20, -26, 25, -29], '#a9824f', 1.8);
    line(g, [-13, -2, -18, -6], '#e8d9c4', 3);
    line(g, [8, -7, 13, 2], '#c0172c', 2);
    circle(g, 19, -14.5, 1.1, '#111');
    if (red) {
      circle(g, 26, -11, 7, 'rgba(255,40,40,.28)');
      circle(g, 26, -11, 3, '#ff2a2a');
    } else circle(g, 26, -11, 1.8, '#2b1a10');
    g.restore();
  }

  function sleigh(g) {
    g.beginPath(); g.moveTo(-30, -6); g.quadraticCurveTo(-28, 14, -8, 14);
    g.lineTo(20, 14); g.quadraticCurveTo(32, 10, 28, -2); g.lineTo(18, 2); g.lineTo(-14, 2);
    g.quadraticCurveTo(-18, -8, -30, -6); g.closePath(); g.fillStyle = '#b3122b'; g.fill();
    line(g, [-30, 21, 22, 21, 32, 18, 34, 11], '#d9a520', 2.5);
    line(g, [-18, 14, -18, 21], '#d9a520', 2); line(g, [14, 14, 14, 21], '#d9a520', 2);
    circle(g, -22, -10, 11, '#7a4a22');                 // sack
    line(g, [-26, -20, -18, -20], '#d9a520', 2);
    ellipse(g, 2, -6, 10, 11, '#d0192f');               // coat
    line(g, [-7, -2, 11, -2], '#222', 2.5);
    line(g, [7, -10, 18, -6], '#d0192f', 4);
    circle(g, 19, -6, 2.6, '#222');
    circle(g, 4, -20, 6, '#f1c5a0');                    // head
    ellipse(g, 7, -15, 6, 5, '#fff');                   // beard
    g.beginPath(); g.moveTo(-3, -23); g.quadraticCurveTo(2, -38, -12, -30);
    g.lineTo(10, -24); g.closePath(); g.fillStyle = '#d0192f'; g.fill();
    line(g, [-2, -24, 10, -24], '#fff', 3.5);
    circle(g, -12, -30, 3, '#fff');
  }

  function santa(env) {
    var dir = Math.random() < 0.5 ? 1 : -1;
    var t = 0, trail = [];
    var base = rand(0.12, 0.34);
    var seconds = Math.max(4, env.duration ? env.duration / 1000 : 14);
    return {
      update: function (dt) {
        t += dt;
        trail.forEach(function (p) { p.life -= dt; p.y += 14 * dt; });
        trail = trail.filter(function (p) { return p.life > 0; });
      },
      draw: function (g) {
        var scale = Math.max(0.55, Math.min(1.1, env.width() / 1100));
        var length = 270 * scale;
        var progress = (t % seconds) / seconds;
        var head = -20 + progress * (env.width() + length + 40);   // nose position, left to right
        var x = dir > 0 ? head : env.width() - head;
        var y = env.height() * base + Math.sin(progress * Math.PI * 3) * 28;
        if (Math.random() < 0.6) trail.push({ x: x - dir * length, y: y + rand(-6, 14), life: 1.2 });
        trail.forEach(function (p) { circle(g, p.x, p.y, 2.2 * p.life, 'rgba(235,180,40,' + Math.min(1, p.life) + ')'); });
        g.save(); g.translate(x, y); g.scale(dir * scale, scale);
        line(g, [-200, 2, -140, -4, -90, -2, -40, 0], '#6b4a2a', 1.2);
        sleighAt(g, -228, 4);
        for (var i = 2; i >= 0; i--) {
          reindeer(g, -28 - i * 56, Math.sin(t * 5 - i) * 4 - 2, t * 11 - i * 1.3, i === 0);
        }
        g.restore();
      }
    };
    function sleighAt(g, x, y) { g.save(); g.translate(x, y + Math.sin(t * 5 - 3) * 3); sleigh(g); g.restore(); }
  }

  /* ------------------------------------------------------------------ element-attached effects */

  function snowcaps(env) {
    var age = 0;
    return {
      update: function (dt) { age += dt; },
      draw: function (g) {
        var grow = Math.min(1, 0.25 + age / 5);
        env.targets().forEach(function (t) {
          var r = t.rect, n = t.seed;
          var max = t.type === 'headline' ? Math.min(9, t.fontSize * 0.18) : Math.min(10, Math.max(5, r.height * 0.22));
          var height = max * grow;
          var steps = Math.max(3, Math.round(r.width / 14)), w = r.width / steps;
          function rnd(i) { var v = Math.sin(n * 91.7 + i * 12.9898) * 43758.5453; return v - Math.floor(v); }
          g.fillStyle = '#fbfdff'; g.strokeStyle = 'rgba(110,145,190,.75)'; g.lineWidth = 1;
          if (t.type === 'headline') {                  // a small clump on top of each letter
            t.glyphs.forEach(function (c, j) {
              var x = t.origin.left + c.x, y = t.origin.top + c.y + 1.5, half = c.w * (0.32 + rnd(j) * 0.12);
              var rise = height * (0.7 + rnd(j + 3) * 0.6);
              g.beginPath(); g.moveTo(x - half, y);
              g.bezierCurveTo(x - half, y - rise * 1.2, x + half, y - rise * 1.2, x + half, y);
              g.quadraticCurveTo(x, y + rise * 0.35, x - half, y);
              g.fill(); g.stroke();
            });
            return;
          }
          var inset = Math.min(t.radius * 0.5, r.width * 0.2), left = r.left + inset, width = r.width - 2 * inset;
          w = width / steps;
          g.beginPath(); g.moveTo(left - 2, r.top + 2);
          for (var i = 0; i < steps; i++) {
            var top = r.top - height * (0.45 + rnd(i) * 0.75);
            g.quadraticCurveTo(left + (i + 0.5) * w, top, left + (i + 1) * w, r.top - height * 0.25 * rnd(i + 5));
          }
          g.lineTo(left + width + 2, r.top + 2);
          for (var k = steps - 1; k >= 0; k--) {        // drips hanging over the edge
            var drop = rnd(k + 11) > 0.6 ? height * (0.5 + rnd(k + 13) * 0.6) : 1;
            g.quadraticCurveTo(left + (k + 0.5) * w, r.top + 2 + drop, left + k * w, r.top + 2);
          }
          g.closePath(); g.fill(); g.stroke();
        });
      }
    };
  }

  var measurer = null;

  /** Where the top of each letter is, relative to the element's box. */
  function measureGlyphs(el) {
    measurer = measurer || doc.createElement('canvas').getContext('2d');
    var style = win.getComputedStyle(el), box = el.getBoundingClientRect(), out = [];
    measurer.font = style.fontStyle + ' ' + style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
    var size = parseFloat(style.fontSize) || 16;
    var walker = doc.createTreeWalker(el, 4 /* text nodes */), node, range = doc.createRange();
    while ((node = walker.nextNode()) && out.length < 90) {
      for (var i = 0; i < node.data.length && out.length < 90; i++) {
        var ch = node.data[i];
        if (!ch.trim()) continue;
        if (style.textTransform === 'uppercase') ch = ch.toUpperCase();
        range.setStart(node, i); range.setEnd(node, i + 1);
        var r = range.getClientRects()[0];
        if (!r || !r.width) continue;
        var m = measurer.measureText(ch);
        var up = m.actualBoundingBoxAscent || size * 0.72;
        if (up < size * 0.4) continue;                  // dots, commas and dashes stay bare
        var fontUp = m.fontBoundingBoxAscent || size * 0.9, fontDown = m.fontBoundingBoxDescent || size * 0.25;
        var baseline = r.top + (r.height - fontUp - fontDown) / 2 + fontUp;
        out.push({ x: r.left - box.left + r.width / 2, y: baseline - up - box.top, w: r.width });
      }
    }
    return out;
  }

  function golden(env) {
    env.decorate(env.options.selectors.headlines, function (el) {
      var s = win.getComputedStyle(el);
      var plain = s.backgroundImage === 'none' && /rgba\(.*, 0\)|transparent/.test(s.backgroundColor) && !el.querySelector('img,svg,a');
      return plain ? 'ssn-gold' : 'ssn-gold-soft';
    });
    return {};
  }

  function colorTheme(color, edge, optionName) {
    return function (env) {
    env.cssVariables(env.options[optionName]);
    env.cssVariables({ '--ssn-theme': color, '--ssn-theme-edge': edge });
    env.decorate(env.options.selectors.buttons, function (el) {
      var s = win.getComputedStyle(el);
      return /rgba\(.*, 0\)|transparent/.test(s.backgroundColor) && s.backgroundImage === 'none' ? 'ssn-theme-text' : 'ssn-theme-btn';
    });
    env.decorate('a', function () { return 'ssn-theme-text'; });
    var glow = env.node('div', 'ssn-vignette');
    glow.setAttribute('aria-hidden', 'true');
    return {};
    };
  }

  function sparkles(env) {
    var list = [], wait = 0;
    return {
      update: function (dt) {
        wait -= dt;
        if (wait <= 0) {
          wait = 0.09 / env.options.density;
          var targets = env.targets();
          if (targets.length && Math.random() < 0.7) {
            var r = pick(targets).rect;
            list.push({ x: rand(r.left, r.left + r.width), y: rand(r.top, r.top + r.height), t: 0, s: rand(4, 10) });
          } else list.push({ x: rand(0, env.width()), y: rand(0, env.height()), t: 0, s: rand(3, 7) });
        }
        list.forEach(function (p) { p.t += dt; });
        list = list.filter(function (p) { return p.t < 1.1; });
      },
      draw: function (g) {
        list.forEach(function (p) {
          var s = p.s * Math.max(0, Math.sin(p.t / 1.1 * Math.PI));
          g.beginPath(); g.moveTo(p.x, p.y - s);
          g.quadraticCurveTo(p.x, p.y, p.x + s, p.y); g.quadraticCurveTo(p.x, p.y, p.x, p.y + s);
          g.quadraticCurveTo(p.x, p.y, p.x - s, p.y); g.quadraticCurveTo(p.x, p.y, p.x, p.y - s);
          g.fillStyle = '#ffd34d'; g.fill();
          circle(g, p.x, p.y, s * 0.18, '#fff');
        });
      }
    };
  }

  /* ------------------------------------------------------------------ gifts */

  var GIFT_COLORS = [['#c0172c', '#f4c542'], ['#1f7a4a', '#f4f4f4'], ['#2857a4', '#f4c542']];

  function gifts(env) {
    var confetti = [];
    [0.03, 0.11, 0.82].forEach(function (pos, i) {
      var c = GIFT_COLORS[i % GIFT_COLORS.length];
      var b = env.node('button', 'ssn-gift');
      b.type = 'button';
      b.setAttribute('aria-label', 'Open surprise box');
      b.style.left = 'calc(' + pos * 100 + '% )';
      b.style.animationDelay = i * 0.7 + 's';
      b.innerHTML = '<svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true">' +
        '<rect x="7" y="21" width="34" height="24" rx="2" fill="' + c[0] + '"/>' +
        '<g class="ssn-lid"><rect x="4" y="13" width="40" height="10" rx="2" fill="' + c[0] + '" stroke="#0003"/>' +
        '<path d="M24 13C14 0 6 10 24 13C42 10 34 0 24 13" fill="none" stroke="' + c[1] + '" stroke-width="3"/>' +
        '<rect x="21" y="13" width="6" height="10" fill="' + c[1] + '"/></g>' +
        '<rect x="21" y="23" width="6" height="22" fill="' + c[1] + '"/></svg>';
      b.addEventListener('click', function () {
        if (b.classList.contains('ssn-open')) return;
        b.classList.add('ssn-open');
        var r = b.getBoundingClientRect();
        for (var n = 0; n < 60; n++) {
          confetti.push({
            x: r.left + r.width / 2, y: r.top + 8, vx: rand(-160, 160), vy: rand(-420, -150), t: rand(1.2, 2.2),
            c: pick(['#ff4d6d', '#ffd34d', '#4cc9f0', '#7bd88f', '#b388ff'])
          });
        }
        if (typeof env.options.onGiftOpen === 'function') env.options.onGiftOpen(i);
        env.timeout(function () { b.classList.remove('ssn-open'); }, 3000);
      });
    });
    return {
      update: function (dt) {
        confetti.forEach(function (p) { p.t -= dt; p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt; });
        confetti = confetti.filter(function (p) { return p.t > 0; });
      },
      draw: function (g) { confetti.forEach(function (p) { g.fillStyle = p.c; g.fillRect(p.x, p.y, 6, 4); }); }
    };
  }

  /* ------------------------------------------------------------------ sky */

  function moon(env) {
    var t = 0;
    return {
      update: function (dt) { t += dt; },
      draw: function (g) {
        var w = env.width(), h = env.height();
        var r = Math.max(50, Math.min(130, w * 0.1));
        var x = w - r * 0.35, y = r * 0.35;                    // partly outside the corner
        var glow = g.createRadialGradient(x, y, r * 0.8, x, y, r * 3.2);
        glow.addColorStop(0, 'rgba(205,220,255,' + (0.45 + Math.sin(t) * 0.05) + ')');
        glow.addColorStop(1, 'rgba(205,220,255,0)');
        circle(g, x, y, r * 3.2, glow);
        var top = g.createLinearGradient(0, 0, 0, 22);
        top.addColorStop(0, 'rgba(190,210,255,.65)'); top.addColorStop(1, 'rgba(190,210,255,0)');
        g.fillStyle = top; g.fillRect(0, 0, w, 22);
        var side = g.createLinearGradient(w, 0, w - 22, 0);
        side.addColorStop(0, 'rgba(190,210,255,.65)'); side.addColorStop(1, 'rgba(190,210,255,0)');
        g.fillStyle = side; g.fillRect(w - 22, 0, 22, h);
        circle(g, x, y, r, '#eef0e4');
        [[-0.45, 0.1, 0.16], [-0.15, 0.5, 0.11], [-0.6, 0.45, 0.07], [0, 0.15, 0.2], [-0.3, -0.25, 0.09]].forEach(function (c) {
          circle(g, x + c[0] * r, y + c[1] * r, c[2] * r, 'rgba(150,155,150,.35)');
        });
      }
    };
  }

  function sun(env) {
    var t = 0;
    return {
      update: function (dt) { t += dt; },
      draw: function (g) {
        var r = Math.max(34, Math.min(70, env.width() * 0.055)), x = env.width() - r * 0.7, y = r * 0.7;
        var glow = g.createRadialGradient(x, y, r, x, y, r * 4);
        glow.addColorStop(0, 'rgba(255,205,60,.45)'); glow.addColorStop(1, 'rgba(255,205,60,0)');
        circle(g, x, y, r * 4, glow);
        g.save(); g.translate(x, y); g.rotate(t * 0.15);
        for (var i = 0; i < 14; i++) {
          g.rotate(TAU / 14);
          var len = r * (i % 2 ? 1.85 : 2.3) + Math.sin(t * 2 + i) * 5;
          line(g, [r * 1.25, 0, len, 0], 'rgba(255,184,28,.8)', 4);
        }
        g.restore();
        circle(g, x, y, r, '#ffcc33'); circle(g, x - r * 0.2, y + r * 0.2, r * 0.65, '#ffdc5e');
      }
    };
  }

  function fireworks(hues) {
    return function (env) {
    var rockets = [], sparks = [], wait = 0.2;
    return {
      update: function (dt) {
        wait -= dt;
        if (wait <= 0) {
          wait = rand(0.5, 1.4) / env.options.density;
          rockets.push({ x: rand(0.1, 0.9) * env.width(), y: env.height(), to: rand(0.12, 0.45) * env.height(), hue: hues ? pick(hues) : rand(0, 360) });
        }
        rockets.forEach(function (r) {
          r.y -= env.height() * 0.8 * dt;
          if (r.y <= r.to) {
            r.done = true;
            for (var i = 0; i < 46; i++) {
              var a = i / 46 * TAU, v = rand(60, 190);
              sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: rand(0.8, 1.5), hue: r.hue });
            }
          }
        });
        rockets = rockets.filter(function (r) { return !r.done; });
        sparks.forEach(function (p) { p.t -= dt; p.vy += 90 * dt; p.x += p.vx * dt; p.y += p.vy * dt; });
        sparks = sparks.filter(function (p) { return p.t > 0; });
      },
      draw: function (g) {
        rockets.forEach(function (r) { line(g, [r.x, r.y, r.x, r.y + 14], '#e0a92e', 2); });
        sparks.forEach(function (p) {
          line(g, [p.x, p.y, p.x - p.vx * 0.05, p.y - p.vy * 0.05], 'hsla(' + p.hue + ',95%,55%,' + Math.min(1, p.t) + ')', 2.5);
        });
      }
    };
    };
  }

  function bats(env) {
    var list = [], t = 0;
    for (var i = 0; i < 9; i++) list.push({ x: rand(0, 1), y: rand(0.05, 0.5), v: rand(0.05, 0.13) * (i % 2 ? 1 : -1), s: rand(9, 17), p: rand(0, TAU) });
    return {
      update: function (dt) { t += dt; list.forEach(function (b) { b.x += b.v * dt; if (b.x > 1.1) b.x = -0.1; if (b.x < -0.1) b.x = 1.1; }); },
      draw: function (g) {
        list.forEach(function (b) {
          var x = b.x * env.width(), y = b.y * env.height() + Math.sin(t * 2 + b.p) * 24, s = b.s, f = Math.sin(t * 12 + b.p) * s * 0.7;
          g.beginPath(); g.moveTo(x, y);
          g.quadraticCurveTo(x - s, y - s - f, x - s * 2, y - f); g.quadraticCurveTo(x - s, y - s * 0.2, x, y + s * 0.5);
          g.quadraticCurveTo(x + s, y - s * 0.2, x + s * 2, y - f); g.quadraticCurveTo(x + s, y - s - f, x, y);
          g.fillStyle = '#2d2238'; g.fill();
          circle(g, x, y, s * 0.35, '#2d2238');
        });
      }
    };
  }

  /* ------------------------------------------------------------------ Easter */

  function popIns(env, max, life, make, paint) {
    var list = [], wait = 0;
    return {
      update: function (dt) {
        wait -= dt;
        if (wait <= 0 && list.length < max) { list.push(make()); wait = rand(0.3, 1.2) / env.options.density; }
        list.forEach(function (p) { p.t += dt; });
        list = list.filter(function (p) { return p.t < life; });
      },
      draw: function (g) {
        list.forEach(function (p) {
          var k = Math.min(1, p.t / 0.6, (life - p.t) / 0.6);
          paint(g, p, Math.max(0, k));
        });
      }
    };
  }

  function eggs(env) {
    return popIns(env, 8, 5, function () {
      var edge = Math.random();
      return {
        t: 0, rot: rand(-0.3, 0.3), c: pick([['#ff8fab', '#fff'], ['#8ecae6', '#ffdd57'], ['#b7e4a0', '#e76f9b'], ['#ffd166', '#6a4c93']]),
        fx: edge < 0.35 ? rand(0.01, 0.1) : edge < 0.7 ? rand(0.9, 0.99) : rand(0.05, 0.95),
        fy: edge < 0.7 ? rand(0.15, 0.92) : rand(0.88, 0.96)
      };
    }, function (g, p, k) {
      g.save(); g.translate(p.fx * env.width(), p.fy * env.height());
      g.rotate(p.rot + Math.sin(p.t * 6) * 0.08); g.scale(k, k);
      g.beginPath(); g.moveTo(0, -22); g.bezierCurveTo(13, -22, 18, 0, 17, 6);
      g.bezierCurveTo(16, 26, -16, 26, -17, 6); g.bezierCurveTo(-18, 0, -13, -22, 0, -22);
      g.fillStyle = p.c[0]; g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.stroke();
      line(g, [-16, 2, -10, -3, -4, 3, 2, -3, 8, 3, 16, -2], p.c[1], 3);
      [-9, 0, 9].forEach(function (x) { circle(g, x, 12, 2.6, p.c[1]); });
      g.restore();
    });
  }

  function bunnies(env) {
    return popIns(env, 2, 4.5, function () {
      return { t: 0, fx: rand(0.08, 0.92) };
    }, function (g, p, k) {
      g.save(); g.translate(p.fx * env.width(), env.height() + 62 - 62 * (k * k * (3 - 2 * k)));
      var fur = '#d9d2ca', edge = '#8d847a', wig = Math.sin(p.t * 5) * 0.08;
      [-1, 1].forEach(function (s) {
        g.save(); g.translate(s * 9, -38); g.rotate(s * (0.18 + wig));
        ellipse(g, 0, -18, 8, 23, edge); ellipse(g, 0, -18, 6.8, 21.8, fur); ellipse(g, 0, -17, 3.4, 16, '#f4a7b9');
        g.restore();
      });
      circle(g, 0, -22, 23, edge); circle(g, 0, -22, 21.8, fur);
      ellipse(g, 0, 16, 28, 26, fur);
      circle(g, -8, -27, 3, '#2b2522'); circle(g, 8, -27, 3, '#2b2522');
      ellipse(g, 0, -18, 3.5, 2.6, '#e76f8a');
      line(g, [-24, -19, -9, -16], edge, 1); line(g, [24, -19, 9, -16], edge, 1);
      line(g, [-23, -11, -9, -13], edge, 1); line(g, [23, -11, 9, -13], edge, 1);
      ellipse(g, -13, -2, 8, 6, '#efe9e2'); ellipse(g, 13, -2, 8, 6, '#efe9e2');
      g.restore();
    });
  }

  /* ------------------------------------------------------------------ effect registry */

  var XMAS = [['12-20', '12-26']];

  // when: default schedule. duration/interval in seconds. motion: skipped for reduced-motion visitors.
  var EFFECTS = {
    snow: { label: 'Falling snow', seasonal: true, motion: true, when: { dates: [['12-01', '02-15']] },
      create: drift({ count: 90, size: [1.5, 4], speed: [25, 70], sway: 22, draw: function (g, p) {
        circle(g, 0, 0, p.size, '#fff'); g.strokeStyle = 'rgba(115,150,200,.6)'; g.lineWidth = 0.8; g.stroke(); } }) },
    snowcaps: { label: 'Snow on buttons, logos and headlines', seasonal: true, when: { dates: [['12-01', '02-15']] }, create: snowcaps },
    'red-theme': { label: 'Red Christmas colour theme', exclusive: 'theme', when: { dates: XMAS }, create: colorTheme('#b3122b', 'rgba(244,197,66,.45)', 'theme') },
    'golden-headlines': { label: 'Golden headlines', when: { dates: XMAS }, create: golden },
    sparkles: { label: 'Sparkles', motion: true, when: { dates: [['12-15', '12-31']] }, create: sparkles },
    gifts: { label: 'Surprise boxes', when: { dates: XMAS }, create: gifts },
    santa: { label: 'Santa flyover', motion: true, when: { dates: XMAS }, duration: 14, interval: [60, 180], probability: 0.7, create: santa },
    moon: { label: 'Full moon', when: { time: ['20:00', '05:00'], fullMoonHours: 36 }, create: moon },
    'easter-eggs': { label: 'Easter eggs', motion: true, when: { easter: [-7, 1] }, create: eggs },
    bunnies: { label: 'Peeking bunnies', motion: true, when: { easter: [-7, 1] }, duration: 12, interval: [30, 90], create: bunnies },
    sun: { label: 'Summer sun', seasonal: true, when: { dates: [['06-21', '09-10']], time: ['09:00', '19:00'] }, create: sun },
    blossoms: { label: 'Spring blossoms', seasonal: true, motion: true, when: { dates: [['03-20', '05-10']] }, duration: 30, probability: 0.6,
      create: drift({ count: 35, size: [4, 7], speed: [25, 55], sway: 35, spin: true, colors: ['#ffc2d9', '#ffaecb', '#ffe0ec'], draw: function (g, p) {
        for (var i = 0; i < 5; i++) { g.rotate(TAU / 5); ellipse(g, 0, -p.size * 0.6, p.size * 0.42, p.size * 0.65, p.color); }
        circle(g, 0, 0, p.size * 0.22, '#f2b134'); } }) },
    leaves: { label: 'Autumn leaves', seasonal: true, motion: true, when: { dates: [['09-23', '11-30']] },
      create: drift({ count: 28, size: [6, 12], speed: [35, 80], sway: 45, spin: true, colors: ['#c1440e', '#e07b00', '#d9a400', '#8c3b1b'], draw: function (g, p) {
        var s = p.size; g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s, -s * 0.2, 0, s); g.quadraticCurveTo(-s, -s * 0.2, 0, -s);
        g.fillStyle = p.color; g.fill(); line(g, [0, -s * 0.7, 0, s * 1.35], '#6b3410', 1); } }) },
    hearts: { label: "Valentine's hearts", motion: true, when: { dates: [['02-14', '02-14']] },
      create: drift({ count: 22, size: [8, 16], speed: [30, 65], sway: 20, up: true, colors: ['#e63962', '#ff7096', '#c9184a'], draw: function (g, p) { heart(g, p.size, p.color); } }) },
    fireworks: { label: "New Year's Eve fireworks", motion: true, when: { dates: [['12-31', '12-31']], time: ['18:00', '02:00'] }, duration: 15, interval: [45, 120], create: fireworks() },
    bats: { label: 'Halloween bats', motion: true, when: { dates: [['10-25', '10-31']], time: ['17:00', '06:00'] }, duration: 14, interval: [40, 100], create: bats },

    ghosts: { label: 'Ghosts', motion: true, when: { dates: [['10-25', '10-31']], time: ['17:00', '06:00'] }, create: ghosts },
    pumpkins: { label: 'Jack-o-lanterns', when: { dates: [['10-20', '10-31']] }, create: pumpkinPatch(true) },
    spider: { label: 'Dangling spider', motion: true, when: { dates: [['10-25', '10-31']] }, duration: 9, interval: [40, 100], create: spider },
    'halloween-theme': { label: 'Orange Halloween theme', exclusive: 'theme', when: { dates: [['10-31', '10-31']] }, create: colorTheme('#c2560c', 'rgba(90,40,140,.45)', 'halloweenTheme') },

    'us-bunting': { label: '4th of July bunting', regions: ['US'], when: { dates: [['07-01', '07-04']] }, create: garland(['#b22234', '#f4f4f4', '#3c3b6e'], 'pennant') },
    'us-fireworks': { label: '4th of July fireworks', regions: ['US'], motion: true, when: { dates: [['07-04', '07-04']], time: ['18:00', '01:00'] }, duration: 15, interval: [30, 90], create: fireworks([355, 225, 45]) },
    turkey: { label: 'Thanksgiving turkey', regions: ['US', 'CA'], motion: true, when: { nth: [11, 4, 4], span: [-1, 1] }, byRegion: { CA: { nth: [10, 1, 2], span: [-2, 0] } }, duration: 16, interval: [30, 90], create: turkey },
    harvest: { label: 'Harvest pumpkins', regions: ['US', 'CA'], when: { nth: [11, 4, 4], span: [-6, 1] }, byRegion: { CA: { nth: [10, 1, 2], span: [-7, 0] } }, create: pumpkinPatch(false) },

    'papel-picado': { label: 'Papel picado (Muertos)', regions: ['MX'], when: { dates: [['10-31', '11-02']] }, create: garland(['#e6007e', '#ff8c00', '#7b2ff7', '#00a6a6', '#f2c200'], 'picado') },
    marigolds: { label: 'Marigold petals', regions: ['MX'], motion: true, when: { dates: [['10-31', '11-02']] },
      create: drift({ count: 40, size: [4, 8], speed: [30, 65], sway: 30, spin: true, colors: ['#ff9f0a', '#ffb703', '#f77f00'], draw: function (g, p) {
        ellipse(g, 0, 0, p.size * 0.55, p.size, p.color); line(g, [0, -p.size * 0.6, 0, p.size * 0.6], '#d96d00', 1); } }) },
    calaveras: { label: 'Sugar skulls', regions: ['MX'], motion: true, when: { dates: [['11-01', '11-02']] }, create: calaveras },
    'mexico-banner': { label: 'Mexican Independence banner', regions: ['MX'], when: { dates: [['09-13', '09-16']] }, create: garland(['#006847', '#f4f4f4', '#ce1126'], 'picado') },
    'mexico-fireworks': { label: 'Mexican Independence fireworks', regions: ['MX'], motion: true, when: { dates: [['09-15', '09-15']], time: ['19:00', '02:00'] }, duration: 15, interval: [30, 90], create: fireworks([145, 355, 45]) },

    'mothers-day': { label: "Mother's Day flowers", when: { nth: [5, 0, 2] }, byRegion: { MX: { dates: [['05-10', '05-10']] }, GB: { easter: [-21, -21] } }, create: flowers },
    'fathers-day': { label: "Father's Day balloons", motion: true, when: { nth: [6, 0, 3] }, byRegion: { DE: { easter: [39, 39] } },
      create: drift({ count: 14, size: [12, 18], speed: [35, 60], sway: 18, up: true, colors: ['#2563eb', '#0f766e', '#d97706', '#475569'], draw: function (g, p) {
        line(g, [0, p.size, 3, p.size * 1.8, -2, p.size * 2.7], '#888', 1); ellipse(g, 0, 0, p.size * 0.8, p.size, p.color); circle(g, -p.size * 0.3, -p.size * 0.35, p.size * 0.18, 'rgba(255,255,255,.6)'); } }) },
    shamrocks: { label: "St. Patrick's shamrocks", regions: ['IE', 'US', 'GB'], motion: true, when: { dates: [['03-17', '03-17']] },
      create: drift({ count: 30, size: [6, 11], speed: [30, 65], sway: 30, spin: true, colors: ['#1b9e4b', '#2bb860', '#137a38'], draw: function (g, p) {
        for (var i = 0; i < 3; i++) { g.rotate(TAU / 3); g.save(); g.translate(0, -p.size * 0.35); heart(g, p.size * 0.65, p.color); g.restore(); }
        line(g, [0, 0, 2, p.size * 1.2], '#137a38', 1.5); } }) },
    carnival: { label: 'Carnival confetti', regions: ['DE', 'AT', 'CH'], motion: true, when: { easter: [-52, -47] },
      create: drift({ count: 110, size: [3, 6], speed: [45, 100], sway: 30, spin: true, colors: ['#ff4d6d', '#ffd34d', '#4cc9f0', '#7bd88f', '#b388ff'], draw: function (g, p) {
        g.fillStyle = p.color; g.fillRect(-p.size / 2, -p.size, p.size, p.size * 1.8 * Math.abs(Math.cos(p.phase * 2))); } }) },
    'st-martin': { label: "St. Martin's lanterns", regions: ['DE', 'AT'], when: { dates: [['11-09', '11-11']], time: ['16:00', '22:00'] }, create: lanterns(['#f28c28', '#e6b800', '#4f9d5d', '#d1495b']) },
    oktoberfest: { label: 'Oktoberfest bunting', regions: ['DE'], when: { dates: [['09-18', '10-03']] }, create: garland(['#1e6fc4', '#f4f4f4'], 'pennant') },
    'lunar-new-year': { label: 'Lunar New Year lanterns', regions: ['CN', 'HK', 'TW', 'SG'],
      when: { on: ['2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03'], span: [-1, 2] }, create: lanterns(['#d7131f']) }
  };

  // Occasion groups, used by the playground and by Seasons.demo({ group }).
  var GROUPS = {
    'Winter and Christmas': ['snow', 'snowcaps', 'red-theme', 'golden-headlines', 'sparkles', 'gifts', 'santa', 'fireworks'],
    'Spring and summer': ['easter-eggs', 'bunnies', 'blossoms', 'sun', 'leaves', 'moon'],
    'Halloween': ['pumpkins', 'ghosts', 'bats', 'spider', 'halloween-theme'],
    'United States': ['us-bunting', 'us-fireworks', 'turkey', 'harvest', 'leaves'],
    'Mexico': ['papel-picado', 'marigolds', 'calaveras', 'mexico-banner', 'mexico-fireworks'],
    'Family and friends': ['hearts', 'mothers-day', 'fathers-day'],
    'Around the world': ['shamrocks', 'carnival', 'st-martin', 'oktoberfest', 'lunar-new-year']
  };

  var CSS = [
    '.ssn-canvas{position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none}',
    '.ssn-gold{background-image:linear-gradient(100deg,#8a5a00 0%,#c8961e 30%,#ffe58a 45%,#c8961e 60%,#8a5a00 100%)!important;background-size:250% 100%!important;-webkit-background-clip:text!important;background-clip:text!important;-webkit-text-fill-color:transparent!important;animation:ssn-shine 4s linear infinite}',
    '.ssn-gold-soft{color:#b8860b!important;text-shadow:0 0 8px rgba(255,210,80,.6)!important}',
    '@keyframes ssn-shine{from{background-position:100% 0}to{background-position:-150% 0}}',
    '.ssn-theme-btn{background-color:var(--ssn-theme)!important;background-image:none!important;border-color:var(--ssn-theme-edge)!important;color:#fff!important}',
    '.ssn-theme-text{color:var(--ssn-theme)!important}',
    '.ssn-vignette{position:fixed;inset:0;pointer-events:none;box-shadow:inset 0 0 90px var(--ssn-theme-edge);border-top:5px solid var(--ssn-theme)}',
    '.ssn-gift{position:fixed;bottom:4px;width:52px;height:52px;padding:0;border:0;background:none;cursor:pointer;animation:ssn-wiggle 3s ease-in-out infinite}',
    '.ssn-gift svg{overflow:visible}',
    '.ssn-lid{transition:transform .25s;transform-origin:8px 20px}',
    '.ssn-open .ssn-lid{transform:translateY(-10px) rotate(-28deg)}',
    '@keyframes ssn-wiggle{0%,80%,100%{transform:rotate(0)}85%{transform:rotate(-9deg)}92%{transform:rotate(9deg)}}',
    '.ssn-toggle{position:fixed;right:8px;bottom:8px;font:12px system-ui,sans-serif;padding:5px 9px;border-radius:99px;border:1px solid #8886;background:#fff;color:#222;cursor:pointer}',
    '@media (prefers-reduced-motion:reduce){.ssn-gold,.ssn-gift{animation:none}}',
    '@media print{.ssn-canvas,.ssn-vignette,.ssn-gift,.ssn-toggle{display:none!important}}'
  ].join('\n');

  var DEFAULTS = {
    allow: 'all',
    effects: {},                 // per effect: { when, probability, duration, interval }
    hemisphere: 'north',
    region: null,                // 'US', 'MX', 'DE', ... or a list, or 'auto' (browser language)
    halloweenTheme: {},
    density: 1,
    zIndex: 2147483000,
    autoStart: true,
    reducedMotion: 'respect',    // or 'ignore'
    toggle: false,               // show an on/off button to visitors
    toggleLabels: ['Effects off', 'Effects on'],
    urlTrigger: false,           // ?season=santa,snow or ?season-date=2027-03-28T12:00
    styleNonce: null,
    onGiftOpen: null,
    theme: {},                   // your CSS variables, e.g. { '--brand-color': '#b3122b' }
    selectors: {
      buttons: 'button, [role="button"], input[type="submit"], input[type="button"], .btn, .button',
      logos: '.logo, [class*="logo"] img, [class*="logo"] svg, header img, [data-season-logo]',
      headlines: 'h1, h2'
    }
  };

  /* ------------------------------------------------------------------ runtime */

  var state = null;

  function freshState() {
    return {
      options: null, allowed: [], running: {}, plan: {}, canvas: null, g: null, style: null, toggle: null,
      frame: 0, timer: 0, last: 0, offset: 0, targets: [], scannedAt: 0, disabled: false, started: false,
      demo: null, cleanups: []
    };
  }

  function warn(msg, err) { if (win.console) win.console.warn('[seasons] ' + msg, err || ''); }
  function now() { return new Date(Date.now() + (state ? state.offset : 0)); }
  function store(key, value) {
    try {
      if (value === undefined) return win.localStorage.getItem(key);
      win.localStorage.setItem(key, value);
    } catch (e) { /* storage blocked: carry on without it */ }
    return null;
  }
  function visitorSeed() {
    var s = store('ssn-seed');
    if (!s) { s = String(Math.random()).slice(2); store('ssn-seed', s); }
    return s;
  }
  function reduced() {
    return state.options.reducedMotion === 'respect' && !!win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function regionList() {
    var r = state.options.region;
    if (r === 'auto') {
      var m = /-([A-Z]{2})\b/.exec((win.navigator && win.navigator.language) || '');
      r = m ? m[1] : null;
    }
    return r ? [].concat(r).map(function (c) { return String(c).toUpperCase(); }) : [];
  }

  /** The default schedule(s) for this site's region; none for a national day elsewhere. */
  function defaultWhen(def) {
    var mine = regionList();
    var serves = mine.filter(function (c) { return !def.regions || def.regions.indexOf(c) >= 0; });
    if (def.regions && !serves.length) return [];
    if (!serves.length) return [def.when];
    return serves.map(function (c) { return (def.byRegion && def.byRegion[c]) || def.when; });
  }

  function scheduled(name, date) {
    var def = EFFECTS[name];
    return settings(name).whens.some(function (w) { return matches(w, date, state.options.hemisphere, def.seasonal); });
  }

  function settings(name) {
    var def = EFFECTS[name], user = state.options.effects[name] || {};
    function pickOne(key, fallback) { return user[key] !== undefined ? user[key] : def[key] !== undefined ? def[key] : fallback; }
    return {
      whens: user.when ? [user.when] : defaultWhen(def), probability: pickOne('probability', 1),
      duration: pickOne('duration', null), interval: pickOne('interval', null)
    };
  }

  function validate(name, s) {
    s.whens.forEach(function (w) { validateWhen(name, w || {}); });
    if (!(s.probability >= 0 && s.probability <= 1)) throw new Error(name + ': probability must be between 0 and 1');
  }

  function validateWhen(name, w) {
    (w.dates || []).forEach(function (r) {
      r.forEach(function (d) { if (!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d)) throw new Error(name + ': bad date "' + d + '", use "MM-DD"'); });
    });
    (w.time || []).forEach(minutes);
    Object.keys(w).forEach(function (k) {
      if (['dates', 'easter', 'time', 'fullMoonHours', 'nth', 'on', 'span'].indexOf(k) < 0) warn(name + ': unknown "when" key "' + k + '"');
    });
  }

  function ensureStyle() {
    if (state.style) return;
    var st = doc.createElement('style');
    st.setAttribute('data-seasons', '');
    if (state.options.styleNonce) st.setAttribute('nonce', state.options.styleNonce);
    st.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(st);
    state.style = st;
  }

  function ensureCanvas() {
    if (state.canvas) return;
    var c = doc.createElement('canvas');
    c.className = 'ssn-canvas';
    c.setAttribute('aria-hidden', 'true');
    c.style.zIndex = state.options.zIndex;
    doc.body.appendChild(c);
    state.canvas = c;
    state.g = c.getContext('2d');
    resize();
  }

  function resize() {
    if (!state || !state.canvas) return;
    var dpr = Math.min(2, win.devicePixelRatio || 1);
    state.canvas.width = Math.round(win.innerWidth * dpr);
    state.canvas.height = Math.round(win.innerHeight * dpr);
    state.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function query(selector, scope) {
    try { return Array.prototype.slice.call((scope || doc).querySelectorAll(selector)); }
    catch (e) { warn('invalid selector: ' + selector); return []; }
  }

  function scanTargets() {
    var sel = state.options.selectors, seen = [], out = [];
    [['button', sel.buttons], ['logo', sel.logos], ['headline', sel.headlines], ['button', '[data-season-target]']].forEach(function (pair) {
      query(pair[1]).forEach(function (el) {
        if (out.length >= 80 || seen.indexOf(el) >= 0) return;
        seen.push(el);
        if (el.closest('[data-season-ignore], .ssn-gift, .ssn-toggle')) return;
        var s = win.getComputedStyle(el);
        if (s.visibility === 'hidden' || s.opacity === '0') return;
        out.push({ el: el, type: pair[0], seed: (out.length + 1) * 0.618, fontSize: parseFloat(s.fontSize) || 16, radius: parseFloat(s.borderTopLeftRadius) || 0 });
      });
    });
    state.targets = out;
  }

  /** Current viewport rectangles of decoratable elements; hidden or covered ones are skipped. */
  function visibleTargets() {
    var t = performance.now();
    if (t - state.scannedAt > 1500) { scanTargets(); state.scannedAt = t; }
    var vw = win.innerWidth, vh = win.innerHeight, out = [];
    state.targets.forEach(function (item) {
      if (!item.el.isConnected) return;
      var r = item.el.getBoundingClientRect(), origin = r, glyphs = null;
      if (item.type === 'headline') {
        var key = Math.round(r.width) + 'x' + Math.round(r.height) + item.el.textContent;
        if (item.key !== key) { item.glyphs = measureGlyphs(item.el); item.key = key; }
        glyphs = item.glyphs;
        if (!glyphs.length) return;
        var left = Infinity, right = -Infinity;           // hug the text, not the full-width block
        glyphs.forEach(function (c) { left = Math.min(left, c.x - c.w / 2); right = Math.max(right, c.x + c.w / 2); });
        r = { left: origin.left + left, top: origin.top + glyphs[0].y, width: right - left, height: item.fontSize };
      }
      if (r.width < 16 || r.height < 8 || r.top > vh || r.top + r.height < 0 || r.left > vw || r.left + r.width < 0) return;
      var px = Math.min(vw - 1, Math.max(0, r.left + r.width / 2)), py = Math.min(vh - 1, Math.max(0, r.top + r.height / 2));
      var hit = doc.elementFromPoint(px, py);
      if (hit && hit !== item.el && !item.el.contains(hit) && !hit.contains(item.el) && !hit.closest('.ssn-gift, .ssn-toggle, .ssn-vignette')) return;
      out.push({ type: item.type, seed: item.seed, fontSize: item.fontSize, radius: item.radius, rect: r, origin: origin, glyphs: glyphs });
    });
    return out;
  }

  function makeEnv(run, targetsCache) {
    return {
      options: state.options,
      duration: run.duration,
      width: function () { return win.innerWidth; },
      height: function () { return win.innerHeight; },
      targets: function () { return targetsCache.list || (targetsCache.list = visibleTargets()); },
      node: function (tag, className) {
        var n = doc.createElement(tag);
        n.className = className;
        n.style.zIndex = state.options.zIndex;
        doc.body.appendChild(n);
        run.undo.push(function () { n.remove(); });
        return n;
      },
      decorate: function (selector, classFor) {
        query(selector).forEach(function (el) {
          if (el.closest('[data-season-ignore], .ssn-gift, .ssn-toggle')) return;
          var cls = classFor(el);
          if (el.classList.contains(cls)) return;
          el.classList.add(cls);
          run.undo.push(function () { el.classList.remove(cls); });
        });
      },
      cssVariables: function (vars) {
        var rootStyle = doc.documentElement.style;
        Object.keys(vars || {}).forEach(function (k) {
          var before = rootStyle.getPropertyValue(k);
          rootStyle.setProperty(k, vars[k]);
          run.undo.push(function () { if (before) rootStyle.setProperty(k, before); else rootStyle.removeProperty(k); });
        });
      },
      timeout: function (fn, ms) {
        var id = win.setTimeout(fn, ms);
        run.undo.push(function () { win.clearTimeout(id); });
      }
    };
  }

  var cache = { list: null };

  function rivals(name) {
    var group = EFFECTS[name].exclusive;
    return group ? Object.keys(state.running).filter(function (n) { return n !== name && EFFECTS[n].exclusive === group; }) : [];
  }

  function start(name, durationMs, source) {
    stopRun(name);
    rivals(name).forEach(stopRun);                       // e.g. only one colour theme at a time
    ensureStyle(); ensureCanvas();
    var run = { name: name, duration: durationMs, source: source, age: 0, undo: [] };
    state.running[name] = run;
    try { run.fx = EFFECTS[name].create(makeEnv(run, cache)) || {}; }
    catch (e) { warn('effect "' + name + '" failed to start', e); stopRun(name); return false; }
    if (!state.frame) { state.last = 0; state.frame = win.requestAnimationFrame(loop); }
    return true;
  }

  function stopRun(name) {
    var run = state.running[name];
    if (!run) return;
    delete state.running[name];
    try { if (run.fx && run.fx.destroy) run.fx.destroy(); } catch (e) { warn(name + ' cleanup failed', e); }
    for (var i = run.undo.length - 1; i >= 0; i--) run.undo[i]();
  }

  function loop(time) {
    state.frame = 0;
    var dt = state.last ? Math.min(0.05, (time - state.last) / 1000) : 0.016;
    state.last = time;
    cache.list = null;
    var g = state.g, names = Object.keys(state.running);
    g.clearRect(0, 0, win.innerWidth, win.innerHeight);
    names.forEach(function (name) {
      var run = state.running[name];
      if (!run) return;
      run.age += dt * 1000;
      if (run.duration && run.age >= run.duration) { stopRun(name); return; }
      try {
        if (run.fx.update) run.fx.update(dt);
        if (run.fx.draw) {
          g.save();
          var fade = Math.min(1, run.age / 700, run.duration ? (run.duration - run.age) / 700 : 1);
          g.globalAlpha = Math.max(0, fade);
          run.fx.draw(g);
          g.restore();
        }
      } catch (e) { g.restore(); warn('effect "' + name + '" stopped after an error', e); stopRun(name); }
    });
    if (Object.keys(state.running).length) state.frame = win.requestAnimationFrame(loop);
    else g.clearRect(0, 0, win.innerWidth, win.innerHeight);
  }

  /** Scheduler, once per second: starts and ends effects according to their settings. */
  function tick() {
    if (!state || state.disabled || doc.hidden || state.demo) return;
    var date = now(), stamp = Date.now();
    state.allowed.forEach(function (name) {
      var s = settings(name), def = EFFECTS[name], run = state.running[name];
      var plan = state.plan[name] || (state.plan[name] = {});
      if (!scheduled(name, date) || (def.motion && reduced())) {
        if (run && run.source === 'schedule') stopRun(name);
        state.plan[name] = {};
        return;
      }
      if (run || plan.suppressed || rivals(name).length) return;
      var ms = s.duration ? s.duration * 1000 : null;
      if (s.interval) {                                   // recurring visit: roll the dice each time
        var lo = s.interval[0] * 1000, hi = s.interval[1] * 1000;
        if (!plan.next) plan.next = stamp + rand(3000, 10000);
        else if (stamp >= plan.next) {
          plan.next = stamp + (ms || 0) + rand(lo, hi);
          if (Math.random() < s.probability) start(name, ms || 15000, 'schedule');
        }
      } else if (!plan.done) {                            // ambient: one stable decision per visitor per day
        if (hash(state.seed + name + dayKey(date)) < s.probability) start(name, ms, 'schedule');
        plan.done = !!ms || !state.running[name];
      }
    });
  }

  function known(name) {
    if (!EFFECTS[name]) { warn('unknown effect "' + name + '". Available: ' + Object.keys(EFFECTS).join(', ')); return false; }
    return true;
  }

  function ready() { return !!(state && state.started); }

  function setDisabled(off, persist) {
    state.disabled = off;
    if (persist) store('ssn-off', off ? '1' : '0');
    if (off) { cancelDemo(); Object.keys(state.running).forEach(stopRun); }
    state.plan = {};
    if (state.toggle) state.toggle.textContent = state.options.toggleLabels[off ? 1 : 0];
    if (!off) tick();
  }

  function cancelDemo() {
    if (!state || !state.demo) return;
    var demo = state.demo;
    state.demo = null;
    win.clearTimeout(demo.timer);
    if (demo.current) stopRun(demo.current);
    demo.resolve();
  }

  function onReady(fn) {
    if (doc.body) fn();
    else doc.addEventListener('DOMContentLoaded', fn, { once: true });
  }

  function boot() {
    state.started = true;
    state.seed = visitorSeed();
    function listen(target, type, fn) {
      target.addEventListener(type, fn);
      state.cleanups.push(function () { target.removeEventListener(type, fn); });
    }
    listen(win, 'resize', function () { resize(); state.scannedAt = 0; });
    listen(doc, 'visibilitychange', function () { state.last = 0; if (!doc.hidden) tick(); });
    ensureStyle();
    if (state.options.toggle) {
      var b = doc.createElement('button');
      b.type = 'button'; b.className = 'ssn-toggle'; b.style.zIndex = state.options.zIndex + 1;
      b.addEventListener('click', function () { setDisabled(!state.disabled, true); });
      doc.body.appendChild(b);
      state.toggle = b;
    }
    setDisabled(store('ssn-off') === '1', false);
    if (state.options.urlTrigger) {
      var params = new URLSearchParams(win.location.search);
      if (params.get('season-date')) api.simulate(params.get('season-date'));
      if (params.get('season')) params.get('season').split(',').forEach(function (n) { api.trigger(n.trim()); });
    }
    if (state.options.autoStart) {
      state.timer = win.setInterval(tick, 1000);
      tick();
    }
  }

  var api = {
    version: '1.1.0',

    /** Configure and start. Calling it again replaces the previous setup. */
    init: function (config) {
      if (!doc) return api;                               // server-side rendering: do nothing
      api.destroy();
      config = config || {};
      state = freshState();
      var o = {};
      Object.keys(DEFAULTS).forEach(function (k) { o[k] = config[k] !== undefined ? config[k] : DEFAULTS[k]; });
      o.selectors = Object.assign({}, DEFAULTS.selectors, config.selectors);
      Object.keys(config).forEach(function (k) { if (!(k in DEFAULTS)) warn('unknown option "' + k + '"'); });
      state.options = o;
      Object.keys(o.effects).forEach(known);
      var allow = o.allow === 'all' ? Object.keys(EFFECTS) : [].concat(o.allow);
      state.allowed = allow.filter(known).filter(function (name) {
        try { validate(name, settings(name)); return true; }
        catch (e) { warn('"' + name + '" disabled: ' + e.message); return false; }
      });
      var mine = state;
      onReady(function () { if (state === mine) boot(); });
      return api;
    },

    /** Show an effect now, ignoring its schedule. options: { duration: seconds | null } */
    trigger: function (name, options) {
      if (state && !state.started) {                      // called from <head>: run once the page exists
        onReady(function () { api.trigger(name, options); });
        return true;
      }
      if (!ready() || !known(name)) return false;
      if (state.allowed.indexOf(name) < 0) { warn('"' + name + '" is not in the allow list'); return false; }
      if (state.disabled) { warn('effects are switched off; call Seasons.enable()'); return false; }
      var seconds = options && options.duration !== undefined ? options.duration : settings(name).duration;
      return start(name, seconds ? seconds * 1000 : null, 'manual');
    },

    stop: function (name) {
      if (!ready()) return;
      stopRun(name);
      state.plan[name] = { suppressed: true };            // stays off until its window ends or reload
    },

    stopAll: function () {
      if (!ready()) return;
      cancelDemo();
      state.allowed.forEach(api.stop);
      Object.keys(state.running).forEach(stopRun);
    },

    /** Play effects one after another. options: { seconds, only: [names], onStep(name, i, total) } */
    demo: function (options) {
      if (!ready() || state.disabled) return Promise.resolve();
      options = options || {};
      cancelDemo();
      Object.keys(state.running).forEach(stopRun);
      var names = (options.only || GROUPS[options.group] || state.allowed).filter(function (n) { return state.allowed.indexOf(n) >= 0; });
      var seconds = options.seconds || 6, i = 0;
      return new Promise(function (resolve) {
        var demo = state.demo = { resolve: resolve, timer: 0, current: null };
        (function next() {
          if (state.demo !== demo) return;
          if (demo.current) stopRun(demo.current);
          if (i >= names.length) { state.demo = null; state.plan = {}; resolve(); return; }
          demo.current = names[i];
          if (options.onStep) options.onStep(names[i], i, names.length);
          start(names[i], seconds * 1000, 'manual');
          i++;
          demo.timer = win.setTimeout(next, seconds * 1000);
        })();
      });
    },

    /** Pretend it is another moment, e.g. simulate('2027-03-28T12:00'). simulate(null) resets. */
    simulate: function (date) {
      if (!ready()) return;
      var t = date == null ? Date.now() : new Date(date).getTime();
      if (isNaN(t)) { warn('invalid date: ' + date); return; }
      cancelDemo();
      Object.keys(state.running).forEach(stopRun);
      state.offset = t - Date.now();
      state.plan = {};
      tick();
    },

    /** Which allowed effects have a matching schedule at the given moment (ignores probability). */
    due: function (date) {
      if (!state) return [];
      var d = date == null ? now() : new Date(date);
      return state.allowed.filter(function (n) { return scheduled(n, d); });
    },

    /** Occasion groups: { 'Halloween': ['pumpkins', ...], ... } */
    groups: function () { return JSON.parse(JSON.stringify(GROUPS)); },

    list: function () {
      return Object.keys(EFFECTS).map(function (name) {
        return { name: name, label: EFFECTS[name].label || name,
          allowed: !!state && state.allowed.indexOf(name) >= 0, running: !!state && !!state.running[name] };
      });
    },

    /** Add your own effect. def = { label, when, duration, interval, probability, motion, create(env) } */
    register: function (name, def) {
      if (!def || typeof def.create !== 'function') throw new Error('register: def.create(env) is required');
      EFFECTS[name] = def;
      if (state && state.options.allow === 'all' && state.allowed.indexOf(name) < 0) state.allowed.push(name);
      else if (state && [].concat(state.options.allow).indexOf(name) >= 0 && state.allowed.indexOf(name) < 0) state.allowed.push(name);
      return api;
    },

    enable: function () { if (ready()) setDisabled(false, true); },
    disable: function () { if (ready()) setDisabled(true, true); },

    /** Remove every trace from the page. */
    destroy: function () {
      if (!state) return;
      cancelDemo();
      Object.keys(state.running).forEach(stopRun);
      win.clearInterval(state.timer);
      if (state.frame) win.cancelAnimationFrame(state.frame);
      state.cleanups.forEach(function (fn) { fn(); });
      [state.canvas, state.style, state.toggle].forEach(function (n) { if (n) n.remove(); });
      state = null;
    },

    _internals: { nthWeekday: nthWeekday, matches: matches, easterSunday: easterSunday, fullMoonTime: fullMoonTime, hoursFromFullMoon: hoursFromFullMoon }
  };

  // <script src="seasons.js" data-seasons-auto data-allow="snow,santa"></script> needs no code at all.
  var tag = doc && doc.currentScript;
  if (tag && tag.hasAttribute('data-seasons-auto')) {
    var list = tag.getAttribute('data-allow');
    api.init(list ? { allow: list.split(',').map(function (s) { return s.trim(); }) } : {});
  }

  return api;
});
