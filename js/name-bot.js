// The robot that writes the name heading, notices its mistakes and fixes them.
// After that, visitors can knock a letter over (click it) and the robot comes back to repair it.
// Adapted from the ICRA 2027 RRL workshop title robot.
(function nameBot() {
  const title = document.querySelector("[data-name-bot]");
  if (!title || !window.Bot) return;
  const hint = document.querySelector(".name-hint");
  const text = title.textContent.trim();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Letters that land wrong on the first pass. Index counts letters only (spaces skipped): A M I R R A S O U L I
  const MISTAKES = [
    { index: 3, pose: "translate(0.05em, 0.14em) rotate(19deg)" },
    { index: 5, pose: "rotate(180deg)" },
    { index: 9, pose: "translate(-0.07em, 0.05em) rotate(-24deg)" },
  ];

  // Ways a letter can get knocked over later.
  const POSES = [
    "rotate(180deg)",
    "translate(0.04em, 0.12em) rotate(22deg)",
    "translate(-0.05em, -0.1em) rotate(-20deg)",
    "translate(0.03em, 0.16em) rotate(58deg)",
  ];

  // Now and then the robot finds a letter out of place by itself. Set limit to 0 to turn this off.
  const AUTO = { limit: 3, min: 15000, max: 24000 };

  title.setAttribute("aria-label", text);
  title.innerHTML = text.split(" ").map(word =>
    `<span class="word" aria-hidden="true">${[...word].map(c => `<span class="ch">${c}</span>`).join("")}</span>`
  ).join(" ");
  if (!reduced) title.classList.add("is-building");

  const bot = document.createElement("div");
  bot.className = "title-bot";
  bot.dataset.face = "normal";
  bot.innerHTML = `<svg viewBox="0 0 120 124" aria-hidden="true">${Bot.markup()}</svg><span class="bot-bubble"></span>`;
  title.append(bot);

  const svg = bot.querySelector("svg");
  const bubble = bot.querySelector(".bot-bubble");
  const wheels = bot.querySelectorAll(".bot-wheel");
  const gaze = bot.querySelector(".bot-gaze");
  const chars = [...title.querySelectorAll(".ch")];

  const pos = { x: 0, y: 0, flip: 1, tilt: 0, spin: 0 };
  const broken = new Map();
  let run = 0, layout = null, busy = false, ready = false, fixing = null;
  let autoCount = 0, autoTimer = 0, visible = true;

  function place() {
    bot.style.transform = `translate(${pos.x - bot.offsetWidth / 2}px, ${pos.y - bot.offsetHeight}px)`;
    svg.style.transform = `scaleX(${pos.flip}) rotate(${pos.tilt}deg)`;
    wheels.forEach(w => { w.style.transform = `rotate(${pos.spin}deg)`; });
  }

  function measure() {
    const box = title.getBoundingClientRect();
    const size = parseFloat(getComputedStyle(title).fontSize);
    const lines = [];
    for (const el of chars) {
      const r = el.getBoundingClientRect();
      let line = lines.find(l => Math.abs(l.top - (r.top - box.top)) < 4);
      if (!line) lines.push(line = { top: r.top - box.top, height: r.height, letters: [] });
      line.letters.push({ el, x: r.left - box.left + r.width / 2 });
    }
    lines.forEach(l => { l.road = l.top + l.height / 2 - size * 0.42; l.left = l.letters[0].x; l.right = l.letters.at(-1).x; });
    return { lines, size, width: box.width, margin: size * 0.42 };
  }

  function clearLetters() {
    chars.forEach(el => { el.getAnimations().forEach(a => a.cancel()); el.style.transform = ""; });
  }

  function locate(el) {
    for (const line of layout.lines) {
      const letter = line.letters.find(item => item.el === el);
      if (letter) return { letter, line };
    }
    return null;
  }

  const wait = (ms, id) => new Promise((done, stop) => setTimeout(() => (id === run ? done() : stop()), ms));

  function tween(ms, id, step) {
    return new Promise((done, stop) => {
      const start = performance.now();
      requestAnimationFrame(function tick(now) {
        if (id !== run) return stop();
        const k = Math.min(1, (now - start) / ms);
        step(k);
        place();
        k < 1 ? requestAnimationFrame(tick) : done();
      });
    });
  }

  const smooth = k => k * k * (3 - 2 * k);

  async function drive(x, speed, id, onMove) {
    const from = pos.x, dist = Math.abs(x - from);
    if (dist < 1) return;
    pos.flip = x < from ? -1 : 1;
    await tween((dist / speed) * 1000, id, k => {
      pos.x = from + (x - from) * k;
      pos.spin += (pos.flip * dist) / 40;
      pos.tilt = Math.sin(k * 40) * 1.6;
      onMove?.(pos.x);
    });
    pos.tilt = 0;
  }

  async function hop(x, y, id) {
    const fromX = pos.x, fromY = pos.y;
    pos.flip = x < fromX ? -1 : 1;
    await tween(520, id, k => {
      const e = smooth(k);
      pos.x = fromX + (x - fromX) * e;
      pos.y = fromY + (y - fromY) * e - Math.sin(k * Math.PI) * 34;
    });
  }

  async function bounce(id, height = 18, times = 1) {
    const base = pos.y;
    for (let i = 0; i < times; i++) await tween(290, id, k => { pos.y = base - Math.sin(k * Math.PI) * height; });
  }

  const say = (message, face) => {
    bubble.textContent = message;
    bubble.classList.toggle("show", !!message);
    if (face) bot.dataset.face = face;
  };

  function dropLetter(letter, size) {
    const el = letter.el, pose = letter.pose ?? "none";
    el.style.visibility = "visible";
    el.style.transform = pose === "none" ? "" : pose;
    el.animate(
      [
        { transform: `translateY(${-size * 0.62}px) scale(.3)`, opacity: 0.4 },
        { transform: `translateY(${size * 0.04}px) ${pose === "none" ? "" : pose}`, opacity: 1, offset: 0.65 },
        { transform: pose },
      ],
      { duration: 340, easing: "ease-in" },
    );
  }

  // Reach down and set a letter straight.
  async function straighten(el, from, id, size) {
    fixing = el;
    bot.dataset.reach = "";
    await wait(240, id);
    el.style.transform = "";
    el.animate(
      [{ transform: from }, { transform: `translateY(${-size * 0.14}px) rotate(0deg)`, offset: 0.55 }, { transform: "translateY(0)" }],
      { duration: 460, easing: "ease-in-out" },
    );
    await wait(470, id);
    delete bot.dataset.reach;
    broken.delete(el);
    fixing = null;
  }

  async function goTo({ letter, line }, id, size) {
    if (Math.abs(pos.y - line.road) > 2) await hop(letter.x, line.road, id);
    else await drive(letter.x, size * 7, id);
  }

  const homeX = () => Math.min(layout.lines.at(-1).right + layout.margin, layout.width + layout.margin);

  async function goHome(id) {
    const home = layout.lines.at(-1);
    if (Math.abs(pos.y - home.road) > 2) await hop(homeX(), home.road, id);
    else await drive(homeX(), 900, id);
    pos.flip = 1;
    place();
  }

  function goLive() {
    if (ready) return;
    ready = true;
    title.classList.add("is-live");
    hint?.classList.add("show");
    scheduleAuto();
  }

  async function intro() {
    const id = ++run;
    busy = true;
    say("", "normal");
    clearLetters();
    layout = measure();
    const { lines, size, width, margin } = layout;
    chars.forEach(el => { el.style.visibility = "hidden"; });
    title.classList.remove("is-building");

    const wrong = MISTAKES.map(m => {
      const hit = chars[m.index] && locate(chars[m.index]);
      if (hit) hit.letter.pose = m.pose;
      return hit;
    }).filter(Boolean);

    pos.x = -margin * 2;
    pos.y = lines[0].road;
    pos.flip = 1;
    bot.style.opacity = 1;
    place();

    // Drive along each line, dropping letters on the way.
    for (const [n, line] of lines.entries()) {
      if (n > 0) {
        await hop(Math.min(pos.x, width - margin), line.road, id);
        await drive(line.left - margin * 1.2, 1500, id);
        pos.flip = 1;
        await wait(120, id);
      }
      let next = 0;
      await drive(Math.min(line.right + margin, width + margin), size * 5.4, id, x => {
        while (next < line.letters.length && line.letters[next].x <= x) dropLetter(line.letters[next++], size);
      });
      while (next < line.letters.length) dropLetter(line.letters[next++], size);
    }

    // Look back, notice, think, then fix each mistake, nearest first.
    await wait(450, id);
    pos.flip = -1;
    place();
    say("", "look");
    await wait(700, id);
    say("?", "think");
    await wait(750, id);
    say("...", "think");
    await wait(900, id);
    say("!", "happy");
    await bounce(id);
    await wait(280, id);
    say("", "normal");

    for (const { letter, line } of [...wrong].reverse()) {
      await goTo({ letter, line }, id, size);
      await straighten(letter.el, letter.pose, id, size);
      say("", "happy");
      await wait(240, id);
      say("", "normal");
    }

    await goHome(id);
    say("", "happy");
    await bounce(id, 16, 2);
    say("", "normal");
    busy = false;
    goLive();
  }

  // Somebody knocked letters over: go and fix all of them, nearest first.
  async function repair() {
    if (busy || !broken.size || !layout) return;
    busy = true;
    const id = run;
    gaze?.removeAttribute("transform");
    try {
      say("!", "look");
      await bounce(id);
      await wait(200, id);
      say("", "normal");
      while (broken.size) {
        const targets = [...broken.keys()].map(locate).filter(Boolean);
        if (!targets.length) break;
        targets.sort((a, b) => cost(a) - cost(b));
        const target = targets[0];
        await goTo(target, id, layout.size);
        say("?", "think");
        await wait(380, id);
        say("", "normal");
        await straighten(target.letter.el, broken.get(target.letter.el), id, layout.size);
        say("", "happy");
        await wait(240, id);
        say("", "normal");
      }
      await goHome(id);
      say("", "happy");
      await bounce(id, 16, 2);
      say("", "normal");
    } catch {
      return; // restarted by a resize
    }
    busy = false;
    if (broken.size) repair();
    else scheduleAuto();
  }

  const cost = ({ letter, line }) => Math.abs(letter.x - pos.x) + Math.abs(line.road - pos.y) * 3;

  function knock(el, pose = POSES[Math.floor(Math.random() * POSES.length)]) {
    if (!ready || broken.has(el) || el === fixing) return;
    broken.set(el, pose);
    el.style.transform = pose;
    el.animate(
      [{ transform: "none" }, { transform: `translateY(-0.2em) ${pose}`, offset: 0.45 }, { transform: pose }],
      { duration: 420, easing: "cubic-bezier(.3,1.4,.6,1)" },
    );
    clearTimeout(autoTimer);
    if (!busy) setTimeout(repair, 420);
  }

  function scheduleAuto() {
    clearTimeout(autoTimer);
    if (autoCount >= AUTO.limit) return;
    autoTimer = setTimeout(() => {
      if (!visible || document.hidden || busy) return scheduleAuto();
      autoCount++;
      knock(chars[Math.floor(Math.random() * chars.length)]);
    }, AUTO.min + Math.random() * (AUTO.max - AUTO.min));
  }

  // Put everything right and park the robot at the end of the name (used for resizes and reduced motion).
  function settle() {
    ++run;
    busy = false;
    fixing = null;
    broken.clear();
    clearLetters();
    chars.forEach(el => { el.style.visibility = "visible"; });
    title.classList.remove("is-building");
    delete bot.dataset.reach;
    say("", "normal");
    layout = measure();
    pos.x = homeX();
    pos.y = layout.lines.at(-1).road;
    pos.flip = 1;
    pos.tilt = 0;
    bot.style.opacity = 1;
    place();
  }

  // Eyes follow the pointer while the robot is resting.
  let gazeEvent = null, gazeFrame = 0;
  function updateGaze() {
    gazeFrame = 0;
    if (!gaze || busy || !gazeEvent) return;
    const r = svg.getBoundingClientRect();
    let dx = (gazeEvent.clientX - (r.left + r.width / 2)) / 220;
    let dy = (gazeEvent.clientY - (r.top + r.height * 0.42)) / 220;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    gaze.setAttribute("transform", `translate(${(dx * 5 * pos.flip).toFixed(2)} ${(dy * 3.5).toFixed(2)})`);
  }

  const fontsReady = Promise.race([document.fonts.ready, new Promise(done => setTimeout(done, 2500))]);

  if (reduced) {
    fontsReady.then(settle);
    addEventListener("resize", () => settle());
    return;
  }

  title.addEventListener("click", event => {
    const el = event.target.closest(".ch");
    if (el) knock(el);
  });

  addEventListener("pointermove", event => {
    if (!ready || busy) return;
    gazeEvent = event;
    if (!gazeFrame) gazeFrame = requestAnimationFrame(updateGaze);
  }, { passive: true });

  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; }).observe(title);

  fontsReady.then(() => intro().catch(() => {}));

  let resizeTimer, lastWidth = innerWidth;
  addEventListener("resize", () => {
    if (innerWidth === lastWidth) return;
    lastWidth = innerWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { settle(); goLive(); }, 250);
  });
})();
