const home = $("#home-page"),
  detail = $("#model-page"),
  hero = $(".hero");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let heroVisible = true,
  frameRequest = 0,
  pointerX = 0,
  pointerY = 0;
function updateCamera() {
  frameRequest = 0;
  if (!heroVisible || document.hidden || reduced.matches || home.hidden) return;
  const progress = Math.max(
    0,
    Math.min(1, -hero.getBoundingClientRect().top / hero.clientHeight),
  );
  hero.style.setProperty(
    "--px",
    (pointerX * 6 + progress * 3).toFixed(2) + "px",
  );
  hero.style.setProperty(
    "--py",
    (pointerY * 2 + progress * 7).toFixed(2) + "px",
  );
}
function scheduleFrame() {
  if (!frameRequest && heroVisible && !document.hidden && !reduced.matches)
    frameRequest = requestAnimationFrame(updateCamera);
}
hero.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" || reduced.matches) return;
  const rect = hero.getBoundingClientRect();
  pointerX = (e.clientX - rect.left) / rect.width - 0.5;
  pointerY = (e.clientY - rect.top) / rect.height - 0.5;
  scheduleFrame();
});
hero.addEventListener("pointerleave", () => {
  pointerX = pointerY = 0;
  scheduleFrame();
});
function scrollUpdate() {
  document.body.classList.toggle("scrolled", scrollY > 25);
  scheduleFrame();
}
window.addEventListener("scroll", scrollUpdate, { passive: true });
function pauseScene() {
  hero.classList.toggle(
    "inactive",
    !heroVisible || document.hidden || home.hidden,
  );
  if (!hero.classList.contains("inactive")) scheduleFrame();
  hero.dispatchEvent(new Event("visibilityupdate"));
}
document.addEventListener("visibilitychange", pauseScene);
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(([entry]) => {
    heroVisible = entry.isIntersecting;
    pauseScene();
  });
  observer.observe(hero);
  const reveals = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("ready");
          reveals.unobserve(entry.target);
        }
      }),
    { threshold: 0.15 },
  );
  document
    .querySelectorAll(".section-heading,.drive-copy,.trade-copy,.finance-inner")
    .forEach((el) => {
      el.classList.add("reveal");
      reveals.observe(el);
    });
}
function renderModel(m) {
  const edition = editions[m.id];
  detail.innerHTML = `<section class="detail-hero"><div class="wrap"><a class="detail-nav" href="#modelos">Modelos / ${edition.title}</a><div class="detail-hero-inner"><div><p class="eyebrow"><b></b>${m.category}</p><h1>${edition.title}</h1><p class="intro">${m.description}</p><div class="panel-actions"><a class="button" href="#vitrine">Personalizar</a><button class="button outline" data-open="drive">Planejar test-drive</button></div></div>${vehicleArt(m, paint, wheel)}</div></div></section>
 <section class="wrap detail-layout"><h2>Ficha técnica</h2><div class="specs">${features()
   .map(
     ([symbol, l, val]) =>
       `<div>${icon(symbol)}<div><small>${l}</small><strong>${val}</strong></div></div>`,
   )
   .join("")}</div>
 <div class="detail-editorial"><img src="${asset(m, "interior")}" width="1350" height="760" loading="lazy" alt="Vista da cabine do ${edition.title}"><div><p class="eyebrow"><b></b>Cabine e tecnologia</p><h2>${edition.trim}</h2><p>${edition.extra}</p><p>${edition.tech}</p><button class="button outline" data-open="gallery">Explorar galeria</button></div></div>
 <div class="panel-actions"><button class="button" data-open="save">Salvar na garagem</button><button class="text-link" data-open="favorite">Favoritar modelo</button><button class="text-link" data-open="compare">Comparar modelos</button></div><p class="note detail-note">Veículo conceitual · Especificações e valores ilustrativos.</p></section>`;
  refreshGarage();
}
function route() {
  const hash = location.hash.slice(1),
    id = hash.startsWith("modelo/") ? hash.slice(7) : "",
    model = models.find((m) => m.id === id);
  const wasDetail = !detail.hidden;
  home.hidden = Boolean(model);
  detail.hidden = !model;
  document.body.classList.toggle("on-model", Boolean(model));
  toggleMenu(false);
  if (panel.open) panel.close();
  if (model) {
    pick(model);
    renderModel(model);
    document.title = editions[id].title + " | Vayren";
    window.scrollTo({ top: 0, behavior: "instant" });
    detail.focus({ preventScroll: true });
  } else {
    document.title = "Vayren | Liberdade em movimento";
    if (wasDetail) {
      const destination = document.getElementById(hash) || hero;
      requestAnimationFrame(() =>
        destination.scrollIntoView({ behavior: "instant" }),
      );
    }
  }
  pauseScene();
  scrollUpdate();
}
window.addEventListener("hashchange", route);
route();
