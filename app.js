const models = [
  {
    id: "v4",
    name: "V4",
    category: "SUV compacto",
    description:
      "Perfil compacto, teto contrastante e postura alta para o dia a dia na cidade.",
    engine: "1.3 turbo",
    power: "165 cv",
    drive: "Dianteira",
    seats: 5,
  },
  {
    id: "s6",
    name: "S6",
    category: "Sedã fastback",
    description:
      "O teto baixo acompanha a linha das janelas até a traseira de perfil esportivo.",
    engine: "2.0 turbo",
    power: "235 cv",
    drive: "Traseira",
    seats: 5,
  },
  {
    id: "v7",
    name: "V7 GT",
    category: "SUV esportivo",
    description:
      "Teto flutuante, faróis em lâmina dupla e a resposta de um motor turbo.",
    engine: "2.0 turbo",
    power: "272 cv",
    drive: "Integral",
    seats: 5,
  },
  {
    id: "v8",
    name: "V8",
    category: "SUV touring",
    description:
      "Três fileiras de bancos e espaço para levar a família inteira na estrada.",
    engine: "2.0 híbrido",
    power: "318 cv",
    drive: "Integral",
    seats: 7,
  },
  {
    id: "v9",
    name: "V9",
    category: "SUV de luxo",
    description:
      "Linhas retas, cabine ampla e rodas de 22 polegadas dão presença ao maior SUV da linha.",
    engine: "3.0 híbrido",
    power: "405 cv",
    drive: "Integral",
    seats: 7,
  },
];
const paints = [
  ["Vermelho Rubi", "#bd1025", [1, 0, 0]],
  ["Cinza Grafite", "#52575d", [0.34, 0.36, 0.38]],
  ["Branco Pérola", "#f7f6f4", [1.24, 1.23, 1.19]],
  ["Preto Ônix", "#111214", [0.105, 0.11, 0.12]],
  ["Verde Oceano", "#116969", [0.04, 0.45, 0.41]],
  ["Azul Atlântico", "#165792", [0.03, 0.3, 0.7]],
  ["Prata Lunar", "#b9c0c4", [0.79, 0.8, 0.83]],
];
const paths = {
  wheel: "M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0M3 11h18M12 21v-6m-8-3 8 3 8-3",
  calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5h3",
  map: "M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15",
  motor: "M3 10h3l3-4h7l3 4h2v8H8l-2-3H3zM10 3h6m-3 0v3M2 8v9",
  power: "M13 2 4 14h7l-1 8 10-13h-8z",
  drive:
    "M6 6h12M6 18h12M12 6v12M3 3h4v6H3zM17 3h4v6h-4zM3 15h4v6H3zM17 15h4v6h-4z",
  seat: "M7 3a2 2 0 1 0 0 4 2 2 0 1 0 0-4M5 9l2 8h10l3 4M8 9l2 5h8l3 4M4 19h10",
};
const $ = (selector) => document.querySelector(selector);
const icon = (name) =>
  `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
const panel = $("#panel");
const content = $("#panel-body");
let selected = models[2];
let paint = 0;
let toastTimeout;
let wheel = 0,
  trim = 0,
  currentView = "exterior";
let editing = null;
const libraryKey = "vayren.garagem";
function readGarage() {
  try {
    const entries = JSON.parse(localStorage.getItem(libraryKey) || "[]");
    return Array.isArray(entries)
      ? entries
          .filter((e) => e && models.some((m) => m.id === e.id))
          .map((e, i) => ({
            ...e,
            key: e.key || "original-" + i,
            paint: paints[e.paint] ? e.paint : 0,
            wheel: e.wheel === 1 ? 1 : 0,
            trim: e.trim === 1 ? 1 : 0,
            details: e.details || {},
          }))
      : [];
  } catch {
    return [];
  }
}
let garage = readGarage();
const findModel = (id) => models.find((m) => m.id === id) || models[2];
const carState = () => ({ id: selected.id, paint, wheel, trim });
const modelOptions = (id) =>
  models
    .map(
      (m) =>
        `<option value="${m.id}" ${m.id === id ? "selected" : ""}>${editions[m.id].title}</option>`,
    )
    .join("");
function saveRow(type, state, details = {}, key = null) {
  const latest = readGarage();
  const entry = {
    key:
      key ||
      globalThis.crypto?.randomUUID?.() ||
      Date.now().toString(36) + Math.random().toString(36).slice(2),
    type,
    ...state,
    details,
  };
  const matches = (e) =>
    e.key === entry.key ||
    (!key &&
      ((type === "favorite" && e.type === type && e.id === entry.id) ||
        (type === "car" &&
          e.type === type &&
          e.id === entry.id &&
          e.paint === entry.paint &&
          e.wheel === entry.wheel &&
          e.trim === entry.trim)));
  if (!persist([entry, ...latest.filter((e) => !matches(e))])) return false;
  editing = null;
  return true;
}
function persist(entries) {
  try {
    localStorage.setItem(libraryKey, JSON.stringify(entries));
  } catch {
    const msg = "O navegador bloqueou o salvamento local.";
    if (panel.open) {
      const p = document.createElement("p");
      p.setAttribute("role", "alert");
      p.textContent = msg;
      content.append(p);
    } else toast(msg);
    return false;
  }
  garage = entries;
  refreshGarage();
  return true;
}
function refreshGarage() {
  $("#garage-count").textContent = garage.length
    ? "(" + garage.length + ")"
    : "";
  const fav = garage.some((e) => e.type === "favorite" && e.id === selected.id);
  document.querySelectorAll('[data-open="favorite"]').forEach((b) => {
    b.textContent = fav ? "Ver favorito" : "Favoritar modelo";
    b.setAttribute("aria-pressed", String(fav));
  });
  $("#save").textContent =
    editing?.type === "car" ? "Atualizar configuração" : "Salvar na garagem";
}
function present(target, title, body) {
  panel.dataset.screen = target;
  content.innerHTML = '<h2 id="panel-title">' + esc(title) + "</h2>" + body;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
  $(".close").focus({ preventScroll: true });
}
document
  .querySelectorAll("[data-icon]")
  .forEach((el) =>
    el.replaceWith(
      document.createRange().createContextualFragment(icon(el.dataset.icon)),
    ),
  );

function toast(message) {
  clearTimeout(toastTimeout);
  $("#toast").textContent = message;
  $("#toast").classList.add("on");
  toastTimeout = setTimeout(() => $("#toast").classList.remove("on"), 3000);
}

function features() {
  return [
    ["motor", "Motor", selected.engine],
    ["power", "Potência", selected.power],
    ["drive", "Tração", selected.drive],
    ["seat", "Capacidade", selected.seats + " lugares"],
  ];
}

function showroomFrame() {
  const stage = $("#vehicle-stage");
  stage.classList.toggle("interior", currentView === "interior");
  stage.innerHTML =
    currentView === "interior"
      ? `<img class="cabin" width="1350" height="760" src="${asset(selected, "interior")}" alt="Cabine conceitual do ${editions[selected.id].title}">`
      : vehicleArt(selected, paint, wheel);
  document
    .querySelectorAll("[data-view]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.view === currentView)),
    );
  $("#config-summary").innerHTML =
    `<i data-car="${selected.id}" class="material-chip ${trim ? "dark" : ""}"></i> <span>${paints[paint][0]} · Rodas ${wheelOptions[wheel].toLowerCase()} · Interior ${trimOptions(selected)[trim]}</span>`;
  $("#cabin-note").hidden = !trim || currentView !== "interior";
}
const selections = new Map();
function pick(model, color, options = {}) {
  const previous = selected.id,
    remembered = selections.get(model.id);
  if (previous !== model.id) {
    selections.set(previous, { paint, wheel, trim });
    editing = null;
    wheel = remembered?.wheel || 0;
    trim = remembered?.trim || 0;
  }
  selected = model;
  paint =
    color ??
    (previous === model.id ? paint : remembered?.paint) ??
    editions[model.id].colors[0];
  wheel = options.wheel ?? wheel;
  trim = options.trim ?? trim;
  $("#category").textContent = model.category;
  $("#model-name").textContent = "Vayren " + model.name;
  $("#model-blurb").textContent = model.description;
  $("#paint-name").textContent = paints[paint][0];
  $("#wheel-choice").selectedIndex = wheel;
  $("#trim-choice").innerHTML = trimOptions(model)
    .map((s, i) => `<option ${i === trim ? "selected" : ""}>${s}</option>`)
    .join("");
  $("#colors").innerHTML = editions[model.id].colors
    .map(
      (i) =>
        `<button class="swatch" data-color="${i}" title="${paints[i][0]}" aria-label="${paints[i][0]}" aria-pressed="${i === paint}"><span style="--paint:${paints[i][1]}"></span></button>`,
    )
    .join("");
  document.querySelectorAll(".model-tab").forEach((b) => {
    const active = b.dataset.id === model.id;
    b.setAttribute("aria-pressed", String(active));
    const thumbnail = b.querySelector("img");
    thumbnail.hidden = active;
    b.querySelector(".vehicle-art")?.remove();
    if (active)
      b.insertAdjacentHTML(
        "afterbegin",
        vehicleArt(model, paint, wheel).replace(
          'role="img"',
          'aria-hidden="true"',
        ),
      );
  });
  $("#specs").innerHTML = features()
    .map(
      ([symbol, label, value]) =>
        `<div>${icon(symbol)}<div><small>${label}</small><strong>${value}</strong></div></div>`,
    )
    .join("");
  showroomFrame();
  refreshGarage();
  if (
    model.id !== previous &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    $("#vehicle-stage").animate(
      [
        { transform: "translateX(16px)", opacity: 0.15 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 420, easing: "cubic-bezier(.22,.7,.3,1)" },
    );
}
installMaterials();
for (const model of models) {
  const b = document.createElement("button");
  b.className = "model-tab";
  b.dataset.id = model.id;
  b.innerHTML = `<img src="assets/${model.id}-thumb.webp" loading="lazy" width="240" height="160" alt=""><span>${model.category}</span><strong>${editions[model.id].title}</strong>`;
  b.onclick = () => {
    pick(model);
    if (matchMedia("(max-width:710px)").matches)
      b.parentElement.scrollTo({
        left: b.offsetLeft - b.parentElement.offsetLeft - 15,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  };
  $(".model-tabs").append(b);
}
$("#colors").onclick = (e) => {
  const b = e.target.closest("[data-color]");
  if (b) {
    currentView = "exterior";
    pick(selected, Number(b.dataset.color));
    $("#colors")
      .querySelector('[aria-pressed="true"]')
      .focus({ preventScroll: true });
  }
};
$("#wheel-choice").onchange = (e) => {
  wheel = e.target.selectedIndex;
  currentView = "exterior";
  pick(selected, paint);
};
$("#trim-choice").onchange = (e) => {
  trim = e.target.selectedIndex;
  currentView = "interior";
  showroomFrame();
};
$("#view-tabs").onclick = (e) => {
  if (e.target.dataset.view) {
    currentView = e.target.dataset.view;
    showroomFrame();
  }
};
function saveConfiguration() {
  if (
    saveRow("car", carState(), {}, editing?.type === "car" ? editing.key : null)
  )
    showGarage();
}
$("#save").onclick = saveConfiguration;
pick(selected, 0);
function openPanel(target) {
  toggleMenu(false);
  if (target === "details") {
    location.hash = "modelo/" + selected.id;
    return;
  }
  if (target === "favorite") {
    if (
      !garage.some((e) => e.type === "favorite" && e.id === selected.id) &&
      !saveRow("favorite", carState())
    )
      return;
    return showGarage();
  }
  if (target === "garage") return showGarage();
  if (target === "gallery") return showGallery();
  if (target === "compare") return showCompare();
  if (target === "drive") return showDrive();
  if (target === "trade") return showTrade();
  if (target === "finance") return showFinance();
  if (target === "save") return saveConfiguration();
  if (target === "about")
    present(
      "about",
      "Sobre a Vayren",
      '<p>A Vayren é uma montadora fictícia criada para explorar design automotivo e interação na web. Os cinco veículos e suas cabines fazem parte do portfólio de desenvolvimento de Renan Dias.</p><p class="note">As configurações e simulações ficam neste navegador. Todos os valores e especificações são conceituais.</p>',
    );
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-open]");
  if (b) openPanel(b.dataset.open);
});
$(".close").onclick = () => panel.close();
panel.addEventListener("click", (e) => {
  if (e.target === panel) {
    const r = panel.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      panel.close();
  }
});
window.addEventListener("storage", (e) => {
  if (e.key === libraryKey) {
    garage = readGarage();
    refreshGarage();
    if (panel.open && panel.dataset.screen === "garage") showGarage();
  }
});
const menu = $(".menu-toggle");
function toggleMenu(open) {
  $("#nav").classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
}
menu.onclick = () => toggleMenu(!$("#nav").classList.contains("open"));
$("#nav").onclick = () => toggleMenu(false);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && $("#nav").classList.contains("open")) {
    toggleMenu(false);
    menu.focus();
  }
});
