(() => {
  const select = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const dialog = select("#cinema");
  let scroll;
  let mediaQueries;
  let returnTo;
  let unmountTeaser;
  let teaserBundle;
  let filmRequest;
  let filmUrl;

  function loadTeaser() {
    if (window.KioskTeaser) return Promise.resolve(window.KioskTeaser);
    if (!teaserBundle) {
      teaserBundle = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "assets/vendor/teaser.min.js";
        script.onload = () => resolve(window.KioskTeaser);
        script.onerror = () => {
          teaserBundle = null;
          script.remove();
          reject(new Error("teaser"));
        };
        document.head.append(script);
      });
    }
    return teaserBundle;
  }

  function initGallery() {
    const shots = all(".hero-shot");
    if (!shots.length) return;
    let active = 0;
    const show = (step) => {
      shots[active].hidden = true;
      active = (active + step + shots.length) % shots.length;
      const current = shots[active];
      current.hidden = false;
      select(".shot-counter strong").textContent = String(active + 1).padStart(2, "0");
      select("#shot-label").textContent = current.dataset.shot;
      if (!motion.matches && window.gsap) {
        gsap.fromTo(current, {opacity: .65}, {opacity: 1, duration: .32, overwrite: true});
      }
    };
    for (const button of all("[data-step]")) button.addEventListener("click", () => show(Number(button.dataset.step)));
  }

  function initLedger() {
    const orders = select("#orders");
    if (!orders) return;
    const jacket = select("#jacket");
    const rubles = new Intl.NumberFormat("ru-RU");
    function calculate() {
      const quantity = Number(orders.value);
      const energy = quantity * (jacket.checked ? 2 : 8);
      const sales = quantity * 206;
      const cost = quantity * 90;
      select("#quantity").value = quantity;
      for (const [id, sum] of Object.entries({sales, cost, power: energy, profit: sales - cost - energy})) {
        select("#" + id).textContent = rubles.format(sum) + " ₽";
      }
    }
    orders.addEventListener("input", calculate);
    jacket.addEventListener("change", calculate);
    calculate();
  }

  function initMotion() {
    if (!window.gsap || !window.ScrollTrigger || mediaQueries) return;
    gsap.registerPlugin(ScrollTrigger);
    mediaQueries = gsap.matchMedia();
    mediaQueries.add("(prefers-reduced-motion: no-preference)", () => {
      const actors = all(".street-set .customer, .street-set .cook");
      if (actors.length) gsap.from(actors, {yPercent: 3, opacity: .5, duration: .86, stagger: .08, ease: "power3.out", clearProps: "transform,opacity"});
      for (const photo of all(".photo, .ticket, .work-photo, .cut-photo")) {
        gsap.from(photo, {x: photo.matches(".ticket") ? 16 : 0, y: photo.matches(".ticket") ? 0 : 9,
          opacity: .82, duration: .42, ease: "power3.out", clearProps: "transform,opacity",
          scrollTrigger: {trigger: photo, start: "top 94%", once: true}});
      }
    });
    mediaQueries.add("(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)", () => {
      if (!window.Lenis) return;
      const lenis = new Lenis({autoRaf: false, lerp: .16, syncTouch: false});
      scroll = lenis;
      if (dialog.open) lenis.stop();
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
    unmountTeaser?.();
    unmountTeaser = null;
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
    if (!dialog.showModal) return;
    select(".close-film").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", stopFilm);
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
    const teaser = select(".teaser-link");
    if (teaser) {
      teaser.querySelector("span").textContent = "Смотреть тизер";
      teaser.setAttribute("aria-haspopup", "dialog");
      teaser.addEventListener("click", async (event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        openCinema(teaser, "Шаурмичка от Давиджана · Тизер");
        screen.innerHTML = "<p role='status'>Загрузка тизера…</p>";
        const loading = screen.firstElementChild;
        try {
          const bundle = await loadTeaser();
          if (!dialog.open || !loading.isConnected) return;
          screen.replaceChildren();
          unmountTeaser = bundle.mountTeaser(screen);
        } catch {
          if (!dialog.open || !loading.isConnected) return;
          screen.innerHTML = "<p>Не удалось открыть тизер. <a href='#story'>Посмотреть историю в кадрах</a></p>";
          screen.querySelector("a").addEventListener("click", () => dialog.close());
        }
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
      // Times refer to the original HyperFrames composition's GSAP timeline.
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
        // A local blob keeps all four frames seekable on static hosts without byte-range support.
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
      video.play().catch(() => { /* The native play control remains available. */ });
    });
  }

  initGallery();
  initLedger();
  initCinema();
  initMotion();
  document.documentElement.classList.add("enhanced");
  window.addEventListener("pagehide", () => {
    if (dialog.open) dialog.close();
    mediaQueries?.revert();
    mediaQueries = undefined;
  });
  window.addEventListener("pageshow", initMotion);
})();
