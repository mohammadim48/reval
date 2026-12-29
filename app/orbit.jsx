import { useEffect, useRef } from "react";

// Closed light filaments drift at different frequencies around the dial.
export default function Orbit({ frozen, progress }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current,
      g = canvas.getContext("2d");
    if (!g) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let frame,
      last = -100,
      phase = 0;
    function draw(time) {
      if (time - last < 33) {
        frame = requestAnimationFrame(draw);
        return;
      }
      phase += Math.min(50, time - last) * 0.00048;
      last = time;
      const size = Math.min(
        1450,
        Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)),
      );
      if (size && canvas.width !== size) canvas.width = canvas.height = size;
      const s = canvas.width / 500;
      g.setTransform(s, 0, 0, s, 250 * s, 250 * s);
      g.clearRect(-250, -250, 500, 500);
      const gradient = g.createLinearGradient(-155, -120, 155, 130);
      gradient.addColorStop(0, "#83ecff");
      gradient.addColorStop(0.34, "#588cff");
      gradient.addColorStop(0.64, "#ac89ff");
      gradient.addColorStop(1, "#ff836f");
      g.globalCompositeOperation = "lighter";
      g.strokeStyle = gradient;
      for (let j = 0; j < 52; j++) {
        const u = j / 51;
        g.beginPath();
        for (let i = 0; i <= 240; i++) {
          const a = (i * Math.PI) / 120;
          const r =
            164 +
            28 * u +
            13 * Math.sin(3 * a + phase + u * 3) +
            8 * Math.sin(5 * a - phase * 1.6 - u * 3) +
            5 * Math.cos(a * 2 + phase * 2 + u * 5);
          const x = r * Math.cos(a),
            y = r * Math.sin(a);
          if (!i) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.closePath();
        g.globalAlpha = 0.12 + 0.21 * Math.sin(Math.PI * u);
        g.lineWidth = 0.85;
        g.stroke();
      }
      for (let i = 0; i < 88; i++) {
        const a = i * 2.39996 + phase * (0.08 + (i % 4) * 0.018),
          r = 185 + 48 * Math.sin(i * 53 + phase * 0.6);
        g.fillStyle = i % 3 ? "#a4d4ff" : "#ffb4a1";
        g.globalAlpha = 0.45 + 0.4 * Math.sin(i + phase * 2);
        g.beginPath();
        g.arc(
          r * Math.cos(a),
          r * Math.sin(a),
          i % 5 === 0 ? 1.35 : 0.65,
          0,
          Math.PI * 2,
        );
        g.fill();
      }
      if (!reduce.matches && !frozen) frame = requestAnimationFrame(draw);
    }
    draw(0);
    return () => cancelAnimationFrame(frame);
  }, [frozen]);
  return (
    <>
      <canvas aria-hidden ref={ref} width="900" height="900" />
      <svg
        aria-hidden
        className="orbit-track"
        viewBox="0 0 500 500"
        fill="none"
      >
        <circle
          cx="250"
          cy="250"
          r="141"
          stroke="#ffffff30"
          pathLength="120"
          strokeDasharray=".17 .83"
          strokeWidth="5"
        />
        <circle cx="250" cy="250" r="133" stroke="#ffffff21" strokeWidth="2" />
        <circle
          cx="250"
          cy="250"
          r="133"
          stroke="#ff917f"
          strokeWidth="3"
          strokeLinecap="round"
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset={1 - progress}
          transform="rotate(-90 250 250)"
        />
        <g transform={"rotate(" + progress * 360 + " 250 250)"}>
          <circle cx="250" cy="117" r="10" fill="#ff927c44" />
          <circle cx="250" cy="117" r="5" fill="#fff1d9" />
        </g>
      </svg>
    </>
  );
}
