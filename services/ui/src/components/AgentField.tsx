import { useEffect, useRef } from "react";

/**
 * Full-screen canvas behind the app: the agents of the system as a glowing network.
 * Nodes drift, signals travel along the links, and the node of an agent flares when the live run reports
 * activity for it (RunView dispatches an "agent-activity" event with the agent name from the trace).
 */

interface Node { name: string; label: string; x: number; y: number; ph: number; glow: number; r: number }
interface Pulse { a: number; b: number; t: number; speed: number; hot: boolean }

// positions are fractions of the viewport; the orchestrator (0) sits in the middle and links to every agent
const NODES: Omit<Node, "ph" | "glow" | "r">[] = [
  { name: "orchestrator", label: "ORCHESTRATOR", x: 0.5, y: 0.5 },
  { name: "scouts", label: "SCOUTS", x: 0.14, y: 0.22 },
  { name: "kb", label: "KNOWLEDGE BASE", x: 0.3, y: 0.78 },
  { name: "analyst", label: "ANALYST", x: 0.2, y: 0.5 },
  { name: "ideation", label: "IDEATOR", x: 0.72, y: 0.16 },
  { name: "scorer", label: "SCORERS", x: 0.86, y: 0.44 },
  { name: "critic", label: "CRITIC", x: 0.78, y: 0.82 },
  { name: "verdict", label: "VERDICT ENGINE", x: 0.52, y: 0.14 },
];
const EDGES: [number, number][] = [
  [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [1, 3], [3, 2], [4, 7], [7, 5], [5, 6], [2, 6], [1, 7],
];

/** Map a trace agent name (e.g. "risk_scorer", "search_kb") to a node. */
export function nodeFor(agent: string): string {
  const a = agent.toLowerCase();
  if (a.includes("scout") || a.includes("ingest")) return "scouts";
  if (a.includes("kb") || a.includes("search")) return "kb";
  if (a.includes("analyst") || a.includes("gap")) return "analyst";
  if (a.includes("ideat") || a.includes("ideator") || a.includes("skeptic")) return "ideation";
  if (a.includes("critic") || a.includes("rail")) return "critic";
  if (a.includes("verdict")) return "verdict";
  if (a.includes("scorer") || a.includes("validator") || a.includes("facts")) return "scorer";
  return "orchestrator";
}

export function emitAgentActivity(agent: string) {
  window.dispatchEvent(new CustomEvent("agent-activity", { detail: nodeFor(agent) }));
}

export function AgentField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let w = 0, h = 0, raf = 0, mx = 0, my = 0, sx = 0, sy = 0;
    const nodes: Node[] = NODES.map((n, i) => ({ ...n, ph: i * 1.7, glow: 0, r: i === 0 ? 7 : 4.5 }));
    const dust = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7, s: Math.random() * 6.28 }));
    const pulses: Pulse[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const onMove = (e: PointerEvent) => { mx = e.clientX / w - 0.5; my = e.clientY / h - 0.5; };
    const onActivity = (e: Event) => {
      const name = (e as CustomEvent<string>).detail;
      const i = nodes.findIndex((n) => n.name === name);
      if (i < 0) return;
      nodes[i].glow = 1;
      const edge = EDGES.findIndex(([a, b]) => (a === 0 && b === i) || (b === 0 && a === i));
      if (edge >= 0) pulses.push({ a: 0, b: i, t: 0, speed: 0.012 + Math.random() * 0.006, hot: true });
    };
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("agent-activity", onActivity);

    const pos = (n: Node, time: number) => {
      const drift = reduce ? 0 : 1;
      return {
        x: n.x * w + Math.sin(time * 0.0004 + n.ph) * 22 * drift - sx * 40 * (n.r / 5),
        y: n.y * h + Math.cos(time * 0.00035 + n.ph * 1.3) * 18 * drift - sy * 28 * (n.r / 5),
      };
    };

    const frame = (time: number) => {
      sx += (mx - sx) * 0.04; sy += (my - sy) * 0.04;
      ctx.clearRect(0, 0, w, h);

      // dust
      for (const d of dust) {
        const x = ((d.x * w + time * 0.004 * d.z) % w + w) % w - sx * 20 * d.z;
        const y = d.y * h + Math.sin(time * 0.0006 + d.s) * 6 - sy * 14 * d.z;
        ctx.fillStyle = `rgba(160,170,255,${0.08 + 0.22 * d.z * (0.6 + 0.4 * Math.sin(time * 0.001 + d.s))})`;
        ctx.fillRect(x, y, 1.4 * d.z, 1.4 * d.z);
      }

      const p = nodes.map((n) => pos(n, time));

      // links
      for (const [a, b] of EDGES) {
        const g = ctx.createLinearGradient(p[a].x, p[a].y, p[b].x, p[b].y);
        const hot = Math.max(nodes[a].glow, nodes[b].glow);
        g.addColorStop(0, `rgba(120,140,255,${0.26 + hot * 0.45})`);
        g.addColorStop(1, `rgba(190,120,255,${0.26 + hot * 0.45})`);
        ctx.strokeStyle = g; ctx.lineWidth = 1 + hot;
        ctx.beginPath(); ctx.moveTo(p[a].x, p[a].y); ctx.lineTo(p[b].x, p[b].y); ctx.stroke();
      }

      // ambient signals
      if (!reduce && Math.random() < 0.035) {
        const [a, b] = EDGES[Math.floor(Math.random() * EDGES.length)];
        pulses.push({ a, b, t: 0, speed: 0.004 + Math.random() * 0.006, hot: false });
      }
      for (let i = pulses.length - 1; i >= 0; i--) {
        const q = pulses[i]; q.t += q.speed;
        if (q.t >= 1) { if (q.hot) nodes[q.b].glow = 1; pulses.splice(i, 1); continue; }
        const x = p[q.a].x + (p[q.b].x - p[q.a].x) * q.t, y = p[q.a].y + (p[q.b].y - p[q.a].y) * q.t;
        const r = q.hot ? 5 : 3;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
        g.addColorStop(0, q.hot ? "rgba(120,255,220,0.9)" : "rgba(170,160,255,0.7)");
        g.addColorStop(1, "rgba(120,140,255,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 6.283); ctx.fill();
      }

      // nodes
      ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      nodes.forEach((n, i) => {
        n.glow *= 0.965;
        const pulse = 0.5 + 0.5 * Math.sin(time * 0.002 + n.ph);
        const halo = n.r * (4 + n.glow * 6 + pulse * 1.5);
        const g = ctx.createRadialGradient(p[i].x, p[i].y, 0, p[i].x, p[i].y, halo);
        g.addColorStop(0, `rgba(140,150,255,${0.5 + n.glow * 0.5})`);
        g.addColorStop(1, "rgba(120,100,255,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[i].x, p[i].y, halo, 0, 6.283); ctx.fill();
        ctx.fillStyle = n.glow > 0.15 ? "#7dffe0" : "#b9c2ff";
        ctx.beginPath(); ctx.arc(p[i].x, p[i].y, n.r, 0, 6.283); ctx.fill();
        if (n.glow > 0.05) {
          ctx.strokeStyle = `rgba(125,255,224,${n.glow})`; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(p[i].x, p[i].y, n.r + 6 + (1 - n.glow) * 26, 0, 6.283); ctx.stroke();
        }
        ctx.fillStyle = `rgba(190,200,255,${0.38 + n.glow * 0.6})`;
        ctx.fillText(n.label, p[i].x, p[i].y + n.r + 16);
      });

      if (!reduce && !document.hidden) raf = requestAnimationFrame(frame);
      else if (!reduce) raf = window.setTimeout(() => { raf = requestAnimationFrame(frame); }, 500);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf); clearTimeout(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("agent-activity", onActivity);
    };
  }, []);

  return <canvas ref={ref} className="agent-field" aria-hidden="true" />;
}
