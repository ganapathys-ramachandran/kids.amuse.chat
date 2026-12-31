// A squares picture of your own, to hide behind numbers for somebody else. Lives on this page only: nothing is kept.
// NumberMake(hide, back): hide(rows) gets ten rows of ten letters, as in number-pictures.js.
(function (root) {
  "use strict";
  const N = root.NumberPictures;
  const { SIDE, squareGrid } = root.SquareGrid;
  const doc = root.document;
  const HELLO = "Pick a paint, and make a picture. Then hide it for somebody!";

  function NumberMake(hide, back) {
    let ink = "r";
    let mirror = false;
    let idea = 0;
    let squares = Array(SIDE * SIDE).fill("w");
    let before = []; // for Undo: the squares before each stroke

    const line = doc.createElement("p");
    line.className = "art-line number-line";
    line.setAttribute("aria-live", "polite");
    line.textContent = HELLO;
    const button = (text, press, ghost = true) => {
      const b = doc.createElement("button");
      b.type = "button";
      b.className = `btn small${ghost ? " ghost" : ""}`;
      b.textContent = text;
      b.addEventListener("click", press);
      return b;
    };
    const palette = doc.createElement("div");
    palette.className = "swatches number-keys make-keys";
    palette.setAttribute("role", "group");
    palette.setAttribute("aria-label", "Paints");
    const keys = Object.entries(N.INKS).map(([letter, [name, colour]]) => {
      const b = doc.createElement("button");
      b.type = "button";
      b.className = `swatch number-key${letter === "w" ? " white" : ""}`;
      b.dataset.ink = letter;
      b.style.setProperty("--c", colour);
      b.setAttribute("aria-label", name);
      b.addEventListener("click", () => { ink = letter; sync(); });
      return b;
    });
    palette.append(...keys);

    const { board, cells } = squareGrid("Squares for your picture", {
      start: () => { before.push(squares.slice()); },
      square: (i) => {
        squares[i] = ink;
        if (mirror) squares[Math.floor(i / SIDE) * SIDE + SIDE - 1 - (i % SIDE)] = ink;
        sync();
      },
    });
    function sync() {
      for (const b of keys) b.setAttribute("aria-pressed", String(b.dataset.ink === ink));
      cells.forEach((c, i) => {
        c.classList.add("full", "own");
        c.style.setProperty("--c", N.INKS[squares[i]][1]);
        c.setAttribute("aria-label", `Row ${Math.floor(i / SIDE) + 1}, square ${(i % SIDE) + 1}: ${N.INKS[squares[i]][0]}`);
      });
      undo.disabled = !before.length;
      twin.setAttribute("aria-pressed", String(mirror));
      twin.classList.toggle("ghost", !mirror);
    }
    function change(to, words) {
      before.push(squares.slice());
      squares = to;
      line.textContent = words;
      sync();
    }

    const go = button("🔢 Hide it!", () => {
      if (new Set(squares).size < 2) {
        line.textContent = "One colour only? That's too easy to guess! Use another one, too.";
        return;
      }
      hide(Array.from({ length: SIDE }, (_, r) => squares.slice(r * SIDE, (r + 1) * SIDE).join("")));
    }, false);
    const undo = button("↩️ Undo", () => { if (before.length) squares = before.pop(); sync(); });
    const twin = button("🪞 Mirror", () => {
      mirror = !mirror;
      line.textContent = mirror ? "Now both sides do the same. Good for faces and butterflies!" : "The mirror is off.";
      sync();
    });
    const start = button("🎲 Idea", () => {
      const p = N.PICTURES[idea % N.PICTURES.length];
      idea += 1;
      change([...p.rows.join("")], `${p.emoji} Here's ${p.name}. Change it! Other colours? A face?`);
    });
    const clear = button("🧹 Clear", () => change(Array(SIDE * SIDE).fill("w"), HELLO));
    const leave = button("← Back", back);
    const row = doc.createElement("div");
    row.className = "row-buttons";
    row.append(go, undo, twin, start, clear, leave);
    sync();
    return { nodes: [palette, line, board, row], rows: () => squares.join("") };
  }
  root.NumberMake = NumberMake;
})(typeof window !== "undefined" ? window : undefined);
