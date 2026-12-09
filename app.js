import * as THREE from "three";
import { createEnvironment } from "./terrain.js";
import { createHouses } from "./houses.js";
import { createTrain, createCharacters } from "./train.js";

const home = { azimuth: 0.20, elevation: 0.64 };
const fullTurn = 2 * Math.PI;
const houseIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2 11 10-8 10 8M5 10v11h14V10M10 21v-6h4v6"/></svg>`;

export function startVillage(showFallback) {
  const stage = document.querySelector("#village");
  const canvas = document.querySelector("#village-view");
  const reset = document.querySelector("#reset-view");
  const timeControl = document.querySelector(".time-control");
  const dayButton = timeControl.querySelector('[data-time-choice="day"]');
  const nightButton = timeControl.querySelector('[data-time-choice="night"]');
  const timeLabel = document.querySelector("#time-label");
  const houseControls = document.querySelector("#house-controls");
  const houseStatus = document.querySelector("#house-status");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = matchMedia("(pointer: coarse)").matches || innerWidth <= 700;
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: mobile ? "low-power" : "high-performance",
  });
  if (!context) return showFallback();
  const rendererName = context.getParameter(context.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER);
  const software = /swiftshader|llvmpipe|software/i.test(rendererName);
  const lowPower = mobile || software;
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x5e718a, 37, 112);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.2, 140);
  const aim = new THREE.Vector3(0, 1.05, 0);
  const hemisphere = new THREE.HemisphereLight(0xd9eaff, 0x907360, 1.6);
  const key = new THREE.DirectionalLight(0xffdab5, 2.25);
  const rim = new THREE.DirectionalLight(0xb0d0ff, 0.85);
  key.position.set(-13, 20, 9);
  rim.position.set(12, 10, -11);
  scene.add(hemisphere, key);
  if (!lowPower) scene.add(rim);

  const dayFog = new THREE.Color(0xc4dae6);
  const nightFog = new THREE.Color(0x536a87);
  const daySky = new THREE.Color(0xe5f3ff);
  const nightSky = new THREE.Color(0xa9c8ff);
  const dayGround = new THREE.Color(0xaf8f7f);
  const nightGround = new THREE.Color(0x9d7988);
  const dayKey = new THREE.Color(0xffe5c3);
  const nightKey = new THREE.Color(0xc1d3ff);
  const dayRim = new THREE.Color(0xffeed5);
  const nightRim = new THREE.Color(0x809aff);
  function lightScene(night) {
    scene.fog.color.copy(dayFog).lerp(nightFog, night);
    hemisphere.color.copy(daySky).lerp(nightSky, night);
    hemisphere.groundColor.copy(dayGround).lerp(nightGround, night);
    hemisphere.intensity = THREE.MathUtils.lerp(2, lowPower ? 1.5 : 1.22, night);
    key.color.copy(dayKey).lerp(nightKey, night);
    key.intensity = THREE.MathUtils.lerp(2.35, 1.18, night);
    rim.color.copy(dayRim).lerp(nightRim, night);
    rim.intensity = THREE.MathUtils.lerp(0.65, 1.1, night);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(1.0, 1.02, night);
  }

  const environment = createEnvironment({ scene, lowPower });
  const { houses, update: updateHouses } = createHouses({ scene, lowPower });
  const train = createTrain({ scene, lowPower });
  const characters = createCharacters({ scene, houses, lowPower });
  const roots = houses.map(({ group }) => group);
  const houseByRoot = new Map();
  const ray = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const hits = [];
  const controls = document.createDocumentFragment();

  for (const house of houses) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    button.innerHTML = houseIcon;
    const label = document.createElement("span");
    label.textContent = house.name;
    button.append(label);
    const item = { house, button, lit: false };
    houseByRoot.set(house.group, item);
    button.addEventListener("click", () => greet(item));
    controls.append(button);
  }
  houseControls.replaceChildren(controls);

  let azimuth = home.azimuth;
  let elevation = home.elevation;
  let azimuthGoal = azimuth;
  let elevationGoal = elevation;
  let distance = 42;
  let night = 1;
  let nightGoal = 1;
  let sceneTime = 0;
  let frame = 0;
  let lastFrame = 0;
  let stopped = false;
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let maxRatio = 1;
  let quality = 1;
  let windowStart = 0;
  let windowFrames = 0;
  let goodWindows = 0;
  let drag = null;
  const debug = new URLSearchParams(location.search).has("metrics");
  const frameTimes = debug ? new Float64Array(360) : null;
  let frameSamples = 0;

  function placeCamera() {
    const horizontal = Math.cos(elevation) * distance;
    camera.position.set(
      aim.x + Math.sin(azimuth) * horizontal,
      aim.y + Math.sin(elevation) * distance,
      aim.z + Math.cos(azimuth) * horizontal,
    );
    camera.lookAt(aim);
    camera.updateMatrixWorld();
  }

  function applyRenderSize() {
    pixelRatio = Math.max(0.55, maxRatio * quality);
    renderer.setDrawingBufferSize(width, height, pixelRatio);
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const narrow = width <= 600;
    const aspect = width / height;
    const fov = narrow ? 49 : 42;
    const halfHorizontal = Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect);
    distance = Math.max(43, (narrow ? 22.6 : 23) / Math.tan(halfHorizontal));
    scene.fog.near = distance - 6;
    scene.fog.far = distance + 65;
    camera.fov = fov;
    camera.far = distance + 100;
    camera.setViewOffset(width, height, narrow ? 0 : -Math.round(width * 0.085), Math.round(height * (narrow ? -0.12 : 0.028)), width, height);
    const pixelBudget = software ? 380_000 : lowPower ? 520_000 : 1_250_000;
    maxRatio = Math.min(devicePixelRatio || 1, lowPower ? 1.35 : 1.5, Math.sqrt(pixelBudget / (width * height)));
    applyRenderSize();
    placeCamera();
    schedule();
  }

  function adapt(now, elapsed) {
    if (!windowStart) windowStart = now;
    if (elapsed > 0) {
      windowFrames++;
      if (frameTimes) frameTimes[frameSamples++ % frameTimes.length] = elapsed;
    }
    const duration = now - windowStart;
    if (duration < 1_250) return;
    const average = duration / windowFrames;
    if (average > 20 && maxRatio * quality > 0.56) {
      quality = Math.max(0.55 / maxRatio, quality * 0.82);
      goodWindows = 0;
      applyRenderSize();
    } else if (average < 17.8 && quality < 1) {
      if (++goodWindows === 5) {
        quality = Math.min(1, quality * 1.12);
        goodWindows = 0;
        applyRenderSize();
      }
    } else {
      goodWindows = 0;
    }
    windowStart = now;
    windowFrames = 0;
  }

  function render(now) {
    frame = 0;
    if (stopped || document.hidden) return;
    const elapsed = lastFrame ? now - lastFrame : 0;
    const paused = motion.matches;
    lastFrame = paused ? 0 : now;
    const dt = Math.min(elapsed / 1000, 0.25);
    if (!paused) {
      sceneTime += dt;
      adapt(now, elapsed);
    }
    const blend = paused ? 1 : 1 - Math.exp(-elapsed * 0.017);
    azimuth = THREE.MathUtils.lerp(azimuth, azimuthGoal, blend);
    elevation = THREE.MathUtils.lerp(elevation, elevationGoal, blend);
    placeCamera();
    const nightStep = paused ? nightGoal : THREE.MathUtils.lerp(night, nightGoal, 1 - Math.exp(-elapsed * 0.0045));
    if (nightStep !== night) {
      night = Math.abs(nightStep - nightGoal) < 0.002 ? nightGoal : nightStep;
      lightScene(night);
    }
    environment.update(dt, sceneTime, night, camera);
    updateHouses(paused ? 1 : dt, sceneTime, night);
    train.update(dt, sceneTime, night);
    characters.update(dt, sceneTime, night);
    renderer.render(scene, camera);
    if (!paused) schedule();
  }

  function schedule() {
    if (!frame && !stopped && !document.hidden) frame = requestAnimationFrame(render);
  }

  function greet(item) {
    item.lit = !item.lit;
    item.house.setLit(item.lit);
    item.button.setAttribute("aria-pressed", String(item.lit));
    if (!motion.matches) characters.wave(item.house.id);
    houseStatus.textContent = `${item.house.name} windows ${item.lit ? "lit" : "dimmed"}.`;
    schedule();
  }

  function resetView() {
    // Lift the reset angle to the nearest full turn, so it never spins back around.
    azimuthGoal = home.azimuth + fullTurn * Math.round((azimuth - home.azimuth) / fullTurn);
    elevationGoal = home.elevation;
    schedule();
  }

  function setTime(next) {
    nightGoal = next === "night" ? 1 : 0;
    stage.dataset.time = next;
    dayButton.setAttribute("aria-pressed", String(!nightGoal));
    nightButton.setAttribute("aria-pressed", String(Boolean(nightGoal)));
    timeLabel.textContent = nightGoal ? "Snowfall after dark" : "Snowfall by daylight";
    schedule();
  }

  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return;
    pointerNdc.set(2 * (clientX - rect.left) / rect.width - 1, 1 - 2 * (clientY - rect.top) / rect.height);
    ray.setFromCamera(pointerNdc, camera);
    hits.length = 0;
    ray.intersectObjects(roots, true, hits);
    for (const hit of hits) {
      for (let node = hit.object; node; node = node.parent) {
        const item = houseByRoot.get(node);
        if (item) {
          greet(item);
          return;
        }
      }
    }
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      azimuth: azimuthGoal, elevation: elevationGoal,
      threshold: event.pointerType === "touch" ? 9 : 5, moved: false,
    };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < drag.threshold) return;
    drag.moved = true;
    canvas.dataset.dragging = "";
    azimuthGoal = drag.azimuth - dx * 0.009;
    elevationGoal = THREE.MathUtils.clamp(drag.elevation + dy * 0.007, 0.29, 1.30);
    schedule();
  });
  function endDrag(event, mayPick = false) {
    if (drag?.id !== event.pointerId) return;
    const tap = mayPick && !drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < drag.threshold;
    drag = null;
    delete canvas.dataset.dragging;
    if (tap) pick(event.clientX, event.clientY);
  }
  canvas.addEventListener("pointerup", (event) => endDrag(event, true));
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("lostpointercapture", endDrag);
  canvas.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowLeft") azimuthGoal += 0.14;
    else if (event.key === "ArrowRight") azimuthGoal -= 0.14;
    else if (event.key === "ArrowUp") elevationGoal = Math.min(1.30, elevationGoal + 0.12);
    else if (event.key === "ArrowDown") elevationGoal = Math.max(0.29, elevationGoal - 0.12);
    else if (event.key === "Home") resetView();
    else return;
    event.preventDefault();
    schedule();
  });

  reset.addEventListener("click", resetView);
  dayButton.addEventListener("click", () => setTime("day"));
  nightButton.addEventListener("click", () => setTime("night"));

  function resetTiming() {
    lastFrame = windowStart = windowFrames = goodWindows = 0;
    schedule();
  }
  document.addEventListener("visibilitychange", resetTiming);
  motion.addEventListener("change", resetTiming);
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  canvas.addEventListener("webglcontextlost", () => {
    stopped = true;
    cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    showFallback();
  });

  if (debug) {
    window.villageMetrics = () => ({
      frameTimes: Array.from(frameTimes.slice(0, Math.min(frameSamples, frameTimes.length))),
      night, sceneTime, azimuth, elevation, lowPower, pixelRatio,
      width: canvas.width, height: canvas.height,
      calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
      hardware: rendererName,
    });
  }

  resize();
  lightScene(night);
  environment.update(0, sceneTime, night, camera);
  updateHouses(0, sceneTime, night);
  train.update(0, sceneTime, night);
  characters.update(0, sceneTime, night);
  renderer.render(scene, camera);
  stage.dataset.state = "ready";
  document.querySelector("#stage-message").hidden = true;
  canvas.tabIndex = 0;
  timeControl.disabled = reset.disabled = false;
}
