// Presentation data supplements the original five technical records in app.js.
const editions = {
  v4: {
    title: "V4 Urban",
    value: 135000,
    colors: [0, 2, 3, 5, 1, 6, 4],
    trim: "Tecido técnico",
    extra: "Inserções têxteis e comandos centrais ao alcance da mão.",
    tech: "Painel digital compacto e central multimídia elevada.",
    wheels: [
      [314, 244, 24, 43],
      [467, 218, 12, 36],
    ],
    glass: 115,
    lamps: [
      "30,150 67,161 186,161 278,145 264,177 71,179 28,169",
      "457,107 484,117 484,132 472,125",
    ],
  },
  s6: {
    title: "S6 Fastback",
    value: 168000,
    colors: [0, 1, 2, 3, 5, 6, 4],
    trim: "Couro bordô",
    extra: "Bancos baixos e console contínuo acompanham o perfil fastback.",
    tech: "Instrumentos digitais integrados à faixa horizontal do painel.",
    wheels: [
      [301, 217, 23, 44],
      [470, 197, 12, 34],
    ],
    glass: 120,
    lamps: [
      "18,155 64,177 178,177 266,151 253,180 167,193 52,190 18,179",
      "467,115 494,123 493,134 479,128",
    ],
  },
  v7: {
    title: "V7 GT",
    value: 180000,
    colors: [0, 1, 2, 3, 4, 5, 6],
    trim: "Camurça GT",
    extra: "Bancos esportivos com costura dupla e faixa central vermelha.",
    tech: "Instrumentos digitais e iluminação ambiente em vermelho.",
    wheels: [
      [312, 238, 26, 44],
      [464, 215, 11, 34],
    ],
    glass: 114,
    lamps: [
      "27,144 74,164 189,161 280,142 263,164 195,177 69,179 27,162",
      "456,119 483,126 483,137 472,132",
    ],
  },
  v8: {
    title: "V8 Touring",
    value: 228000,
    colors: [6, 0, 2, 3, 4, 1, 5],
    trim: "Madeira natural",
    extra: "Madeira de poros abertos e assentos conhaque em três fileiras.",
    tech: "Tela central horizontal e instrumentos à frente do condutor.",
    wheels: [
      [315, 237, 25, 48],
      [469, 214, 11, 37],
    ],
    glass: 111,
    lamps: [
      "19,143 55,155 191,153 286,139 276,161 201,170 56,169 17,160",
      "465,110 491,118 492,128 474,124",
    ],
  },
  v9: {
    title: "V9 Grand",
    value: 292000,
    colors: [3, 6, 0, 1, 2, 4, 5],
    trim: "Carvalho escuro",
    extra: "Couro marfim, assentos acolchoados e detalhes de carvalho.",
    tech: "Painel panorâmico e comandos metálicos no console central.",
    wheels: [
      [312, 242, 23, 45],
      [464, 221, 10, 36],
    ],
    glass: 117,
    lamps: [
      "19,142 62,154 191,152 278,143 274,163 204,169 60,170 16,161",
      "462,117 496,124 496,138 481,131",
    ],
  },
};
const trimOptions = (m) => [editions[m.id].trim, "Grafite texturizado"];
const wheelOptions = ["Prata usinada", "Grafite acetinado"];
const asset = (m, view = "exterior") =>
  "assets/" + m.id + (view === "interior" ? "-interior" : "") + ".webp";
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const money = (n) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    n,
  );
function galleryFor(m) {
  // Each optional turntable frame is a calibrated photograph in angular order.
  // Only expose a turntable when the complete series for this model is available.
  const spin = editions[m.id].turntable;
  const frames = [
    { type: "vehicle", label: "Exterior" },
    { src: asset(m, "interior"), label: "Cabine" },
  ];
  if (spin?.length >= 12 && spin.every(Boolean)) {
    frames.push({ type: "sequence", images: spin, label: "360°" });
  }
  if (m.id === "v8")
    frames.push(
      { src: "assets/rota.webp", label: "Na estrada" },
      { src: "assets/abertura.webp", label: "Ao entardecer" },
    );
  if (m.id === "v7")
    frames.push({ src: "assets/entrega.webp", label: "No showroom" });
  return frames;
}
// Each car has its own paint and rim masks in 500 × 333 studio coordinates.
// Only a sufficiently red surface within the body mask receives a paint finish.
function installMaterials() {
  const maskDefs = models
    .map((m) => {
      const e = editions[m.id];
      const wheels = e.wheels
        .map(
          ([x, y, rx, ry]) =>
            `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`,
        )
        .join("");
      const guards = e.wheels
        .map(
          ([x, y, rx, ry]) =>
            `<ellipse cx="${x}" cy="${y}" rx="${rx + 7}" ry="${ry + 9}"/>`,
        )
        .join("");
      return `<mask id="paint-${m.id}" maskUnits="userSpaceOnUse" x="0" y="0" width="500" height="333"><rect y="${e.glass - 5}" width="500" height="218" fill="white"/><g fill="black">${guards}${e.lamps.map((p) => '<polygon points="' + p + '"/>').join("")}</g></mask><clipPath id="rims-${m.id}">${wheels}</clipPath>`;
    })
    .join("");
  const filterDefs = paints
    .map(
      (
        [, , [r, g, b]],
        i,
      ) => `<filter id="finish-${i}" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
  <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  9 -4.5 -4.5 0 -0.32" result="redMask"/>
  <feColorMatrix in="SourceGraphic" values="${r} ${1 - r} 0 0 0  ${g} ${1 - g} 0 0 0  ${b} ${-b} 1 0 0  0 0 0 1 0" result="paint"/>
  <feComposite in="paint" in2="redMask" operator="in"/></filter>`,
    )
    .join("");
  document.querySelector("#paint-definitions").innerHTML =
    `<svg width="0" height="0" aria-hidden="true"><defs>${maskDefs}${filterDefs}<filter id="graphite" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="linear" slope=".53"/><feFuncG type="linear" slope=".55"/><feFuncB type="linear" slope=".58"/></feComponentTransfer></filter></defs></svg>`;
}
function vehicleArt(m, color = 0, wheel = 0) {
  const pic = `<image href="${asset(m)}" width="500" height="333"/>`;
  return `<svg class="vehicle-art" viewBox="0 0 500 333" role="img" aria-label="Vayren ${m.name}, ${paints[color][0]}, rodas ${wheelOptions[wheel]}">${pic}${color ? `<g mask="url(#paint-${m.id})"><g filter="url(#finish-${color})">${pic}</g></g>` : ""}${wheel ? `<g clip-path="url(#rims-${m.id})"><g filter="url(#graphite)">${pic}</g></g>` : ""}</svg>`;
}
