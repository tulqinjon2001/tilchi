import { isCalm, wait } from "@/lib/motion";

let opening = false;

/**
 * The book flies to the middle, its cover swings open and the page grows over the whole screen;
 * then `go` moves on. The page is the app's paper color, so the next screen continues from it.
 */
export async function openBook(book: HTMLElement | null, go: () => void) {
  if (opening) return;
  if (!book || isCalm()) return go();
  opening = true;
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;z-index:60;pointer-events:none;perspective:1400px;overflow:hidden";
  // Coming back with the browser's back button can restore this very page: never leave it covered.
  const clear = () => { layer.remove(); book.style.visibility = ""; opening = false; window.removeEventListener("pageshow", clear); };
  window.addEventListener("pageshow", clear);
  try {
    const rect = book.getBoundingClientRect(), w = book.offsetWidth, h = book.offsetHeight;
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const scale = Math.min(innerWidth * 0.5, 330) / w;
    const copy = book.cloneNode(true) as HTMLElement;
    Object.assign(copy.style, { position: "absolute", left: `${cx - w / 2}px`, top: `${cy - h / 2}px` });
    copy.style.setProperty("--w", `${w}px`);
    copy.style.setProperty("--ry", getComputedStyle(book).getPropertyValue("--ry") || "0");
    layer.append(copy);
    document.body.append(layer);
    book.style.visibility = "hidden";
    const shift = w * scale * 0.22;
    copy.animate(
      [{ transform: "none" }, { transform: `translate(${innerWidth / 2 - cx + shift}px, ${innerHeight / 2 - cy}px) scale(${scale})` }],
      { duration: 800, easing: "cubic-bezier(.3,1.15,.4,1)", fill: "forwards" },
    );
    await wait(30);
    copy.style.setProperty("--ry", "-6");
    copy.style.setProperty("--rx", "2");
    await wait(220);
    copy.style.setProperty("--open", "1");
    await wait(560);
    const pw = w * scale, ph = h * scale, left = innerWidth / 2 + shift - pw / 2, top = innerHeight / 2 - ph / 2;
    const paper = document.createElement("div");
    paper.style.cssText = "position:absolute;inset:0;background:var(--bg)";
    layer.append(paper);
    await paper.animate([
      { clipPath: `inset(${top}px ${innerWidth - left - pw}px ${innerHeight - top - ph}px ${left}px round 6px)`, opacity: 0 },
      { opacity: 1, offset: 0.25 },
      { clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 },
    ], { duration: 420, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" }).finished;
  } catch { /* an animation problem must never stop the learner */ }
  go();
  setTimeout(clear, 4000); // still here: the page did not change
}

/** A handful of the logo's bars thrown in the air. For finishing something, not for every tap. */
export function celebrate(from?: Element | null) {
  if (isCalm()) return;
  const r = from?.getBoundingClientRect();
  const x0 = r ? r.left + r.width / 2 : innerWidth / 2, y0 = r ? r.top + r.height / 2 : innerHeight * 0.35;
  for (let i = 0; i < 40; i++) {
    const bit = document.createElement("i");
    const angle = -Math.PI * (0.1 + Math.random() * 0.8), far = 140 + Math.random() * 300;
    const x = Math.cos(angle) * far * 1.2, y = Math.sin(angle) * far, turn = Math.random() * 720 - 360;
    bit.style.cssText = `position:fixed;z-index:50;pointer-events:none;left:${x0}px;top:${y0}px;width:10px;height:${14 + Math.random() * 26}px;border-radius:5px;background:${["#065e67", "#f2a93b", "#8fc9ce", "#e2572b"][i % 4]}`;
    document.body.append(bit);
    bit.animate([
      { transform: "none" },
      { transform: `translate(${x}px, ${y}px) rotate(${turn}deg)`, easing: "cubic-bezier(.4,0,.9,.6)", offset: 0.35 },
      { transform: `translate(${x * 1.35}px, ${innerHeight}px) rotate(${turn * 2}deg)` },
    ], { duration: 1700 + Math.random() * 900, easing: "cubic-bezier(.1,.8,.3,1)" }).onfinish = () => bit.remove();
  }
}
