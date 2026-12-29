import { useEffect, useRef } from "react";

const pad = 26;
const radius = 110;

// Normal CDF, sampled once rather than evaluating an exponential per channel.
const coverage = new Uint8ClampedArray(1025);
let total = 0;
for (let i = 0; i < coverage.length; i++) {
  const z = (i - 512) / 128;
  total += Math.exp((-z * z) / 2) / 128;
  coverage[i] = (total * 255) / Math.sqrt(2 * Math.PI);
}
function opacity(z) {
  return coverage[Math.max(0, Math.min(1024, Math.round(512 + z * 128)))];
}

function prepare(canvas, paper) {
  const button = canvas.parentElement;
  const rect = button.getBoundingClientRect();
  const style = getComputedStyle(button);
  const color = style.backgroundColor.match(/\d+/g)?.map(Number);
  const ctx = canvas.getContext("2d");
  if (!ctx || !color || !rect.width) return null;
  const w = rect.width + 2 * pad,
    h = rect.height + 2 * pad;
  const scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  const image = ctx.createImageData(canvas.width, canvas.height);
  const pixels = image.data;
  const r = Math.min(
    parseFloat(style.borderRadius) || 0,
    rect.height / 2,
    rect.width / 2,
  );
  const distances = new Float32Array(canvas.width * canvas.height);
  // Signed distance to the rounded chip. Only the background is rasterized.
  for (let y = 0; y < canvas.height; y++) {
    const dy = Math.abs((y + 0.5) / scale - h / 2) - rect.height / 2 + r;
    for (let x = 0; x < canvas.width; x++) {
      const dx = Math.abs((x + 0.5) / scale - w / 2) - rect.width / 2 + r;
      distances[y * canvas.width + x] =
        r -
        Math.min(0, Math.max(dx, dy)) -
        Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
    }
  }
  function draw(mx, my, strength) {
    const cx = mx - rect.left + pad,
      cy = my - rect.top + pad;
    if (cx < -radius || cx > w + radius || cy < -radius || cy > h + radius) {
      delete button.dataset.soft;
      return;
    }
    for (let y = 0; y < canvas.height; y++) {
      const dy = (y + 0.5) / scale - cy;
      for (let x = 0; x < canvas.width; x++) {
        const index = y * canvas.width + x,
          offset = index * 4;
        const dx = (x + 0.5) / scale - cx;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const t = Math.max(0, Math.min(1, (radius - distance) / 77));
        const blur = 8 * strength * t * t * (3 - 2 * t);
        const edge = distances[index];
        const sigma = Math.max(0.4 / scale, blur);
        const green = opacity(edge / sigma);
        const shift =
          0.09 * blur * edgeDirection(x, y, index, dx, dy, distance);
        const red = opacity(
          (edge + shift) / Math.max(0.4 / scale, blur * 1.075),
        );
        const blue = opacity(
          (edge - shift) / Math.max(0.4 / scale, blur * 0.94),
        );
        const alpha = Math.max(red, green, blue);
        pixels[offset + 3] = alpha;
        if (!alpha) continue;
        pixels[offset] = paper[0] + ((color[0] - paper[0]) * red) / alpha;
        pixels[offset + 1] = paper[1] + ((color[1] - paper[1]) * green) / alpha;
        pixels[offset + 2] = paper[2] + ((color[2] - paper[2]) * blue) / alpha;
      }
    }
    ctx.putImageData(image, 0, 0);
    button.dataset.soft = "";
  }
  function edgeDirection(x, y, i, dx, dy, length) {
    if (
      !x ||
      !y ||
      !length ||
      x === canvas.width - 1 ||
      y === canvas.height - 1
    )
      return 0;
    return (
      (scale *
        ((distances[i - 1] - distances[i + 1]) * dx +
          (distances[i - canvas.width] - distances[i + canvas.width]) * dy)) /
      (2 * length)
    );
  }
  return { button, draw };
}

export function useHeaderLens() {
  const ref = useRef(null);
  useEffect(() => {
    const header = ref.current;
    const media = matchMedia(
      "(min-width:741px) and (prefers-reduced-motion:no-preference)",
    );
    let tiles = [],
      target = null,
      x = 0,
      y = 0,
      power = 0,
      frame = 0,
      last = 0;
    function reset() {
      cancelAnimationFrame(frame);
      for (const tile of tiles) delete tile.button.dataset.soft;
      tiles = [];
      target = null;
      frame = last = power = 0;
    }
    function tick(now) {
      frame = 0;
      const dt = last ? Math.min(50, now - last) : 16;
      last = now;
      const follow = 1 - Math.exp(-dt / 100);
      if (target) {
        x += (target.x - x) * follow;
        y += (target.y - y) * follow;
      }
      power += ((target ? 1 : 0) - power) * (1 - Math.exp(-dt / 200));
      if (!target && power < 0.01) return reset();
      for (const tile of tiles) tile.draw(x, y, power);
      if (
        !target ||
        power < 0.999 ||
        Math.hypot(target.x - x, target.y - y) > 0.1
      )
        frame = requestAnimationFrame(tick);
      else last = 0;
    }
    function leave() {
      target = null;
      if (!frame && power) frame = requestAnimationFrame(tick);
    }
    function move(event) {
      if (!media.matches || event.pointerType !== "mouse") return;
      const { clientX: mx, clientY: my } = event;
      const box = header.getBoundingClientRect();
      if (
        my > box.bottom ||
        my < box.top ||
        mx < box.left - pad ||
        mx > box.right + pad ||
        !header.contains(event.target)
      )
        return leave();
      if (!tiles.length) {
        const paper = getComputedStyle(header.parentElement)
          .backgroundColor.match(/\d+/g)
          .map(Number);
        tiles = Array.from(header.querySelectorAll(".edge-lens"), (c) =>
          prepare(c, paper),
        ).filter(Boolean);
      }
      if (!target && power < 0.05) {
        x = mx;
        y = my;
      }
      target = { x: mx, y: my };
      if (!frame) frame = requestAnimationFrame(tick);
    }
    const observer = new ResizeObserver(reset);
    observer.observe(header);
    const changes = new MutationObserver(reset);
    changes.observe(header, {
      childList: true,
      subtree: true,
      attributeFilter: ["class"],
    });
    changes.observe(header.closest(".shell"), {
      attributeFilter: ["data-theme"],
    });
    media.addEventListener("change", reset);
    window.addEventListener("pointermove", move);
    window.addEventListener("blur", leave);
    window.addEventListener("scroll", reset);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      reset();
      observer.disconnect();
      changes.disconnect();
      media.removeEventListener("change", reset);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("blur", leave);
      window.removeEventListener("scroll", reset);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);
  return ref;
}
