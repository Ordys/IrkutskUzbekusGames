(() => {
  const select = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const dialog = select("#cinema");
  let scroll;
  let mediaQueries;
  let returnTo;
  let filmRequest;
  let filmUrl;

  /* ─── Галерея диорамы в Hero ─── */
  function initGallery() {
    const shots = all(".hero-shot");
    if (!shots.length) return;
    const dots = all(".shot-dots i");
    let active = 0;
    const show = (step) => {
      shots[active].hidden = true;
      dots[active]?.classList.remove("active");
      active = (active + step + shots.length) % shots.length;
      const current = shots[active];
      current.hidden = false;
      dots[active]?.classList.add("active");
      select(".shot-counter strong").textContent = String(active + 1).padStart(2, "0");
      select("#shot-label").textContent = current.dataset.shot;
      if (!motion.matches && window.gsap) {
        gsap.fromTo(current, {opacity: .55, scale: 1.03}, {opacity: 1, scale: 1, duration: .42, ease: "power2.out", overwrite: true});
      }
    };
    for (const button of all("[data-step]")) button.addEventListener("click", () => show(Number(button.dataset.step)));
  }

  /* ─── Интерактивная подсказка ингредиентов в чеке ─── */
  function initCraftHighlight() {
    const stage = select("#craft-stage");
    const rows = all("[data-ingredient]");
    if (!stage || !rows.length) return;
    const layers = all(".craft-layer");
    const setFocus = (idx) => {
      if (idx == null) {
        stage.classList.remove("has-focus");
        layers.forEach((l) => l.classList.remove("is-highlighted"));
        rows.forEach((r) => r.classList.remove("active"));
        return;
      }
      stage.classList.add("has-focus");
      layers.forEach((l) => l.classList.toggle("is-highlighted", l.dataset.layer === String(idx)));
      rows.forEach((r) => r.classList.toggle("active", r.dataset.ingredient === String(idx)));
    };
    rows.forEach((row) => {
      const idx = row.dataset.ingredient;
      row.addEventListener("mouseenter", () => setFocus(idx));
      row.addEventListener("focus", () => setFocus(idx));
      row.addEventListener("mouseleave", () => setFocus(null));
      row.addEventListener("blur", () => setFocus(null));
      row.addEventListener("click", () => setFocus(row.classList.contains("active") ? null : idx));
    });
  }

  /* ─── Калькулятор кассы смены + живая шкала ─── */
  function initLedger() {
    const orders = select("#orders");
    if (!orders) return;
    const jacket = select("#jacket");
    const bar = select("#ledger-bar");
    const pill = select("#savings-pill b");
    const rubles = new Intl.NumberFormat("ru-RU");
    function calculate() {
      const quantity = Number(orders.value);
      const energy = quantity * (jacket.checked ? 2 : 8);
      const sales = quantity * 206;
      const cost = quantity * 90;
      const profit = sales - cost - energy;
      select("#quantity").value = quantity;
      for (const [id, sum] of Object.entries({sales, cost, power: energy, profit})) {
        select("#" + id).textContent = rubles.format(sum) + " ₽";
      }
      if (bar) {
        bar.querySelector(".seg-cost").style.width = ((cost / sales) * 100).toFixed(1) + "%";
        bar.querySelector(".seg-power").style.width = ((energy / sales) * 100).toFixed(1) + "%";
        bar.querySelector(".seg-profit").style.width = ((profit / sales) * 100).toFixed(1) + "%";
      }
      if (pill) {
        const saved = jacket.checked ? quantity * 6 : 0;
        pill.textContent = rubles.format(saved) + " ₽";
      }
    }
    orders.addEventListener("input", calculate);
    jacket.addEventListener("change", calculate);
    calculate();
  }

  /* ─── Искры мангала на фоне Hero ─── */
  function initEmbers() {
    const canvas = select("#ember-canvas");
    if (!canvas || motion.matches) return;
    const ctx = canvas.getContext("2d");
    let w = 0, h = 0, raf = 0, visible = true;
    const sparks = Array.from({length: 44}, (_, i) => ({
      x: (i * 0.6180339) % 1,
      y: Math.random(),
      r: 1 + (i % 4) * 0.65,
      sp: 18 + (i % 7) * 8,
      drift: 12 + (i % 5) * 6,
      ph: i * 1.7
    }));
    const resize = () => {
      w = canvas.width = canvas.clientWidth;
      h = canvas.height = canvas.clientHeight;
    };
    resize();
    window.addEventListener("resize", resize);
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, {threshold: 0.01});
    io.observe(canvas.parentElement);

    let last = performance.now();
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (!visible || !w || !h) { last = now; return; }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const t = now / 1000;
      for (const s of sparks) {
        s.y -= (s.sp * dt) / h;
        if (s.y < -0.05) { s.y = 1.05; s.x = Math.random(); }
        const px = s.x * w + Math.sin(t * 0.8 + s.ph) * s.drift;
        const py = s.y * h;
        const alpha = 0.25 + 0.35 * Math.sin(t * 3 + s.ph);
        const grad = ctx.createRadialGradient(px, py, 0, px, py, s.r * 5);
        grad.addColorStop(0, `rgba(255, 204, 120, ${alpha})`);
        grad.addColorStop(0.35, `rgba(227, 74, 43, ${alpha * 0.5})`);
        grad.addColorStop(1, "rgba(227, 74, 43, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(px - s.r * 5, py - s.r * 5, s.r * 10, s.r * 10);
      }
      ctx.globalCompositeOperation = "source-over";
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", resize);
    };
  }

  /* ─── Интерактивные эффекты указателя (Spotlight, Magnetic, 2.5D Tilt) ─── */
  function initPointerFX() {
    if (motion.matches || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    for (const card of all(".bento-spotlight")) {
      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--mx", (e.clientX - rect.left) + "px");
        card.style.setProperty("--my", (e.clientY - rect.top) + "px");
      });
    }

    for (const btn of all(".magnetic")) {
      btn.addEventListener("pointermove", (e) => {
        const r = btn.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.16;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.18;
        btn.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      });
      btn.addEventListener("pointerleave", () => { btn.style.transform = ""; });
    }

    const diorama = select("#diorama-stage");
    if (diorama) {
      const layers = all(".street-set [data-depth]");
      diorama.addEventListener("pointermove", (e) => {
        const r = diorama.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        layers.forEach((el) => {
          const d = Number(el.dataset.depth) * 160;
          el.style.transform = `translate(${(-nx * d).toFixed(1)}px, ${(-ny * d * 0.55).toFixed(1)}px)`;
        });
      });
      diorama.addEventListener("pointerleave", () => {
        layers.forEach((el) => { el.style.transform = ""; });
      });
    }

    const proof = select("#studio-proof");
    if (proof) {
      proof.addEventListener("pointermove", (e) => {
        const r = proof.getBoundingClientRect();
        const rx = ((e.clientY - r.top) / r.height - 0.5) * -9;
        const ry = ((e.clientX - r.left) / r.width - 0.5) * 9;
        proof.style.transform = `rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg)`;
      });
      proof.addEventListener("pointerleave", () => { proof.style.transform = ""; });
    }
  }

  /* ─── GSAP, ScrollTrigger & Lenis ─── */
  function initMotion() {
    if (!window.gsap || !window.ScrollTrigger || mediaQueries) return;
    gsap.registerPlugin(ScrollTrigger);
    mediaQueries = gsap.matchMedia();

    mediaQueries.add("(prefers-reduced-motion: no-preference)", () => {
      // Полоса прогресса скролла в шапке
      const prog = select(".scroll-progress span");
      if (prog) {
        gsap.to(prog, {
          scaleX: 1,
          ease: "none",
          scrollTrigger: {trigger: document.documentElement, start: "top top", end: "bottom bottom", scrub: 0.2}
        });
      }

      // Появление актёров в диораме
      const actors = all(".street-set .customer, .street-set .cook");
      if (actors.length) {
        gsap.from(actors, {yPercent: 4, opacity: 0.4, duration: 0.9, stagger: 0.1, ease: "power3.out", clearProps: "transform,opacity"});
      }

      // Счётчики в Bento
      for (const el of all("[data-count]")) {
        const target = Number(el.dataset.count);
        const suffix = el.textContent.includes("₽") ? " ₽" : "";
        const obj = {val: 0};
        gsap.to(obj, {
          val: target,
          duration: 1.2,
          ease: "power2.out",
          scrollTrigger: {trigger: el, start: "top 92%", once: true},
          onUpdate: () => { el.textContent = Math.round(obj.val) + suffix; }
        });
      }

      // Плавный вход карточек Bento, кассы, монтажной
      for (const item of all(".bento-card, .ticket, .ledger-panel, .work-photo, .cut-photo, .tracklist > div")) {
        gsap.from(item, {
          y: 22, opacity: 0.2, duration: 0.55, ease: "power3.out", clearProps: "transform,opacity",
          scrollTrigger: {trigger: item, start: "top 94%", once: true}
        });
      }
    });

    // Десктопная хореография: Pinned Story + Exploded Shawarma
    mediaQueries.add("(prefers-reduced-motion: no-preference) and (min-width: 960px)", () => {
      const storySec = select("#story");
      const cards = all(".story-card");
      const pills = all(".story-pills i");
      const idxEl = select(".story-index strong");

      if (storySec && cards.length > 1) {
        storySec.classList.add("has-pin");
        const setChapter = (idx) => {
          cards.forEach((c, i) => c.classList.toggle("active", i === idx));
          pills.forEach((p, i) => p.classList.toggle("active", i === idx));
          if (idxEl) idxEl.textContent = String(idx + 1).padStart(2, "0");
        };
        setChapter(0);

        const storyTl = gsap.timeline({
          scrollTrigger: {
            trigger: ".story-pin",
            start: "top top",
            end: "+=2600",
            pin: true,
            scrub: 0.5,
            onUpdate: (self) => {
              const idx = Math.min(cards.length - 1, Math.floor(self.progress * cards.length * 0.999));
              setChapter(idx);
            }
          }
        });

        cards.forEach((card, i) => {
          const imgEl = card.querySelector("img");
          if (i > 0) {
            storyTl.fromTo(card, {autoAlpha: 0}, {autoAlpha: 1, duration: 0.4}, i);
          }
          if (imgEl) {
            storyTl.fromTo(imgEl, {scale: 1.08}, {scale: 1.0, duration: 1.0, ease: "none"}, i);
          }
          if (i < cards.length - 1) {
            storyTl.to(card, {autoAlpha: 0, duration: 0.35}, i + 0.78);
          }
        });
      }

      // Exploded-layer сборка шаурмы
      const craftStage = select("#craft-stage");
      const craftLayers = all(".craft-layer");
      const craftWrap = select(".craft-wrap");
      const craftRing = select(".craft-ring");
      if (craftStage && craftLayers.length && craftWrap) {
        const craftTl = gsap.timeline({
          scrollTrigger: {
            trigger: "#craft",
            start: "top 68%",
            end: "bottom 58%",
            scrub: 0.7
          }
        });
        const restY = [140, 70, 0, -68, -138];
        craftLayers.forEach((layer, i) => {
          const idx = Number(layer.dataset.layer);
          const dy = -(restY[idx] ?? 0);
          craftTl.fromTo(layer,
            {xPercent: -50, yPercent: -50, y: 0, scale: 1, opacity: 1},
            {xPercent: -50, yPercent: -50, y: dy, scale: 0.65, opacity: 0, duration: 0.65, ease: "power2.inOut"},
            i * 0.04
          );
        });
        craftTl.fromTo(craftRing,
          {xPercent: -50, yPercent: -50, scale: 0.7, opacity: 0.35},
          {xPercent: -50, yPercent: -50, scale: 1.15, opacity: 0.9, duration: 0.6},
          0.2
        );
        craftTl.fromTo(craftWrap,
          {xPercent: -50, yPercent: -50, scale: 0.45, opacity: 0, rotation: -12},
          {xPercent: -50, yPercent: -50, scale: 1, opacity: 1, rotation: -4, duration: 0.55, ease: "back.out(1.4)"},
          0.38
        );
      }

      return () => {
        storySec?.classList.remove("has-pin");
        cards.forEach((c) => { c.style.opacity = ""; c.style.visibility = ""; });
      };
    });

    // Lenis плавный скролл на десктопе
    mediaQueries.add("(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)", () => {
      if (!window.Lenis) return;
      const lenis = new Lenis({autoRaf: false, lerp: .13, syncTouch: false});
      scroll = lenis;
      if (dialog?.open) lenis.stop();
      const tick = (seconds) => lenis.raf(seconds * 1000);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.lagSmoothing(0);
      gsap.ticker.add(tick);
      return () => {
        gsap.ticker.remove(tick);
        lenis.destroy();
        scroll = undefined;
      };
    });
  }

  /* ─── Кинотеатр (<dialog id="cinema">) для motion.mp4, trailer.mp4 и заставки ─── */
  const screen = select("#screen");
  function openCinema(trigger, title) {
    returnTo = trigger;
    select("#cinema-title").textContent = title;
    screen.replaceChildren();
    dialog.showModal();
    scroll?.stop();
    select(".close-film").focus({preventScroll: true});
  }
  function stopFilm() {
    screen.querySelector("video")?.pause();
    screen.replaceChildren();
    filmRequest?.abort();
    filmRequest = null;
    if (filmUrl) URL.revokeObjectURL(filmUrl);
    filmUrl = null;
    select(".film-cues")?.remove();
    scroll?.start();
    returnTo?.focus({preventScroll: true});
  }
  function initCinema() {
    if (!dialog?.showModal) return;
    select(".close-film").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", stopFilm);
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });

    for (const link of all(".cinema-trigger")) {
      link.setAttribute("aria-haspopup", "dialog");
      link.addEventListener("click", (event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const title = link.dataset.filmTitle || "Шаурмичка от Давиджана";
        openCinema(link, title);
        const video = document.createElement("video");
        video.controls = true;
        video.playsInline = true;
        video.setAttribute("aria-label", title);
        video.addEventListener("error", () => {
          if (!video.isConnected) return;
          screen.innerHTML = "<p>Не удалось загрузить видео. <a href='#story'>Посмотреть историю в кадрах</a></p>";
          screen.querySelector("a").addEventListener("click", () => dialog.close());
        }, {once: true});
        video.src = link.href;
        screen.append(video);
        video.play().catch(() => {});
      });
    }

    const studioFilm = select("#studio-film");
    if (!studioFilm) return;
    studioFilm.setAttribute("aria-haspopup", "dialog");
    studioFilm.addEventListener("click", async (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openCinema(studioFilm, "Иркутск Узбекус Геймс · Заставка");
      const video = document.createElement("video");
      video.controls = true;
      video.playsInline = true;
      video.setAttribute("aria-label", "Перекладка логотипа студии со звуком");
      screen.append(video);
      const cues = document.createElement("div");
      cues.className = "film-cues";
      cues.setAttribute("role", "group");
      cues.setAttribute("aria-label", "Кадры заставки");
      for (const [title, time] of [["Мазок", .75], ["Портреты", 1.8], ["Орбита", 2.85], ["Знак", 3.8]]) {
        const cue = document.createElement("button");
        cue.type = "button";
        cue.disabled = true;
        cue.textContent = title;
        cue.addEventListener("click", () => { video.pause(); video.currentTime = time; });
        cues.append(cue);
      }
      dialog.append(cues);
      video.addEventListener("loadedmetadata", () => {
        for (const cue of cues.children) cue.disabled = false;
      }, {once: true});
      let source = studioFilm.href;
      if (location.protocol !== "file:") {
        filmRequest = new AbortController();
        try {
          const response = await fetch(source, {signal: filmRequest.signal});
          if (!response.ok) throw new Error("film");
          const blob = await response.blob();
          if (!video.isConnected) return;
          source = filmUrl = URL.createObjectURL(blob);
        } catch {
          if (!video.isConnected) return;
        }
      }
      video.src = source;
      video.play().catch(() => {});
    });
  }

  initGallery();
  initCraftHighlight();
  initLedger();
  initCinema();
  initEmbers();
  initPointerFX();
  initMotion();
  document.documentElement.classList.add("enhanced");

  window.addEventListener("pagehide", () => {
    if (dialog?.open) dialog.close();
    mediaQueries?.revert();
    mediaQueries = undefined;
  });
  window.addEventListener("pageshow", initMotion);
})();
