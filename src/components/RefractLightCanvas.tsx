"use client";

import { useEffect, useRef } from "react";

export function RefractLightCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let rafId = 0;
    let visible = true;
    const startTime = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const drawFrame = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const t = (now - startTime) * 0.00045;

      const styles = getComputedStyle(document.documentElement);
      const shade = styles.getPropertyValue("--color-shade").trim();
      const light = styles.getPropertyValue("--color-light").trim();
      const soft = styles.getPropertyValue("--color-accent-soft").trim();

      ctx.clearRect(0, 0, w, h);

      const baseGrad = ctx.createLinearGradient(0, 0, w, h);
      baseGrad.addColorStop(0, soft || light);
      baseGrad.addColorStop(1, shade || soft);
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, w, h);

      // Sunlit refraction bands drifting across plaster
      ctx.save();
      ctx.globalAlpha = 0.55;
      for (let i = 0; i < 6; i++) {
        const phase = t + i * 1.05;
        const cx = w * (0.2 + 0.65 * (0.5 + 0.5 * Math.sin(phase * 0.7)));
        const cy = h * (0.15 + 0.7 * (0.5 + 0.5 * Math.cos(phase * 0.55)));
        const r = Math.max(w, h) * (0.34 + 0.08 * Math.sin(phase));

        const g = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r);
        g.addColorStop(0, light);
        g.addColorStop(0.55, shade);
        g.addColorStop(1, "transparent");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Fine architectural grid lines under the light
      ctx.save();
      ctx.strokeStyle = light;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1;
      const step = 44;
      for (let x = step; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = step; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.restore();
    };

    drawFrame(performance.now());

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
      },
      { threshold: 0.05 }
    );
    io.observe(canvas);

    const tick = (now: number) => {
      if (visible && !reduced) {
        drawFrame(now);
      }
      if (!reduced) {
        rafId = requestAnimationFrame(tick);
      }
    };

    if (!reduced) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      window.removeEventListener("resize", resize);
      io.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="refract-canvas"
      aria-hidden="true"
    />
  );
}
