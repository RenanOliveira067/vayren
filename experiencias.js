const sectionLabels = {
  favorite: "Favoritos",
  car: "Configurações",
  compare: "Comparações",
  drive: "Planos de test-drive",
  trade: "Fichas de troca",
  finance: "Simulações de financiamento",
};
const routeNames = ["Cidade", "Estrada", "Cidade e estrada"];
function dateToday() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
function stateFor(id) {
  return { ...carState(), id };
}
function confirmation(type, state, details, old) {
  if (old?.description) details.original = old.description;
  else if (old?.details?.original) details.original = old.details.original;
  if (saveRow(type, state, details, old?.key)) showGarage();
}
function paymentFor(price, deposit, months, percent) {
  const principal = price - deposit,
    rate = percent / 100;
  const payment = rate
    ? (principal * rate) / -Math.expm1(-months * Math.log1p(rate))
    : principal / months;
  return {
    payment,
    principal,
    total: deposit + payment * months,
    interest: payment * months - principal,
  };
}
function descriptionOf(e) {
  const d = e.details || {};
  if (e.description && !Object.keys(d).length) return e.description;
  if (e.type === "drive")
    return [d.date?.split("-").reverse().join("/"), d.time, d.route]
      .filter(Boolean)
      .join(" · ");
  if (e.type === "trade")
    return [
      d.brand,
      d.model,
      d.year,
      Number(d.km).toLocaleString("pt-BR") + " km",
      d.condition,
    ]
      .filter(Boolean)
      .join(" · ");
  if (e.type === "compare")
    return (d.ids || [e.id]).map((id) => findModel(id).name).join(" / ");
  if (e.type === "finance")
    return (
      d.months +
      " × " +
      money(paymentFor(d.price, d.deposit, d.months, d.rate).payment) +
      " · entrada de " +
      money(d.deposit)
    );
  if (e.type === "car")
    return [
      paints[e.paint][0],
      wheelOptions[e.wheel],
      trimOptions(findModel(e.id))[e.trim],
    ].join(" · ");
  return findModel(e.id).category;
}
function showGarage() {
  garage = readGarage();
  editing = null;
  refreshGarage();
  let html =
    '<p class="note">Sua coleção e seus planos ficam salvos neste navegador.</p>';
  for (const [type, label] of Object.entries(sectionLabels)) {
    const records = garage.filter((e) => e.type === type);
    if (!records.length) continue;
    html +=
      `<section class="garage-group"><h3>${label} · ${records.length}</h3>` +
      records
        .map(
          (e) =>
            `<div class="saved-row"><div><strong>${type === "compare" ? "Comparação de modelos" : "Vayren " + findModel(e.id).name}</strong><small>${esc(descriptionOf(e))}</small></div><div class="row-tools"><button data-view-record="${esc(e.key)}">Ver</button><button data-edit="${esc(e.key)}">Editar</button><button data-remove="${esc(e.key)}">Excluir</button></div></div>`,
        )
        .join("") +
      "</section>";
  }
  if (!garage.length)
    html +=
      '<p class="empty">Sua garagem está vazia. Comece escolhendo um modelo no showroom.</p>';
  html +=
    '<a href="#modelos" class="button" id="garage-explore">Explorar modelos</a>';
  present("garage", "Minha garagem", html);
  $("#garage-explore").onclick = () => panel.close();
  content.querySelectorAll("[data-view-record]").forEach((button) => {
    button.onclick = () => {
      const record = garage.find(
        (entry) => entry.key === button.dataset.viewRecord,
      );
      if (record.type === "compare") return showCompare(record);
      if (record.type === "finance") return showFinance(record);
      panel.close();
      currentView = "exterior";
      pick(findModel(record.id), record.paint, {
        wheel: record.wheel,
        trim: record.trim,
      });
      location.hash = "vitrine";
      $("#vitrine").scrollIntoView();
    };
  });
  content.querySelectorAll("[data-remove]").forEach(
    (b) =>
      (b.onclick = () => {
        if (persist(readGarage().filter((e) => e.key !== b.dataset.remove)))
          showGarage();
      }),
  );
  content
    .querySelectorAll("[data-edit]")
    .forEach(
      (b) =>
        (b.onclick = () =>
          editRecord(garage.find((e) => e.key === b.dataset.edit))),
    );
}
function editRecord(e) {
  if (!e) return;
  if (e.type === "car") {
    currentView = "exterior";
    pick(findModel(e.id), e.paint, { wheel: e.wheel, trim: e.trim });
    panel.close();
    location.hash = "vitrine";
    editing = e;
    refreshGarage();
    $("#vitrine").scrollIntoView();
    $("#wheel-choice").focus({ preventScroll: true });
    return;
  }
  if (e.type === "favorite") {
    present(
      "favorite",
      "Editar favorito",
      `<form><label>Modelo<select name="model">${modelOptions(e.id)}</select></label><button class="button">Atualizar favorito</button></form>`,
    );
    content.querySelector("form").onsubmit = (ev) => {
      ev.preventDefault();
      confirmation(
        "favorite",
        stateFor(ev.currentTarget.elements.model.value),
        {},
        e,
      );
    };
    return;
  }
  ({
    drive: showDrive,
    trade: showTrade,
    finance: showFinance,
    compare: showCompare,
  })[e.type]?.(e);
}
function showCompare(old) {
  let ids = old?.details?.ids?.filter((id) =>
    models.some((m) => m.id === id),
  ) || [selected.id, models.find((m) => m.id !== selected.id).id];
  function render(focusId) {
    const chosen = ids.map(findModel);
    const rows = [
      ["Motor", (m) => m.engine],
      ["Potência", (m) => m.power],
      ["Tração", (m) => m.drive],
      ["Passageiros", (m) => m.seats],
      ["Valor conceitual", (m) => money(editions[m.id].value)],
      ["Diferencial", (m) => editions[m.id].extra],
    ];
    const toggles = models
      .map(
        (m) =>
          `<button data-compare="${m.id}" aria-pressed="${ids.includes(m.id)}" ${!ids.includes(m.id) && ids.length >= 3 ? "disabled" : ""}>${m.name}</button>`,
      )
      .join("");
    const table = chosen.length
      ? `<div class="table-wrap" tabindex="0" aria-label="Tabela comparativa"><table><thead><tr><th scope="col">Modelos</th>${chosen.map((m) => `<th scope="col"><img src="assets/${m.id}-thumb.webp" alt="">${m.name}</th>`).join("")}</tr></thead><tbody>${rows
          .map(([label, get]) => {
            const vals = chosen.map(get);
            return `<tr class="${new Set(vals).size > 1 ? "diff" : ""}"><th scope="row">${label}</th>${vals.map((v) => "<td>" + v + "</td>").join("")}</tr>`;
          })
          .join("")}</tbody></table></div>`
      : "";
    present(
      "compare",
      "Comparar modelos",
      `<p class="note">Selecione até três veículos. A linha vermelha marca os itens que diferem.</p><div class="compare-select">${toggles}</div>${table}<button class="button" id="store-compare" ${ids.length < 2 ? "disabled" : ""}>Salvar comparação</button>`,
    );
    content.querySelectorAll("[data-compare]").forEach(
      (b) =>
        (b.onclick = () => {
          const id = b.dataset.compare;
          ids = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
          render(id);
        }),
    );
    if (focusId)
      content.querySelector('[data-compare="' + focusId + '"]').focus();
    $("#store-compare").onclick = () =>
      confirmation("compare", stateFor(ids[0]), { ids: [...ids] }, old);
  }
  render();
}
function showDrive(old) {
  const previous = old?.details || {};
  const legacy = (old?.description || "").split(" · ");
  const draft = {
    id: old?.id || selected.id,
    route: previous.route || legacy[2] || routeNames[0],
    date: previous.date || legacy[1]?.split("/").reverse().join("-") || "",
    time: previous.time || "10:00",
  };
  const titles = [
    "Escolha o modelo",
    "Escolha o percurso",
    "Data e horário",
    "Revise seu plano",
    "Confirmar simulação",
  ];
  let step = 0;
  function render() {
    const headings = [
      `<label>Veículo<select name="id">${modelOptions(draft.id)}</select></label>`,
      `<label>Percurso<select name="route">${routeNames.map((n) => `<option ${draft.route === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>`,
      `<div class="form-pair"><label>Data desejada<input required type="date" name="date" min="${dateToday()}" value="${esc(draft.date)}"></label><label>Horário<input required type="time" name="time" value="${esc(draft.time)}"></label></div>`,
      `<div class="review"><p><strong>Vayren ${findModel(draft.id).name}</strong></p><p>${esc(draft.route)} · ${esc(draft.date.split("-").reverse().join("/"))} às ${esc(draft.time)}</p></div>`,
      "<p>Confirme para guardar este plano pessoal na sua garagem. O test-drive é uma simulação de portfólio, sem reserva em concessionária.</p>",
    ];
    present(
      "drive",
      "Planejar test-drive",
      `<p class="note">Simulação de test-drive</p><div class="step-meta">Etapa ${step + 1} de 5 · ${titles[step]}</div><div class="step-line"><i style="width:${(step + 1) * 20}%"></i></div><form>${headings[step]}<div class="panel-actions">${step ? '<button type="button" class="ghost" id="prev-step">Voltar</button>' : ""}<button class="button">${step === 4 ? "Confirmar simulação" : "Continuar"}</button></div></form>`,
    );
    const form = content.querySelector("form");
    if (step)
      $("#prev-step").onclick = () => {
        Object.assign(draft, Object.fromEntries(new FormData(form)));
        step--;
        render();
      };
    form.onsubmit = (e) => {
      e.preventDefault();
      Object.assign(draft, Object.fromEntries(new FormData(form)));
      if (step === 2 && new Date(draft.date + "T" + draft.time) <= new Date()) {
        const field = form.elements.time;
        field.setCustomValidity("Escolha uma data e um horário futuros.");
        field.reportValidity();
        form.oninput = () => field.setCustomValidity("");
        return;
      }
      if (step < 4) {
        step++;
        render();
      } else
        confirmation(
          "drive",
          stateFor(draft.id),
          { date: draft.date, time: draft.time, route: draft.route },
          old,
        );
    };
  }
  render();
}
function showTrade(old) {
  const legacy = (old?.description || "").split(" · "),
    car = (legacy[1] || "").split(" ");
  const d = {
    brand: car[0] || "",
    model: car.slice(1).join(" "),
    year: legacy[2] || "",
    km: (legacy[3] || "").replace(/\D/g, ""),
    condition: "Bom",
    ...old?.details,
  };
  const fields = [
    ["Marca", "brand", d.brand],
    ["Modelo do usado", "model", d.model],
  ]
    .map(
      ([label, key, val]) =>
        `<label>${label}<input required maxlength="60" name="${key}" value="${esc(val)}" pattern=".*\\S.*"></label>`,
    )
    .join("");
  present(
    "trade",
    "Seu usado na troca",
    `<p class="note">Ficha demonstrativa para organizar os dados do seu carro.</p><form><div class="form-pair">${fields}</div><div class="form-pair"><label>Ano<input required name="year" type="number" min="1900" max="${new Date().getFullYear() + 1}" value="${esc(d.year)}"></label><label>Quilometragem (km)<input required name="km" type="number" min="0" max="9999999" value="${esc(d.km)}"></label></div><label>Estado de conservação<select name="condition">${["Excelente", "Bom", "Regular", "Precisa de reparos"].map((s) => `<option ${s === d.condition ? "selected" : ""}>${s}</option>`).join("")}</select></label><label>Vayren desejado<select name="id">${modelOptions(old?.id || selected.id)}</select></label><button class="button">Salvar ficha na garagem</button></form>`,
  );
  content.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const { id, ...data } = Object.fromEntries(new FormData(e.currentTarget));
    confirmation("trade", stateFor(id), data, old);
  };
}
function showFinance(old) {
  const id = old?.id || selected.id,
    d = {
      price: editions[id].value,
      deposit: 50000,
      rate: 1.5,
      months: 36,
      ...old?.details,
    };
  present(
    "finance",
    "Simulador de financiamento",
    `<p class="note">Valores conceituais em reais. Parcelas fixas com juros mensais, sem tarifas, seguros ou impostos.</p><form><label>Modelo<select name="id">${modelOptions(id)}</select></label><div class="form-pair"><label>Valor do veículo (R$)<input required type="number" step=".01" min="1" max="99999999" name="price" value="${esc(d.price)}"></label><label>Entrada (R$)<input required type="number" step=".01" min="0" name="deposit" value="${esc(d.deposit)}"></label></div><input type="range" name="slider" aria-label="Ajustar valor da entrada" min="0" max="${esc(d.price)}" step="1" value="${esc(d.deposit)}"><div class="form-pair"><label>Prazo<select name="months">${[12, 24, 36, 48, 60].map((n) => `<option value="${n}" ${n === Number(d.months) ? "selected" : ""}>${n} meses</option>`).join("")}</select></label><label>Juros ao mês (%)<input required type="number" name="rate" min="0" max="100" step=".01" value="${esc(d.rate)}"></label></div><output class="calc-results" aria-live="polite"></output><button class="button">Salvar simulação</button></form>`,
  );
  const form = content.querySelector("form"),
    f = form.elements;
  function values() {
    return Object.fromEntries(
      ["price", "deposit", "months", "rate"].map((k) => [
        k,
        Number(f[k].value),
      ]),
    );
  }
  function calculate() {
    const { price, deposit, months, rate } = values();
    f.deposit.max = price;
    f.slider.max = price;
    f.slider.value = deposit;
    const out = form.querySelector("output"),
      valid = form.checkValidity();
    form.querySelector("button").disabled = !valid;
    if (!valid) {
      out.textContent =
        deposit > price
          ? "A entrada deve ser menor ou igual ao valor do veículo."
          : "Confira os valores informados.";
      return;
    }
    const p = paymentFor(price, deposit, months, rate);
    out.innerHTML = `<strong>${months} × ${money(p.payment)}</strong><span>Financiado · ${money(p.principal)}</span><span>Juros estimados · ${money(p.interest)}</span><span>Total com entrada · ${money(p.total)}</span>`;
  }
  form.oninput = (e) => {
    if (e.target === f.id) f.price.value = editions[f.id.value].value;
    if (e.target === f.slider) f.deposit.value = f.slider.value;
    calculate();
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    confirmation("finance", stateFor(f.id.value), values(), old);
  };
  calculate();
}
function showGallery() {
  const frames = galleryFor(selected);
  let angle = 0;
  let index = currentView === "interior" ? 1 : 0,
    zoom = false;
  present(
    "gallery",
    editions[selected.id].title,
    `<div class="gallery-photo" id="gallery-photo"></div><div class="gallery-controls" role="group" aria-label="Vistas do veículo">${frames.map((f, i) => `<button data-frame="${i}">${f.label}</button>`).join("")}<button id="zoom">Ampliar</button></div><p id="frame-caption" class="note" aria-live="polite"></p>`,
  );
  function render() {
    const frame = frames[index],
      box = $("#gallery-photo");
    box.classList.toggle("zoom", zoom);
    box.innerHTML =
      frame.type === "vehicle"
        ? vehicleArt(selected, paint, wheel)
        : `<img src="${frame.images?.[angle] || frame.src}" alt="${editions[selected.id].title} · ${frame.label}">`;
    content
      .querySelectorAll("[data-frame]")
      .forEach((b, i) => b.setAttribute("aria-pressed", String(i === index)));
    $("#zoom").textContent = zoom ? "Reduzir" : "Ampliar";
    $("#zoom").setAttribute("aria-pressed", String(zoom));
    $("#frame-caption").textContent =
      index + 1 + " de " + frames.length + " · " + frame.label;
  }
  const change = (i) => {
    index = (i + frames.length) % frames.length;
    zoom = false;
    render();
  };
  content
    .querySelectorAll("[data-frame]")
    .forEach((b) => (b.onclick = () => change(Number(b.dataset.frame))));
  $("#zoom").onclick = () => {
    zoom = !zoom;
    render();
  };
  const box = $("#gallery-photo");
  let start = null;
  box.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    start = e.clientX;
    box.setPointerCapture(e.pointerId);
  };
  box.onpointermove = (e) => {
    const photos = frames[index].images;
    if (!photos || start === null || !e.isPrimary) return;
    const increment = Math.trunc((e.clientX - start) / 12);
    if (!increment) return;
    angle =
      (((angle + increment) % photos.length) + photos.length) % photos.length;
    box.querySelector("img").src = photos[angle];
    start += increment * 12;
  };
  box.onpointerup = (e) => {
    if (
      !frames[index].images &&
      start !== null &&
      Math.abs(e.clientX - start) > 40
    )
      change(index + (e.clientX < start ? 1 : -1));
    start = null;
  };
  box.onpointercancel = () => (start = null);
  content.querySelector(".gallery-controls").onkeydown = (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      change(index + (e.key === "ArrowRight" ? 1 : -1));
      content.querySelector('[data-frame="' + index + '"]').focus();
    }
  };
  render();
}
