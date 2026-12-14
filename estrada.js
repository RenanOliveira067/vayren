// Tracking shot in the original V8 photograph's 1774 × 887 coordinates.
(() => {
  const canvas = document.querySelector("#highway");
  const button = document.querySelector("#road-toggle");
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx || !window.Path2D || !window.ResizeObserver) return;
  const mountains = hero.querySelector(".backplate");
  const trees = hero.querySelector("#pines");
  const car = new Image();
  car.src = hero.querySelector(".hero-car image").getAttribute("href");
  const outline = new Path2D(
    hero.querySelector("#car-edge path").getAttribute("d"),
  );
  const bodywork = new Path2D(
    hero.querySelector("#paint-glint path").getAttribute("d"),
  );
  const lamps = new Path2D(hero.querySelector(".lamp-light").getAttribute("d"));
  const mobile = matchMedia("(max-width: 710px)");
  const horizon = 425,
    vanishingPoint = 3110;
  const tireRadius = 0.405;
  let width, height, scale, offsetX, offsetY, left, right, bottom;
  let distance = 0,
    seconds = 0,
    lastTime = 0,
    animation = 0;
  let paused = reduced.matches,
    loaded = false,
    targetPan = 0,
    pan = 0;
  let asphalt, forest, frontWheel, rearWheel;

  function surface(w, h) {
    const texture = document.createElement("canvas");
    texture.width = w;
    texture.height = h;
    return texture.getContext("2d");
  }

  // Keep the actual alloy design. Rectify the elliptical wheel face before
  // integrating multiple shutter samples and projecting it back onto the axle.
  function spinTexture(x, y, rx, ry) {
    const rim = surface(216, 216);
    const blurred = surface(216, 216);
    rim.drawImage(car, x - rx, y - ry, rx * 2, ry * 2, 0, 0, 216, 216);
    blurred.translate(108, 108);
    blurred.beginPath();
    blurred.arc(0, 0, 108, 0, Math.PI * 2);
    blurred.clip();
    const samples = 24;
    for (let i = 0; i < samples; i++) {
      blurred.save();
      blurred.rotate((i / (samples - 1) - 0.5) * 0.46);
      blurred.globalAlpha = 1 / (i + 1);
      blurred.drawImage(rim.canvas, -108, -108);
      blurred.restore();
    }
    return { x, y, rx, ry, texture: blurred.canvas };
  }

  function drawWheel(wheel, angle) {
    const { x, y, rx, ry, texture } = wheel;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx / 108, ry / 108);
    ctx.rotate(angle);
    ctx.drawImage(texture, -108, -108);
    ctx.rotate(-angle);
    const sheen = ctx.createLinearGradient(0, -108, 12, 108);
    sheen.addColorStop(0, "#ffe9ca38");
    sheen.addColorStop(0.47, "#0f111d45");
    sheen.addColorStop(1, "#ffcf901c");
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(0, 0, 108, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // A repeatable layer of motion-blurred aggregate on top of the photographed asphalt.
  function aggregate() {
    const tile = surface(1024, 256);
    let seed = 8463;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    for (let i = 0; i < 5500; i++) {
      const x = random() * 1024,
        y = random() * 256,
        w = 4 + random() ** 3 * 110;
      tile.fillStyle = random() > 0.55 ? "#ffdbaf" : "#14131c";
      tile.globalAlpha = 0.025 + random() * 0.105;
      tile.fillRect(x, y, w, 0.4 + random() * 1.3);
      if (x + w > 1024) tile.fillRect(x - 1024, y, w, 1);
    }
    return ctx.createPattern(tile.canvas, "repeat");
  }

  function softenForestEdges() {
    const layer = surface(trees.naturalWidth, trees.naturalHeight);
    const { width: w, height: h } = layer.canvas;
    layer.drawImage(trees, 0, 0);
    layer.globalCompositeOperation = "destination-in";
    const blend = layer.createLinearGradient(0, 0, w, 0);
    blend.addColorStop(0, "transparent");
    blend.addColorStop(0.085, "black");
    blend.addColorStop(0.91, "black");
    blend.addColorStop(1, "transparent");
    layer.fillStyle = blend;
    layer.fillRect(0, 0, w, h);
    return layer.canvas;
  }

  function resize() {
    const bounds = canvas.parentElement.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    width = bounds.width;
    height = bounds.height;
    const resolution = Math.min(
      devicePixelRatio || 1,
      2,
      2100 / width,
      1260 / height,
    );
    canvas.width = Math.round(width * resolution);
    canvas.height = Math.round(height * resolution);
    const shotWidth = mobile.matches ? width * 1.71 : width;
    scale = Math.min(shotWidth / 1774, height / 887);
    offsetX =
      (shotWidth - 1774 * scale) / 2 +
      (mobile.matches ? width * 0.995 - shotWidth : 0);
    offsetY = (height - 887 * scale) / 2 + (mobile.matches ? height * 0.03 : 0);
    left = -offsetX / scale;
    right = (width - offsetX) / scale;
    bottom = (height - offsetY) / scale;
    ctx.setTransform(
      scale * resolution,
      0,
      0,
      scale * resolution,
      offsetX * resolution,
      offsetY * resolution,
    );
    paintScene();
  }

  function roadY(x, slope) {
    return horizon + (vanishingPoint - x) * slope;
  }

  // Points on each parallel lane approach the same vanishing point. The far
  // shoulder has less screen travel per metre than the near lane markings.
  function project(metres, depth) {
    return vanishingPoint - (vanishingPoint - 1200) / (1 + metres * depth);
  }
  function stripe(slope, thickness, color, x0 = left - 5, x1 = right + 5) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x0, roadY(x0, slope));
    ctx.lineTo(x1, roadY(x1, slope));
    ctx.lineTo(x1, roadY(x1, slope + thickness));
    ctx.lineTo(x0, roadY(x0, slope + thickness));
    ctx.closePath();
    ctx.fill();
  }

  function drawForest(y, w, h, travel, opacity) {
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.transform(1, -0.058, 0, 1, 0, y);
    const spacing = w * 0.81;
    let x =
      left + ((((travel - left) % spacing) + spacing) % spacing) - spacing * 2;
    for (; x < right + 20; x += spacing) ctx.drawImage(forest, x, -h, w, h);
    ctx.restore();
  }

  function landscape() {
    const skyWidth = Math.max(1940, right - left + 135);
    const skyHeight = Math.max(945, 2 * (offsetY / scale + 260));
    const drift = 29 * Math.sin(seconds * 0.13) + pan * 7;
    const skyTop = 201 - skyHeight * 0.457 + Math.sin(seconds * 0.43) * 2;
    ctx.fillStyle = "#73849a";
    ctx.fillRect(
      left - 3,
      -offsetY / scale - 3,
      right - left + 6,
      bottom + offsetY / scale + 6,
    );
    ctx.drawImage(
      mountains,
      (1774 - skyWidth) * 0.5 + drift,
      skyTop,
      skyWidth,
      skyHeight,
    );
    drawForest(638, 1700, 383, distance * 6.5 + 400, 0.8);
    drawForest(658, 1390, 330, distance * 17.2 + 840, 1);
  }

  function highway() {
    const edge = 0.063;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(left - 3, roadY(left - 3, edge));
    ctx.lineTo(right + 3, roadY(right + 3, edge));
    ctx.lineTo(right + 3, bottom + 3);
    ctx.lineTo(left - 3, bottom + 3);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(
      mountains,
      0,
      681,
      1774,
      206,
      left - 3,
      425,
      right - left + 6,
      bottom - 425 + 4,
    );
    ctx.fillStyle = "#24243042";
    ctx.fillRect(left - 3, 420, right - left + 6, bottom);
    // Texture streaks and painted lines travel along the same road plane.
    for (let band = 0; band < 10; band++) {
      const slope = edge + band * 0.038;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(left - 3, roadY(left - 3, slope) - 1);
      ctx.lineTo(right + 3, roadY(right + 3, slope) - 1);
      ctx.lineTo(right + 3, roadY(right + 3, slope + 0.038));
      ctx.lineTo(left - 3, roadY(left - 3, slope + 0.038));
      ctx.closePath();
      ctx.clip();
      const travel = (distance * 510 * (slope + 0.019)) % 1024;
      ctx.transform(
        1,
        -slope - 0.019,
        0,
        1,
        travel,
        horizon + vanishingPoint * (slope + 0.019) - travel * (slope + 0.019),
      );
      ctx.fillStyle = asphalt;
      ctx.fillRect(left - 1100, -420, right - left + 2200, 1160);
      ctx.restore();
    }
    stripe(0.064, 0.014, "#302b2daa");
    stripe(0.079, 0.003, "#ebd5afbb");
    stripe(0.085, 0.001, "#100f1659");
    stripe(0.15, 0.009, "#18172235");
    stripe(0.181, 0.005, "#13141735");
    for (let z = (distance % 12) - 11; z < 56; z += 12) {
      const start = project(z, 0.055),
        end = project(z + 4.4, 0.055);
      if (end < left || start > right) continue;
      stripe(0.202, 0.011, "#fff5dc21", start - 36, end + 28);
      stripe(0.203, 0.008, "#e8dfcfaa", start, end);
    }
    ctx.restore();

    // Reflective barrier, supports and short glints pass behind the car.
    for (let z = (distance % 5) - 23; z < 80; z += 5) {
      const x = project(z, 0.0205);
      if (x < left - 35 || x > right + 35) continue;
      const ratio = (vanishingPoint - x) / 1910;
      const base = roadY(x, edge);
      ctx.fillStyle = "#27242ad9";
      ctx.fillRect(x, base - 49 * ratio, 12 * ratio, 51 * ratio);
      ctx.fillStyle = "#e0b48988";
      ctx.fillRect(x + 9 * ratio, base - 48 * ratio, 3 * ratio, 48 * ratio);
    }
    stripe(0.035, 0.017, "#3c3736");
    stripe(0.035, 0.0016, "#e5c294");
    stripe(0.037, 0.004, "#857365");
    stripe(0.041, 0.003, "#514947");
    stripe(0.045, 0.002, "#a18c76");
    stripe(0.048, 0.004, "#2b282c");
    for (let z = (distance % 15) - 24; z < 85; z += 15) {
      const x = project(z, 0.0205);
      if (x < left - 50 || x > right + 50) continue;
      const ratio = (vanishingPoint - x) / 1910;
      ctx.fillStyle = "#fbb95a";
      ctx.fillRect(x, roadY(x, 0.039), 17 * ratio, 6 * ratio);
      ctx.fillStyle = "#ffc58944";
      ctx.fillRect(x - 16 * ratio, roadY(x, 0.039), 44 * ratio, 6 * ratio);
    }
  }

  function shadow(x, y, w, h, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(w, h);
    const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    fade.addColorStop(0, "#07070aea");
    fade.addColorStop(0.62, "#07070ac2");
    fade.addColorStop(1, "#06060a00");
    ctx.fillStyle = fade;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  function paintScene() {
    if (!width || !loaded) return;
    landscape();
    highway();
    // The dolly follows at a changing distance along the vehicle's heading.
    const approach = seconds === 0 && paused ? 0 : Math.exp(-seconds * 0.95);
    const axleScale = 1 - 0.155 * approach + 0.012 * Math.sin(seconds * 0.83);
    const shift = 82 * approach + 17 * Math.sin(seconds * 1.13) + pan * 3;
    ctx.save();
    ctx.translate(1355 + shift, 749 - shift * 0.18);
    ctx.scale(axleScale, axleScale);
    ctx.translate(-1355, -749);
    shadow(1230, 712, 533, 61, -0.061);
    shadow(902, 734, 118, 14, -0.009);
    shadow(1343, 748, 109, 12, -0.035);
    shadow(1637, 696, 77, 9, -0.054);
    ctx.save();
    ctx.clip(outline);
    ctx.drawImage(car, 0, 0, 1774, 887);
    if (!paused || seconds > 0) {
      const angle = -distance / tireRadius;
      drawWheel(frontWheel, angle);
      drawWheel(rearWheel, angle);
    }
    const shine = (seconds % 4.9) / 4.9;
    if (shine < 0.65) {
      ctx.save();
      ctx.clip(bodywork);
      const x = 450 + shine * 2390;
      const glint = ctx.createLinearGradient(x, 300, x + 220, 375);
      glint.addColorStop(0, "#ffedcf00");
      glint.addColorStop(0.48, "#ffefcc40");
      glint.addColorStop(1, "#fff4d400");
      ctx.fillStyle = glint;
      ctx.fillRect(780, 365, 950, 260);
      ctx.restore();
    }
    const light =
      paused && !seconds
        ? 1
        : Math.max(0, Math.min(1, (seconds - 0.38) * 1.75));
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(16,25,40," + 0.8 * (1 - light) + ")";
    ctx.stroke(lamps);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(228,245,255," + light + ")";
    ctx.shadowColor = "#b5dbff";
    ctx.shadowBlur = 8;
    ctx.stroke(lamps);
    ctx.restore();
    ctx.restore();
  }

  function tick(time) {
    if (!lastTime) lastTime = time;
    const elapsed = Math.min((time - lastTime) / 1000, 0.075);
    if (elapsed >= 1 / 50) {
      seconds += elapsed;
      distance += elapsed * (21.4 + 1.8 * Math.sin(seconds * 0.49));
      pan += (targetPan - pan) * Math.min(1, elapsed * 5);
      paintScene();
      lastTime = time;
    }
    animation = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(animation);
    lastTime = 0;
    const label = paused ? "Reproduzir animação" : "Pausar animação";
    hero.classList.toggle("road-paused", paused);
    button.setAttribute("aria-label", label);
    button.title = label;
    if (
      !loaded ||
      home.hidden ||
      hero.classList.contains("inactive") ||
      document.hidden ||
      panel.open
    )
      return;
    if (!paused) animation = requestAnimationFrame(tick);
  }
  hero.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse")
      targetPan = (event.clientX / innerWidth - 0.5) * 2;
  });
  hero.addEventListener("pointerleave", () => (targetPan = 0));
  hero.addEventListener("visibilityupdate", sync);
  new MutationObserver(sync).observe(panel, {
    attributes: true,
    attributeFilter: ["open"],
  });
  button.onclick = () => {
    paused = !paused;
    sync();
  };
  reduced.addEventListener("change", () => {
    paused = reduced.matches;
    sync();
  });
  Promise.all([mountains.decode(), trees.decode(), car.decode()])
    .then(() => {
      frontWheel = spinTexture(1364, 633, 46, 93);
      rearWheel = spinTexture(1669, 601, 26, 76);
      asphalt = aggregate();
      forest = softenForestEdges();
      loaded = true;
      canvas.hidden = false;
      button.hidden = false;
      resize();
      hero.classList.add("road-ready");
      new ResizeObserver(resize).observe(canvas.parentElement);
      sync();
    })
    .catch(() => {
      canvas.hidden = true;
      button.hidden = true;
      hero.classList.remove("road-ready");
    });
})();
