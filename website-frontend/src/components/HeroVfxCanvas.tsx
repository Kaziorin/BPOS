"use client";

import React, { useEffect, useRef } from "react";
import { useWebsite, websiteAssetUrl, type HeroBgStyle } from "@/context/WebsiteContext";
import { resolveIndustryHeroTheme } from "@/lib/hero-themes";

interface HeroVfxCanvasProps {
  variant?: HeroBgStyle;
  industryKey?: string;
  accent?: string;
}

export default function HeroVfxCanvas({
  variant = "auto",
  industryKey,
}: HeroVfxCanvasProps) {
  const { site } = useWebsite();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const theme = resolveIndustryHeroTheme(variant, industryKey || site.key);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let time = 0;

    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const w0 = Math.max(canvas.width, 800);
    const h0 = Math.max(canvas.height, 400);

    // Subtle industry-specific particle/light pools
    const particles = Array.from({ length: 28 }, () => ({
      x: Math.random() * w0,
      y: Math.random() * h0,
      r: Math.random() * 2.4 + 0.9,
      vx: (Math.random() - 0.5) * 0.32,
      vy: -(Math.random() * 0.42 + 0.14),
      alpha: Math.random() * 0.45 + 0.15,
      phase: Math.random() * Math.PI * 2,
    }));

    const bokehOrbs = Array.from({ length: 12 }, () => ({
      x: Math.random() * w0,
      y: Math.random() * h0,
      r: Math.random() * 38 + 18,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -(Math.random() * 0.18 + 0.06),
      alpha: Math.random() * 0.14 + 0.05,
    }));

    const pulses = Array.from({ length: 4 }, (_, idx) => ({
      x: w0 * (0.58 + idx * 0.1),
      y: h0 * (0.28 + (idx % 2) * 0.36),
      phase: idx * 0.25,
    }));

    const tick = () => {
      time += 0.012;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const mode = theme.motion;

      if (mode === "embers" || mode === "flour") {
        // Warm rising restaurant candlelight embers / golden bakery oven dust
        for (const p of particles) {
          p.x += p.vx + Math.sin(time + p.phase) * 0.22;
          p.y += p.vy;
          if (p.y < -12) {
            p.y = h + 12;
            p.x = Math.random() * w;
          }
          if (p.x < -12) p.x = w + 12;
          if (p.x > w + 12) p.x = -12;

          const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.4);
          glow.addColorStop(
            0,
            mode === "embers"
              ? `rgba(255,210,140,${p.alpha})`
              : `rgba(255,235,195,${p.alpha * 0.9})`
          );
          glow.addColorStop(1, "rgba(255,190,100,0)");
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 3.4, 0, Math.PI * 2);
          ctx.fillStyle = glow;
          ctx.fill();
        }
      } else if (mode === "bokeh" || mode === "dew") {
        // Soft luxury salon rose-gold bokeh / fresh grocery morning dew orbs
        for (const o of bokehOrbs) {
          o.x += o.vx;
          o.y += o.vy;
          if (o.y < -o.r * 2) {
            o.y = h + o.r * 2;
            o.x = Math.random() * w;
          }
          if (o.x < -o.r * 2 || o.x > w + o.r * 2) o.vx *= -1;
          const grad = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
          grad.addColorStop(
            0,
            mode === "bokeh"
              ? `rgba(253,210,232,${o.alpha})`
              : `rgba(209,250,229,${o.alpha})`
          );
          grad.addColorStop(1, "rgba(255,255,255,0)");
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
        }
      } else if (mode === "pulse") {
        // Pharmacy & Healthcare: calm expanding sterile clinical pulse rings
        for (const ring of pulses) {
          const progress = (time * 0.22 + ring.phase) % 1;
          const radius = 14 + progress * 110;
          const alpha = (1 - progress) * 0.22;
          ctx.beginPath();
          ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(94,234,212,${alpha})`;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
      } else if (mode === "circuit") {
        // Tech Repair: subtle precision horizontal/vertical micro-circuit traces on right side
        ctx.lineWidth = 1;
        for (let i = 0; i < 6; i++) {
          const y = h * (0.18 + i * 0.13);
          const sweep = ((time * 95 + i * 160) % (w * 0.65)) + w * 0.35;
          const grad = ctx.createLinearGradient(sweep - 110, y, sweep, y);
          grad.addColorStop(0, "rgba(251,191,36,0)");
          grad.addColorStop(0.85, "rgba(251,191,36,0.28)");
          grad.addColorStop(1, "rgba(255,255,255,0.55)");
          ctx.strokeStyle = grad;
          ctx.beginPath();
          ctx.moveTo(sweep - 110, y);
          ctx.lineTo(sweep, y);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(sweep, y, 2, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(254,243,199,0.65)";
          ctx.fill();
        }
      } else if (mode === "routes") {
        // Wholesale B2B: flowing supply-chain lane lines
        ctx.lineWidth = 1;
        for (let i = 0; i < 5; i++) {
          const y = h * (0.2 + i * 0.16);
          const xStart = ((time * 70 + i * 210) % (w + 260)) - 260;
          const grad = ctx.createLinearGradient(xStart, y, xStart + 200, y);
          grad.addColorStop(0, "rgba(96,165,250,0)");
          grad.addColorStop(0.5, "rgba(147,197,253,0.22)");
          grad.addColorStop(1, "rgba(96,165,250,0)");
          ctx.strokeStyle = grad;
          ctx.beginPath();
          ctx.moveTo(xStart, y);
          ctx.lineTo(xStart + 200, y);
          ctx.stroke();
        }
      } else {
        // Retail flagship spotlight shimmer / Enterprise Franchise architectural skyline beams
        const beamCount = 3;
        for (let i = 0; i < beamCount; i++) {
          const cx = w * (0.52 + i * 0.18) + Math.sin(time * 0.55 + i * 1.9) * 55;
          const grad = ctx.createLinearGradient(cx - 80, 0, cx + 110, h);
          grad.addColorStop(0, "rgba(255,255,255,0.09)");
          grad.addColorStop(0.5, "rgba(255,255,255,0.03)");
          grad.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(cx - 35, 0);
          ctx.lineTo(cx + 45, 0);
          ctx.lineTo(cx + 150, h);
          ctx.lineTo(cx + 30, h);
          ctx.closePath();
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    tick();
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [theme.motion]);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
      {/* Layer 1: High-Res Industry Editorial Photography with Subtle Ken Burns Motion */}
      <img
        key={theme.image}
        src={websiteAssetUrl(theme.image)}
        alt={theme.label}
        className="absolute inset-0 w-full h-full object-cover transition-opacity duration-700"
        style={{
          objectPosition: theme.objectPosition,
          animation: "salepayHeroSlowPan 24s ease-in-out infinite alternate",
        }}
      />

      {/* Layer 2: Industry-Matched Directional Editorial Contrast Scrim */}
      <div
        className="absolute inset-0"
        style={{ background: theme.scrim }}
      />

      {/* Layer 3: Subtle Bottom Grounding Scrim for Floating Highlight Cards */}
      <div
        className="absolute inset-x-0 bottom-0 h-28"
        style={{
          background:
            "linear-gradient(to top, rgba(6,9,19,0.52) 0%, rgba(6,9,19,0) 100%)",
        }}
      />

      {/* Layer 4: Whisper-Subtle Industry-Tuned Ambient Canvas Motion */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full opacity-85"
      />

      <style jsx>{`
        @keyframes salepayHeroSlowPan {
          0% {
            transform: scale(1) translate3d(0, 0, 0);
          }
          100% {
            transform: scale(1.06) translate3d(-1.2%, -0.6%, 0);
          }
        }
      `}</style>
    </div>
  );
}
