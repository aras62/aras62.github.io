// Small looping scenes for the research topics. Each <svg data-scene="name"> is filled in here.
// Every track in a scene shares one loop length, so they stay in step. Scenes pause when off screen.
// To use a real video instead, replace the <svg> in index.html with a <video> (see README.md).
(function scenes() {
  const NS = "http://www.w3.org/2000/svg";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const C = {
    bg: "#f3efe7", line: "#d9d1c2", muted: "#7a7f86", ink: "#1f2732",
    wood: "#e6dcc8", woodEdge: "#cbbd9f", navy: "#13325b", red: "#cd2e3a",
    yellow: "#f0b93a", green: "#2f7d5b", blue: "#3c7dd9", pink: "#d4688f",
    steel: "#9aa3ad", road: "#636c78", wall: "#e9e3d7",
  };
  const MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';

  function make(parent, tag, attrs = {}, html) {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (html != null) node.innerHTML = html;
    parent.appendChild(node);
    return node;
  }

  // A clock for one scene. points are [seconds, value, easing?].
  function clock(dur) {
    const anims = [];
    const ms = dur * 1000;
    function add(node, frames) {
      const a = node.animate(frames, { duration: ms, iterations: Infinity });
      anims.push(a);
      return a;
    }

    // Values glide from point to point.
    function track(node, prop, points, easing = "ease-in-out") {
      const frames = [];
      if (points[0][0] > 0) frames.push({ offset: 0, [prop]: points[0][1], easing: "linear" });
      for (const [t, v, e] of points) frames.push({ offset: Math.min(1, t / dur), [prop]: v, easing: e || easing });
      if (points.at(-1)[0] < dur) frames.push({ offset: 1, [prop]: points.at(-1)[1] });
      return add(node, frames);
    }

    // Values jump at each time. The first point should be at 0.
    function steps(node, prop, points) {
      const frames = [{ offset: 0, [prop]: points[0][1] }];
      for (let i = 1; i < points.length; i++) {
        const at = Math.min(1, points[i][0] / dur);
        frames.push({ offset: at, [prop]: points[i - 1][1] }, { offset: at, [prop]: points[i][1] });
      }
      frames.push({ offset: 1, [prop]: points.at(-1)[1] });
      return add(node, frames);
    }

    return { track, steps, anims, dur };
  }

  const ease = k => k * k * (3 - 2 * k);

  // Points along an SVG path between t0 and t1, with heading angles.
  function along(svg, d, t0, t1, { n = 28, easeFn = ease, offset = 0 } = {}) {
    const p = make(svg, "path", { d, fill: "none", stroke: "none" });
    const len = p.getTotalLength();
    const out = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n, at = easeFn(k) * len;
      const a = p.getPointAtLength(Math.max(0, at - 0.5)), b = p.getPointAtLength(Math.min(len, at + 0.5));
      const pt = p.getPointAtLength(at);
      out.push({ t: t0 + (t1 - t0) * k, x: pt.x, y: pt.y + offset, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI });
    }
    p.remove();
    return out;
  }

  const xy = (x, y) => `${x.toFixed(1)}px ${y.toFixed(1)}px`;

  // The robot, with its wheels' bottom centre at the group's origin.
  function robot(parent, scale, { arm = false } = {}) {
    const mover = make(parent, "g", { class: "s-bot" });
    const extra = make(mover, "g");
    const flip = make(mover, "g");
    const body = make(flip, "g", { transform: `scale(${scale}) translate(-60 -124)` }, Bot.markup({ arm }));
    const faces = {};
    for (const f of ["normal", "look", "think", "happy"]) faces[f] = body.querySelector(`.face-${f}`);
    const bubbles = {};
    const top = -124 * scale;
    for (const sym of ["?", "!", "…"]) {
      const g = make(mover, "g", { opacity: 0 });
      make(g, "rect", { x: -42 * scale - 26, y: top - 14, width: 26, height: 20, rx: 10, fill: "#fffdf8", stroke: C.line });
      make(g, "circle", { cx: -42 * scale - 3, cy: top + 8, r: 3, fill: "#fffdf8", stroke: C.line });
      make(g, "text", { x: -42 * scale - 13, y: top + 1, "text-anchor": "middle", "font-family": MONO, "font-weight": 700, "font-size": 13, fill: C.navy }, sym);
      bubbles[sym] = g;
    }
    return { mover, flip, extra, faces, bubbles, wheels: [...body.querySelectorAll(".bot-wheel")] };
  }

  function faceTrack(tl, bot, points) {
    for (const [name, node] of Object.entries(bot.faces)) {
      tl.steps(node, "opacity", points.map(([t, f]) => [t, f === name ? 1 : 0]));
    }
  }

  function bubbleTrack(tl, bot, points) {
    for (const [sym, node] of Object.entries(bot.bubbles)) {
      tl.steps(node, "opacity", points.map(([t, s]) => [t, s === sym ? 1 : 0]));
    }
  }

  function wheelTrack(tl, bot, points) {
    bot.wheels.forEach(w => tl.track(w, "rotate", points.map(([t, deg, e]) => [t, `${deg}deg`, e])));
  }

  function backdrop(svg, fill = C.bg) {
    make(svg, "rect", { width: 400, height: 250, fill });
  }

  function label(parent, x, y, text, attrs = {}) {
    return make(parent, "text", { x, y, "font-family": MONO, "font-size": 10, fill: C.muted, ...attrs }, text);
  }

  // Top-down car centred on the origin, facing +x.
  function car(parent, color, { ghost = false } = {}) {
    const g = make(parent, "g");
    if (ghost) {
      make(g, "rect", { x: -15, y: -8.5, width: 30, height: 17, rx: 4.5, fill: "none", stroke: color, "stroke-width": 1.6, "stroke-dasharray": "3 2.5" });
    } else {
      make(g, "rect", { x: -15, y: -8.5, width: 30, height: 17, rx: 4.5, fill: color });
      make(g, "rect", { x: 3, y: -6, width: 6, height: 12, rx: 2, fill: "#fff", opacity: 0.6 });
      make(g, "rect", { x: -11.5, y: -6, width: 4, height: 12, rx: 1.5, fill: "#fff", opacity: 0.4 });
    }
    return g;
  }

  const SCENES = {
    // Picking the right object as clutter piles up (evaluation, data, safe manipulation).
    clutter(svg) {
      const tl = clock(11);
      backdrop(svg);
      // Gantry and table
      make(svg, "rect", { x: 26, y: 84, width: 4, height: 118, fill: "#cfc7b8" });
      make(svg, "rect", { x: 370, y: 84, width: 4, height: 118, fill: "#cfc7b8" });
      make(svg, "rect", { x: 20, y: 78, width: 360, height: 6, rx: 3, fill: C.steel });
      make(svg, "rect", { x: 0, y: 200, width: 400, height: 50, fill: C.wood });
      make(svg, "rect", { x: 0, y: 200, width: 400, height: 3, fill: C.woodEdge });

      // Clutter meter on the table front
      label(svg, 20, 232, "clutter");
      const segs = [0, 1, 2, 3, 4, 5].map(i => {
        make(svg, "rect", { x: 72 + i * 13, y: 224, width: 9, height: 9, rx: 2, fill: "#d3c6ac" });
        return make(svg, "rect", { x: 72 + i * 13, y: 224, width: 9, height: 9, rx: 2, fill: [C.yellow, C.yellow, "#eda534", "#e8862f", "#dd5a33", C.red][i], opacity: 0 });
      });
      const ok = make(svg, "g", { opacity: 0 });
      label(ok, 160, 232, "picked ✓", { fill: C.green, "font-weight": 600 });

      // Target and distractors
      const target = make(svg, "g");
      make(target, "rect", { x: 237, y: 174, width: 26, height: 26, rx: 5, fill: C.red });
      make(target, "circle", { cx: 250, cy: 187, r: 4, fill: "#fff", opacity: 0.85 });
      const pop = (draw) => {
        const g = make(svg, "g", { class: "pop" });
        draw(g);
        return g;
      };
      const ds = [
        pop(g => make(g, "rect", { x: 150, y: 180, width: 28, height: 20, rx: 3, fill: C.green })),
        pop(g => { make(g, "rect", { x: 196, y: 168, width: 22, height: 32, rx: 4, fill: C.blue }); make(g, "ellipse", { cx: 207, cy: 169, rx: 11, ry: 3.5, fill: "#6fa2ea" }); }),
        pop(g => make(g, "circle", { cx: 300, cy: 188, r: 12, fill: C.yellow })),
        pop(g => make(g, "path", { d: "M318 200 L330 171 L342 200 Z", fill: C.pink })),
        pop(g => { make(g, "rect", { x: 222, y: 158, width: 10, height: 42, rx: 3, fill: "#8b96a3" }); make(g, "rect", { x: 224, y: 152, width: 6, height: 8, rx: 1.5, fill: "#6b7683" }); }),
        pop(g => make(g, "rect", { x: 266, y: 184, width: 22, height: 16, rx: 3, fill: C.navy })),
      ];
      const popAt = [0.4, 0.7, 1.0, 1.3, 1.6, 1.9];
      ds.forEach((d, i) => {
        const t = popAt[i];
        tl.track(d, "scale", [[0, "0"], [t, "0"], [t + 0.24, "1.15"], [t + 0.36, "1"], [9.4, "1"], [9.8, "0"]]);
        tl.steps(segs[i], "opacity", [[0, 0], [t, 1], [9.8, 0]]);
      });

      // Robot on the gantry with a telescoping gripper
      const bot = robot(svg, 0.45);
      const arm = make(bot.extra, "rect", { x: -2.5, y: 0, width: 5, height: 1, fill: C.yellow, class: "arm" });
      const claw = make(bot.extra, "g");
      const fingers = make(claw, "g", { class: "fingers" });
      make(fingers, "path", { d: "M-9 9 Q-10 2 -3 0 M9 9 Q10 2 3 0", fill: "none", stroke: C.yellow, "stroke-width": 4, "stroke-linecap": "round" });
      make(claw, "rect", { x: -6, y: -3, width: 12, height: 5, rx: 2, fill: "#c99a2e" });

      tl.track(bot.mover, "translate", [[0, xy(70, 78)], [2.6, xy(70, 78)], [3.6, xy(205, 78)], [4.5, xy(205, 78)], [5.0, xy(250, 78)], [9.6, xy(250, 78)], [10.6, xy(70, 78)]]);
      tl.steps(bot.flip, "scale", [[0, "1 1"], [9.6, "-1 1"], [10.6, "1 1"]]);
      wheelTrack(tl, bot, [[0, 0], [2.6, 0], [3.6, 540], [4.5, 540], [5.0, 720], [9.6, 720], [10.6, 0]]);
      faceTrack(tl, bot, [[0, "normal"], [2.1, "look"], [3.6, "think"], [4.5, "normal"], [5.0, "happy"], [5.5, "normal"], [7.3, "happy"], [8.1, "normal"]]);
      bubbleTrack(tl, bot, [[0, ""], [3.7, "?"], [4.5, ""], [5.0, "!"], [5.5, ""]]);

      const L = [[0, 8], [5.6, 8], [6.3, 98], [6.6, 98], [7.3, 40], [8.0, 40], [8.6, 98], [8.9, 98], [9.5, 8]];
      tl.track(arm, "scale", L.map(([t, v]) => [t, `1 ${v}`]));
      tl.track(claw, "translate", L.map(([t, v]) => [t, `0px ${v}px`]));
      tl.track(fingers, "scale", [[0, "1 1"], [6.3, "1 1"], [6.5, "0.55 1"], [8.6, "0.55 1"], [8.8, "1 1"]]);
      tl.track(target, "translate", [[0, "0px 0px"], [6.6, "0px 0px"], [7.3, "0px -58px"], [8.0, "0px -58px"], [8.6, "0px 0px"]]);
      tl.steps(ok, "opacity", [[0, 0], [7.3, 1], [9.4, 0]]);
      return tl;
    },

    // Predicting where another vehicle will go, then planning around it.
    trajectory(svg) {
      const tl = clock(9);
      backdrop(svg);
      // Blocks
      for (const [x, y, w, h] of [[14, 14, 140, 70], [246, 14, 140, 70], [14, 176, 140, 60], [246, 176, 140, 60]]) {
        make(svg, "rect", { x, y, width: w, height: h, rx: 8, fill: C.wall });
      }
      // Roads
      make(svg, "rect", { x: 0, y: 100, width: 400, height: 60, fill: C.road });
      make(svg, "rect", { x: 170, y: 0, width: 60, height: 250, fill: C.road });
      for (let x = 6; x < 400; x += 22) if (x < 160 || x > 232) make(svg, "rect", { x, y: 129, width: 12, height: 2, fill: "#fff", opacity: 0.7 });
      for (let y = 6; y < 250; y += 22) if (y < 92 || y > 162) make(svg, "rect", { x: 199, y, width: 2, height: 12, fill: "#fff", opacity: 0.7 });
      make(svg, "rect", { x: 200, y: 164, width: 30, height: 3, fill: "#fff", opacity: 0.9 });
      make(svg, "rect", { x: 163, y: 130, width: 3, height: 30, fill: "#fff", opacity: 0.9 });

      // Predicted futures for the red car, drawn from where it slows down
      const futures = [
        { d: "M140 145 C 182 145 215 138 215 100 L 215 -20", p: "58%", lx: 238, ly: 46, w: [5, 9] },
        { d: "M140 145 L 410 145", p: "32%", lx: 352, ly: 136, w: [5, 4.5] },
        { d: "M140 145 C 168 145 185 152 185 178 L 185 270", p: "10%", lx: 140, ly: 222, w: [5, 2] },
      ];
      const fan = make(svg, "g");
      futures.forEach((f, i) => {
        const path = make(fan, "path", { d: f.d, fill: "none", stroke: C.yellow, "stroke-linecap": "round", pathLength: 1, "stroke-dasharray": "1 1", opacity: 0.85 });
        tl.track(path, "strokeDashoffset", [[0, "1"], [0.7, "1"], [1.5, "0"]]);
        tl.track(path, "strokeWidth", [[0, `${f.w[0]}px`], [1.6, `${f.w[0]}px`], [2.4, `${f.w[1]}px`]]);
        tl.track(path, "opacity", i === 0 ? [[0, 0.9], [5.4, 0.9], [6.0, 0]] : [[0, 0.85], [2.8, 0.85], [3.4, 0.12], [5.4, 0.12], [6.0, 0]]);
        const tag = make(fan, "g");
        make(tag, "rect", { x: f.lx - 4, y: f.ly - 11, width: 34, height: 16, rx: 8, fill: "#fff" });
        label(tag, f.lx + 13, f.ly + 1, f.p, { "text-anchor": "middle", fill: C.ink, "font-weight": 600 });
        tl.track(tag, "opacity", [[0, 0], [2.1, 0], [2.5, 1], [5.4, 1], [5.9, 0]]);
      });

      // The red car approaches, slows, then commits to the most likely future
      const red = car(svg, C.red);
      const turn = along(svg, futures[0].d.replace("L 215 -20", "L 215 -30"), 2.7, 5.4, { easeFn: k => 0.5 * k * k + 0.5 * k });
      tl.track(red, "translate", [[0, xy(-30, 145)], [2.5, xy(140, 145), "ease-out"], [2.7, xy(140, 145)], ...turn.map(p => [p.t, xy(p.x, p.y), "linear"])]);
      tl.track(red, "rotate", [[0, "0deg"], [2.7, "0deg"], ...turn.map(p => [p.t, `${p.angle}deg`, "linear"])]);

      // Our car waits at the stop line, then goes once the way is clear
      const ego = make(svg, "g");
      make(ego, "g", { transform: "rotate(-90)" }).append(car(svg, C.navy));
      tl.track(ego, "translate", [[0, xy(215, 290)], [1.4, xy(215, 182), "ease-out"], [5.6, xy(215, 182)], [8.0, xy(215, -40), "ease-in"]]);
      return tl;
    },

    // Will the pedestrian cross? The robot slows, waits, then carries on.
    pedestrian(svg) {
      const tl = clock(10);
      backdrop(svg, "#eef0ee");
      for (const [x, w, h, c] of [[0, 70, 92, "#e3ddd0"], [74, 58, 120, "#dcd4c4"], [136, 90, 80, "#e3ddd0"], [230, 64, 108, "#dcd4c4"], [298, 102, 86, "#e3ddd0"]]) {
        make(svg, "rect", { x, y: 160 - h, width: w, height: h, fill: c });
        for (let wy = 160 - h + 12; wy < 148; wy += 22) for (let wx = x + 10; wx < x + w - 14; wx += 20) make(svg, "rect", { x: wx, y: wy, width: 9, height: 11, rx: 1.5, fill: "#f2eee6" });
      }
      make(svg, "rect", { x: 0, y: 160, width: 400, height: 15, fill: "#d3cbbb" });
      make(svg, "rect", { x: 0, y: 174, width: 400, height: 3, fill: "#b9af9d" });
      make(svg, "rect", { x: 0, y: 177, width: 400, height: 73, fill: C.road });
      for (let y = 183; y < 250; y += 12) make(svg, "rect", { x: 262, y, width: 62, height: 6, fill: "#fff", opacity: 0.8 });
      for (let x = 4; x < 400; x += 30) if (x < 250 || x > 330) make(svg, "rect", { x, y: 212, width: 16, height: 2.5, fill: "#fff", opacity: 0.6 });
      make(svg, "rect", { x: 343, y: 120, width: 3, height: 42, fill: "#7d858f" });
      make(svg, "rect", { x: 333, y: 104, width: 23, height: 23, rx: 3, fill: C.blue });
      make(svg, "path", { d: "M344.5 108 l7 15 h-14 Z", fill: "#fff" });

      // Pedestrian (feet at origin)
      const ped = make(svg, "g");
      const person = make(ped, "g");
      const legA = make(person, "line", { x1: 0, y1: -16, x2: -1, y2: 0, stroke: C.ink, "stroke-width": 4.5, "stroke-linecap": "round", class: "leg" });
      const legB = make(person, "line", { x1: 0, y1: -16, x2: 1, y2: 0, stroke: "#3b4654", "stroke-width": 4.5, "stroke-linecap": "round", class: "leg" });
      make(person, "line", { x1: 0, y1: -33, x2: 0, y2: -16, stroke: C.pink, "stroke-width": 8, "stroke-linecap": "round" });
      make(person, "circle", { cx: 0, cy: -41, r: 6, fill: "#e2b896" });
      const box = make(ped, "g");
      make(box, "rect", { x: -13, y: -51, width: 26, height: 55, rx: 3, fill: "none", stroke: C.yellow, "stroke-width": 2, "stroke-dasharray": "4 3" });
      make(box, "rect", { x: -28, y: -70, width: 56, height: 15, rx: 7.5, fill: "#fffdf8" });
      label(box, -23, -59, "cross", { "font-size": 8.5, fill: C.ink });
      make(box, "rect", { x: 4, y: -65.5, width: 20, height: 6, rx: 3, fill: "#e4ded2" });
      const bar = make(box, "rect", { x: 4, y: -65.5, width: 20, height: 6, rx: 3, fill: C.yellow, class: "bar" });

      tl.track(ped, "translate", [[0, xy(292, 172)], [1.9, xy(292, 172)], [2.4, xy(292, 178)], [3.5, xy(292, 178)], [6.6, xy(292, 320), "linear"], [8.6, xy(292, 320)], [8.6, xy(292, 172)]]);
      tl.track(ped, "scale", [[0, "1"], [3.5, "1"], [6.6, "1.3", "linear"], [8.6, "1.3"], [8.6, "1"]]);
      tl.track(ped, "opacity", [[0, 1], [8.4, 1], [8.6, 0], [8.8, 0], [9.4, 1]]);
      const swing = [[0, 0], [3.5, 0]];
      for (let t = 3.5, s = 1; t < 6.6; t += 0.35, s = -s) swing.push([t + 0.35, s * 20]);
      swing.push([6.8, 0]);
      tl.track(legA, "rotate", swing.map(([t, d]) => [t, `${d}deg`]));
      tl.track(legB, "rotate", swing.map(([t, d]) => [t, `${-d}deg`]));
      tl.track(box, "opacity", [[0, 0], [1.2, 0], [1.3, 1], [6.2, 1], [6.4, 0]]);
      tl.track(bar, "scale", [[0, "0.25 1"], [1.6, "0.25 1"], [2.7, "0.92 1"], [9.5, "0.92 1"], [9.6, "0.25 1"]]);
      tl.track(bar, "fill", [[0, C.yellow], [1.9, C.yellow], [2.7, C.red], [9.5, C.red], [9.6, C.yellow]]);

      // The robot is the car here
      const bot = robot(svg, 0.6);
      tl.track(bot.mover, "translate", [[0, xy(-50, 236)], [2.6, xy(128, 236), "ease-out"], [3.3, xy(168, 236), "ease-out"], [6.7, xy(168, 236)], [8.7, xy(470, 236), "ease-in"]]);
      wheelTrack(tl, bot, [[0, 0], [2.6, 600, "ease-out"], [3.3, 720, "ease-out"], [6.7, 720], [8.7, 1700, "ease-in"]]);
      faceTrack(tl, bot, [[0, "normal"], [1.4, "look"], [2.0, "think"], [3.3, "look"], [6.3, "happy"], [7.4, "normal"]]);
      bubbleTrack(tl, bot, [[0, ""], [2.0, "?"], [2.7, "!"], [3.4, ""]]);
      return tl;
    },

    // Agent-based pedestrian crossing, after Intend-Wait-Cross and Intend-Wait-Perceive-Cross:
    // walk to the curb, wait, scan each lane with a limited field of view, judge time-to-collision, cross when both gaps are safe.
    simulation(svg) {
      const tl = clock(13);
      backdrop(svg);
      for (const [x, w] of [[282, 50], [344, 44]]) make(svg, "rect", { x, y: 24, width: w, height: 42, rx: 6, fill: C.wall });
      for (const [x, w] of [[14, 96], [250, 70], [332, 54]]) make(svg, "rect", { x, y: 196, width: w, height: 40, rx: 6, fill: C.wall });
      make(svg, "rect", { x: 0, y: 78, width: 400, height: 14, fill: "#ddd5c6" });
      make(svg, "rect", { x: 0, y: 168, width: 400, height: 14, fill: "#ddd5c6" });
      make(svg, "rect", { x: 0, y: 92, width: 400, height: 76, fill: C.road });
      for (let x = 6; x < 400; x += 24) make(svg, "rect", { x, y: 129, width: 12, height: 2, fill: "#fff", opacity: 0.7 });

      // Which stage of the decision model the pedestrian is in
      const pills = {};
      let px = 14;
      ["intend", "wait", "perceive", "cross"].forEach((name, i) => {
        const w = name.length * 6.1 + 16;
        make(svg, "rect", { x: px, y: 16, width: w, height: 17, rx: 8.5, fill: "#e6e0d3" });
        label(svg, px + w / 2, 28, name, { "text-anchor": "middle" });
        const on = make(svg, "g", { opacity: 0 });
        make(on, "rect", { x: px, y: 16, width: w, height: 17, rx: 8.5, fill: C.navy });
        label(on, px + w / 2, 28, name, { "text-anchor": "middle", fill: "#fff", "font-weight": 600 });
        pills[name] = on;
        px += w + 13;
        if (i < 3) label(svg, px - 9.5, 28, "›", { fill: C.muted });
      });
      const stages = [[0, "intend"], [2.0, "wait"], [2.4, "perceive"], [3.2, "wait"], [3.6, "perceive"], [4.4, "wait"], [5.2, "perceive"], [6.4, "cross"], [8.8, ""]];
      for (const [name, node] of Object.entries(pills)) tl.steps(node, "opacity", stages.map(([t, s]) => [t, s === name ? 1 : 0]));

      // Traffic: near lane heads east, far lane heads west
      const near = 149, far = 111;
      const drive = (node, y, x0, x1, t0, t1) => tl.track(node, "translate", [[0, xy(x0, y)], [t0, xy(x0, y)], [t1, xy(x1, y), "linear"]]);
      const n1 = car(svg, C.blue), n2 = car(svg, "#5b8fd9");
      const f1 = make(svg, "g"), f2 = make(svg, "g");
      make(f1, "g", { transform: "rotate(180)" }).append(car(svg, C.navy));
      make(f2, "g", { transform: "rotate(180)" }).append(car(svg, "#3f5f8a"));
      drive(n1, near, -40, 440, 1.0, 6.0);
      drive(n2, near, -40, 440, 8.4, 13.0);
      drive(f1, far, 440, -40, 2.6, 7.4);
      drive(f2, far, 440, -40, 9.4, 13.0);

      // What the pedestrian concludes about each gap
      const tag = (parent, x, y, text, color, t0, t1) => {
        const g = make(parent, "g", { opacity: 0 });
        make(g, "rect", { x: x - 25, y: y - 11, width: 50, height: 15, rx: 7.5, fill: "#fff" });
        label(g, x, y, text, { "text-anchor": "middle", fill: color, "font-weight": 600, "font-size": 9 });
        tl.steps(g, "opacity", [[0, 0], [t0, 1], [t1, 0]]);
      };
      tag(n1, 0, -16, "TTC 0.7s", C.red, 2.6, 3.3);
      tag(f1, 0, -16, "TTC 1.0s", C.red, 3.8, 4.5);
      tag(svg, 110, near + 4, "clear ✓", C.green, 5.35, 6.5);
      tag(svg, 290, far + 4, "clear ✓", C.green, 5.95, 6.6);

      // Pedestrians, seen from above
      const person = (parent, color) => {
        const g = make(parent, "g");
        make(g, "ellipse", { cx: 0, cy: 0, rx: 5.4, ry: 9, fill: color });
        make(g, "circle", { cx: 0.8, cy: 0, r: 4.8, fill: "#e2b896" });
        return g;
      };
      const other = make(svg, "g");
      person(other, C.green).setAttribute("transform", "rotate(180)");
      tl.track(other, "translate", [[0, xy(410, 85)], [9.0, xy(-10, 85), "linear"]]);

      const ped = make(svg, "g");
      const L = 118, a = (28 * Math.PI) / 180;
      const cone = make(ped, "path", {
        d: `M0 0 L${(L * Math.cos(a)).toFixed(1)} ${(-L * Math.sin(a)).toFixed(1)} A${L} ${L} 0 0 1 ${(L * Math.cos(a)).toFixed(1)} ${(L * Math.sin(a)).toFixed(1)} Z`,
        fill: C.yellow, opacity: 0,
      });
      const body = person(ped, C.pink);
      tl.track(ped, "translate", [[0, xy(30, 175)], [2.0, xy(200, 175), "ease-out"], [6.6, xy(200, 175)], [8.6, xy(200, 85), "linear"], [10.6, xy(330, 85), "linear"]]);
      tl.track(ped, "opacity", [[0, 0], [0.4, 1], [10.2, 1], [10.8, 0]]);
      tl.track(body, "rotate", [[0, "0deg"], [1.8, "0deg"], [2.1, "-90deg"], [8.5, "-90deg"], [8.8, "0deg"]]);
      tl.track(cone, "rotate", [[0, "-90deg"], [2.4, "-90deg"], [2.6, "-160deg"], [3.6, "-160deg"], [3.8, "-20deg"], [4.4, "-20deg"], [5.2, "-160deg"], [5.8, "-160deg"], [6.0, "-20deg"], [6.4, "-20deg"], [6.6, "-90deg"]]);
      tl.steps(cone, "opacity", [[0, 0], [2.4, 0.28], [3.2, 0], [3.6, 0.28], [4.4, 0], [5.2, 0.28], [6.4, 0]]);
      return tl;
    },

    // Active visual search: decide where to look next until the target is found.
    search(svg) {
      const tl = clock(10);
      backdrop(svg, C.wall);
      make(svg, "rect", { x: 34, y: 34, width: 86, height: 70, rx: 4, fill: "#dbe7ef", stroke: "#cfc6b5", "stroke-width": 4 });
      make(svg, "line", { x1: 77, y1: 34, x2: 77, y2: 104, stroke: "#cfc6b5", "stroke-width": 3 });
      make(svg, "rect", { x: 0, y: 205, width: 400, height: 45, fill: C.wood });
      make(svg, "rect", { x: 0, y: 205, width: 400, height: 3, fill: C.woodEdge });
      // Shelves
      make(svg, "rect", { x: 212, y: 36, width: 4, height: 170, fill: "#b9a57e" });
      make(svg, "rect", { x: 378, y: 36, width: 4, height: 170, fill: "#b9a57e" });
      for (const y of [80, 132, 184]) make(svg, "rect", { x: 212, y, width: 170, height: 5, fill: "#c9b48a" });
      // Objects
      make(svg, "rect", { x: 226, y: 58, width: 9, height: 22, fill: C.navy });
      make(svg, "rect", { x: 236, y: 54, width: 8, height: 26, fill: C.green });
      make(svg, "rect", { x: 245, y: 60, width: 8, height: 20, fill: "#c98d5a" });
      make(svg, "circle", { cx: 300, cy: 69, r: 11, fill: C.yellow });
      make(svg, "rect", { x: 336, y: 62, width: 26, height: 18, rx: 3, fill: C.green });
      make(svg, "rect", { x: 230, y: 106, width: 20, height: 26, rx: 3, fill: C.blue });
      make(svg, "path", { d: "M280 132 L292 106 L304 132 Z", fill: C.pink });
      make(svg, "rect", { x: 334, y: 114, width: 30, height: 18, rx: 3, fill: "#a7adb5" });
      make(svg, "rect", { x: 232, y: 162, width: 28, height: 22, rx: 3, fill: C.navy });
      make(svg, "rect", { x: 274, y: 166, width: 8, height: 18, fill: "#c98d5a" });
      make(svg, "rect", { x: 283, y: 162, width: 8, height: 22, fill: C.blue });
      const mug = make(svg, "g");
      make(mug, "path", { d: "M337 165 q9 1 8 9 q-1 7 -8 7", fill: "none", stroke: C.red, "stroke-width": 3.5 });
      make(mug, "rect", { x: 318, y: 162, width: 20, height: 22, rx: 3, fill: C.red });

      // Heat accumulates where the robot looks
      const defs = make(svg, "defs");
      defs.innerHTML = `<radialGradient id="heat"><stop offset="0" stop-color="#e8442f" stop-opacity=".75"/><stop offset=".45" stop-color="#f0b93a" stop-opacity=".45"/><stop offset="1" stop-color="#f0b93a" stop-opacity="0"/></radialGradient>`;
      const blob = (cx, cy, r) => make(svg, "circle", { cx, cy, r, fill: "url(#heat)", class: "blob" });
      const fix = [
        { x: 300, y: 69, r: 30, t: 1.2, from: 90 },
        { x: 240, y: 118, r: 28, t: 4.2, from: 170 },
        { x: 328, y: 172, r: 38, t: 5.4, from: 170 },
      ];
      fix.forEach(f => {
        const b = blob(f.x, f.y, f.r);
        tl.track(b, "scale", [[0, "0"], [f.t, "0"], [f.t + 0.6, "1"], [8.0, "1"], [8.8, "0"]]);
        tl.track(b, "opacity", [[0, 0], [f.t, 0], [f.t + 0.4, 1], [8.0, 1], [8.8, 0]]);
      });
      const ring = make(svg, "circle", { cx: 328, cy: 173, r: 18, fill: "none", stroke: C.green, "stroke-width": 3, class: "ring" });
      tl.track(ring, "opacity", [[0, 0], [6.0, 0], [6.1, 1], [6.8, 0], [6.9, 1], [7.6, 0]]);
      tl.track(ring, "scale", [[0, "1"], [6.0, "1"], [6.8, "1.6"], [6.85, "1"], [7.6, "1.6"]]);

      // Robot and its gaze
      const bot = robot(svg, 0.6);
      const eyeY = 232 - 42;
      const aim = (bx, f) => {
        const dx = f.x - bx, dy = f.y - eyeY;
        return { rot: `${((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1)}deg`, len: Math.hypot(dx, dy) };
      };
      const cone = make(svg, "path", { d: "M0 0 L1 -0.16 L1 0.16 Z", fill: C.yellow, opacity: 0, class: "cone" });
      svg.insertBefore(cone, bot.mover);
      const [a1, a2, a3] = [aim(90, fix[0]), aim(170, fix[1]), aim(170, fix[2])];
      tl.track(cone, "translate", [[0, xy(90, eyeY)], [2.8, xy(90, eyeY)], [4.0, xy(170, eyeY)], [8.4, xy(170, eyeY)], [9.6, xy(90, eyeY)]]);
      tl.track(cone, "rotate", [[0, a1.rot], [4.0, a1.rot], [4.1, a2.rot], [5.0, a2.rot], [5.5, a3.rot]]);
      tl.track(cone, "scale", [[0, `${a1.len} ${a1.len}`], [4.0, `${a1.len} ${a1.len}`], [4.1, `${a2.len} ${a2.len}`], [5.0, `${a2.len} ${a2.len}`], [5.5, `${a3.len} ${a3.len}`]]);
      tl.track(cone, "opacity", [[0, 0], [0.6, 0], [1.0, 0.3], [2.4, 0.3], [2.7, 0], [4.0, 0], [4.3, 0.3], [7.2, 0.3], [7.6, 0]]);
      tl.track(bot.mover, "translate", [[0, xy(90, 232)], [2.8, xy(90, 232)], [4.0, xy(170, 232)], [8.4, xy(170, 232)], [9.6, xy(90, 232)]]);
      tl.steps(bot.flip, "scale", [[0, "1 1"], [8.4, "-1 1"], [9.6, "1 1"]]);
      wheelTrack(tl, bot, [[0, 0], [2.8, 0], [4.0, 420], [8.4, 420], [9.6, 0]]);
      faceTrack(tl, bot, [[0, "normal"], [1.2, "think"], [2.4, "normal"], [4.4, "think"], [5.9, "happy"], [7.6, "normal"]]);
      bubbleTrack(tl, bot, [[0, ""], [1.6, "?"], [2.4, ""], [4.5, "…"], [5.3, ""], [5.9, "!"], [6.6, ""]]);
      return tl;
    },
  };

  // Build scenes; play only while visible.
  const live = new Map();
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      const tl = live.get(e.target);
      if (!tl) continue;
      tl.anims.forEach(a => (e.isIntersecting ? a.play() : a.pause()));
    }
  }, { threshold: 0.15 });

  document.querySelectorAll("svg[data-scene]").forEach(svg => {
    const build = SCENES[svg.dataset.scene];
    if (!build) return;
    svg.setAttribute("viewBox", "0 0 400 250");
    const tl = build(svg);
    if (reduced) {
      const still = parseFloat(svg.dataset.still ?? tl.dur * 0.55) * 1000;
      tl.anims.forEach(a => { a.currentTime = still; a.pause(); });
      return;
    }
    tl.anims.forEach(a => a.pause());
    live.set(svg, tl);
    io.observe(svg);
  });
})();
