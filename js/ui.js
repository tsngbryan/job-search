// Toasts, modals and confetti.

const toastBox = () => document.getElementById("toasts");

export function toast(message, { action, onAction, ms = 3200 } = {}) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  if (action) {
    const b = document.createElement("button");
    b.textContent = action;
    b.onclick = () => { onAction?.(); el.remove(); };
    el.append(b);
  }
  toastBox().append(el);
  setTimeout(() => el.classList.add("out"), ms);
  setTimeout(() => el.remove(), ms + 400);
}

// Opens a modal. `html` is trusted markup; `mount(root, close)` wires events.
export function modal(html, mount) {
  const wrap = document.createElement("div");
  wrap.className = "modal-wrap";
  wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  const close = () => { wrap.remove(); document.removeEventListener("keydown", onKey); };
  const onKey = e => { if (e.key === "Escape") close(); };
  wrap.addEventListener("click", e => { if (e.target === wrap || e.target.closest("[data-close]")) close(); });
  document.addEventListener("keydown", onKey);
  document.body.append(wrap);
  mount?.(wrap.querySelector(".modal"), close);
  wrap.querySelector("input, textarea, select")?.focus();
  return close;
}

// Read a form's named fields into an object.
export const formData = form => Object.fromEntries(new FormData(form).entries());

const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function confetti(big = false) {
  if (reduceMotion()) return;
  const c = document.createElement("canvas");
  c.className = "confetti";
  const dpr = devicePixelRatio || 1;
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  document.body.append(c);
  const ctx = c.getContext("2d");
  ctx.scale(dpr, dpr);
  const colors = ["#f472b6", "#fb923c", "#facc15", "#4ade80", "#60a5fa", "#a78bfa"];
  const n = big ? 160 : 70;
  const parts = Array.from({ length: n }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 80, y: innerHeight * 0.55,
    vx: (Math.random() - 0.5) * (big ? 14 : 10), vy: -Math.random() * (big ? 16 : 12) - 4,
    r: Math.random() * 6 + 3, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
    color: colors[(Math.random() * colors.length) | 0],
  }));
  const start = performance.now();
  (function frame(t) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) {
      p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.color; ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 0.6);
      ctx.restore();
    }
    if (t - start < 1800) requestAnimationFrame(frame); else c.remove();
  })(start);
}
