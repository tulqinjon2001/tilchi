"use client";
import { useEffect, useRef } from "react";
import { isCalm } from "@/lib/motion";

/** The logo's bars as a quiet moving field that rises, amber, under the pointer. Fills its positioned parent. */
export function BarField() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!, host = canvas.parentElement!, ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = isCalm();
    let w = 0, h = 0, frame = 0, x = 0, targetX = 0, lift = 0, targetLift = 0, visible = true;

    const draw = (time: number) => {
      ctx.clearRect(0, 0, w, h);
      x += (targetX - x) * 0.12;
      lift += (targetLift - lift) * 0.08;
      const gap = w > 700 ? 26 : 20, bar = gap * 0.46;
      for (let i = 0, cx = gap / 2; cx < w; i++, cx += gap) {
        const wave = Math.sin(i * 0.42 + time * 0.0011) * 0.5 + Math.sin(i * 0.17 - time * 0.0007) * 0.5;
        const near = Math.exp(-(((cx - x) / 90) ** 2)) * lift;
        const height = h * (0.2 + 0.12 * wave) + near * h * 0.24;
        ctx.fillStyle = near > 0.45 ? `rgba(242,169,59,${0.1 + near * 0.22})` : "rgba(255,255,255,0.075)";
        ctx.beginPath();
        ctx.roundRect(cx - bar / 2, h - height, bar, height + bar, bar / 2);
        ctx.fill();
      }
    };
    const loop = (time: number) => { draw(time); frame = requestAnimationFrame(loop); };
    const play = () => { cancelAnimationFrame(frame); if (!still && visible) frame = requestAnimationFrame(loop); };

    const resize = new ResizeObserver(() => {
      const scale = Math.min(2, devicePixelRatio || 1);
      w = host.clientWidth; h = host.clientHeight;
      canvas.width = w * scale; canvas.height = h * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      draw(0);
    });
    const seen = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; play(); });
    const move = (e: PointerEvent) => { targetX = e.clientX - host.getBoundingClientRect().left; if (!targetLift) x = targetX; targetLift = 1; };
    const leave = () => { targetLift = 0; };
    resize.observe(host);
    seen.observe(host);
    if (!still) { host.addEventListener("pointermove", move); host.addEventListener("pointerleave", leave); }
    return () => {
      cancelAnimationFrame(frame); resize.disconnect(); seen.disconnect();
      host.removeEventListener("pointermove", move); host.removeEventListener("pointerleave", leave);
    };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />;
}
