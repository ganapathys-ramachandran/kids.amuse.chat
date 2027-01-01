"""No page of the assembled site slides sideways on the narrowest phones (320 px). Long words, above all Tamil ones, are what breaks it.
Letters are wider on some devices, so every page is measured with wide ones (Verdana, or DejaVu on Linux).
A game's biggest board (its Advanced button) is opened too, and no box may hide something cut off at its side: Snakes & Ladders once lost its tenth column that way. Every page is loaded in an iframe in headless Chrome, with the network off. Skipped locally without Chrome, required in CI.
"""

import html
import json
import os
import re
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import assemble_site  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "engine"))
import headless  # noqa: E402

WIDTH = 305  # a 320 px phone, less a scrollbar
# Emoji are about a quarter wider on Linux than on a Mac (that stopped a ship on 2026-12-28), so a Mac measures with stretched ones.
WIDE = """
@font-face { font-family: "Wide Emoji"; src: local("Apple Color Emoji"); size-adjust: 125%; unicode-range: U+2190-2BFF, U+FE0F, U+1F000-1FAFF; }
html, body, button { font-family: "Wide Emoji", Verdana, "DejaVu Sans", "Amuse Letters", sans-serif; }
"""
if sys.platform == "darwin":  # Linux's letters are a little wider still: one more line above the chess board stopped a ship on 2026-12-30
    WIDE += "html, body, button { letter-spacing: 0.3px; }\n"
CANDIDATES = [os.environ.get("CHROME", ""), "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
              "/Applications/Chromium.app/Contents/MacOS/Chromium", "google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]
SCRIPT = """
const pages = PAGES, found = [];
// Boxes that hide what sticks out at their side (a page that only looks as if it fits). Drawings and decoration may.
function cut(d) {
  const w = d.defaultView, out = [];
  for (const box of d.querySelectorAll("main *")) {
    if (box.closest("svg, [aria-hidden=true], .face") || box.clientWidth < 2 /* words for screen readers */ || !/hidden|clip/.test(w.getComputedStyle(box).overflowX)) continue;
    if (box.scrollWidth > box.clientWidth + 1) out.push(`${box.className || box.tagName} hides ${box.scrollWidth - box.clientWidth} px`);
  }
  for (const e of d.querySelectorAll(".moment strong, .moment small, .corner-name, .corner-desc, .corner-go:not(:has(.go-read))")) { // a long word stays inside its card: some devices have wider letters still
    const card = e.closest(".moment, .corner"), words = d.createRange();
    words.selectNodeContents(e);
    const over = words.getBoundingClientRect().right - card.getBoundingClientRect().right + parseFloat(w.getComputedStyle(card).paddingRight);
    if (e.offsetWidth > 2 && over > 2) out.push(`"${e.textContent.trim().slice(0, 40)}" sticks ${Math.round(over)} px out of its card`);
  }
  const game = d.querySelector("#game"); // and nothing in a game sticks out of its card
  const wide = game && game.querySelector(".rangoli, .chess, .word-grid"); // these boards use the page's margins, too
  const edge = wide ? d.documentElement.clientWidth - 1 : game ? game.getBoundingClientRect().right + 1 : 0;
  for (const e of game ? game.querySelectorAll("button, .sqr, [role=group], p") : []) {
    if (e.offsetWidth > 1 && e.getBoundingClientRect().right > edge) out.push(`${e.className || e.tagName} sticks out of the game`);
  }
  return out;
}
let i = 0, open = 0;
function next() {
  if (i >= pages.length) {
    if (!open) { const o = document.createElement("pre"); o.id = "out"; o.textContent = JSON.stringify(found); document.body.append(o); }
    return;
  }
  const page = pages[i++];
  const f = document.createElement("iframe");
  open++;
  f.style.cssText = "width:WIDTHpx;height:700px;border:0";
  f.onload = () => setTimeout(async () => {
    const de = f.contentDocument.documentElement;
    const cuts = cut(f.contentDocument);
    for (const b of f.contentDocument.querySelectorAll("main button")) if (/Advanced/.test(b.textContent) && !b.disabled) { b.click(); break; }
    cuts.push(...cut(f.contentDocument));
    const art = [...f.contentDocument.querySelectorAll(".art-index .corner")].map((c) => c.getBoundingClientRect());
    if (art.length && (art[0].top !== art[1].top || art[2].top > 700 - 130)) cuts.push(`the Art studio's third card starts at ${Math.round(art[2].top)} px, or one card in a row: too few in sight`); // 305x700 here
    for (const book of f.contentDocument.querySelectorAll(".shelf")) { // an open book: small covers, two in a row, or sixty stories never end
      book.open = true;
      const cards = [...book.querySelectorAll(".corner")].map((c) => c.getBoundingClientRect());
      if (cards[0].top !== cards[1].top || cards.some((c) => c.height > 340)) cuts.push(`${book.className}: cards ${Math.round(Math.max(...cards.map((c) => c.height)))} px tall, or one in a row`);
      if (cards.some((c) => c.right > de.clientWidth)) cuts.push(`${book.className}: a card is off the page`);
      book.open = false;
    }
    const tap = { "games/maze/index.html": "▶ Run", "games/ladders/index.html": "🎲 Roll", "games/chess/index.html": "", "games/learnchess/index.html": "", "games/trace/index.html": "Skip ▶", "games/sudoku/index.html": "Put 9", "art/draw/index.html": "🧹 Clear", "art/mix/index.html": "💦 Wash the bowl", "art/number/index.html": "🧹 Again", "art/dots/index.html": "🎲 Another one", "art/kolam/index.html": "🎲 Surprise", "art/flip/index.html": "Next page ▶" }[page]; // what a child taps next is on the screen, on a phone and in a car
    if (tap !== undefined) {
      const d = f.contentDocument, press = (label) => [...d.querySelectorAll("main button")].find((b) => b.getAttribute("aria-label") === label || b.textContent === label);
      for (const label of page.includes("maze") ? ["up", "left", "up", "right", "up", "down", "up", "left", "up", "right"] : []) press(`Add step: ${label}`).click(); // a long program
      for (const [w, h] of [[WIDTH, 700], [1180, 720]]) {
        f.style.width = `${w}px`; f.style.height = `${h}px`;
        const low = (tap ? press(tap) : d.querySelector(".chess").lastElementChild).getBoundingClientRect().bottom;
        if (low > h) cuts.push(`${w}x${h}: ${tap || "the last row"} is ${Math.round(low - h)} px below the screen`);
      }
      if (page.includes("flip")) { // a small phone: the paper, its pages and ▶ under every line of words, which never push them down
        f.style.width = "375px"; f.style.height = "553px";
        const at = () => Math.round(d.querySelector(".flip-paper").getBoundingClientRect().top), first = at(), F = f.contentWindow.FlipLogic, words = d.querySelector(".art-line");
        const look = (what) => { const low = press("Next page ▶").getBoundingClientRect().bottom; if (low > 553 || at() !== first) cuts.push(`375x553, ${what}: the paper moved ${at() - first} px, the buttons end at ${Math.round(low)}`); };
        look("at first");
        for (const i of F.IDEAS) { press("🎲 Idea").click(); look(words.textContent); }
        for (const b of ["🎬 Play", "Eraser", "Sticker 🐘"]) { press(b).click(); look(words.textContent); }
        const pad = d.querySelector(".flip-page"), r = pad.getBoundingClientRect();
        pad.dispatchEvent(new f.contentWindow.PointerEvent("pointerdown", { bubbles: true, pointerId: 1, clientX: r.left + 50, clientY: r.top + 50 }));
        for (const b of ["🎬 Play", "Next page ▶", "📋 Copy page before", "🎬 Play", "⏹️ Stop", "🧹 Clear page"]) { press(b).click(); look(words.textContent); }
        const [one, ten] = [press("Sticker ⚽"), press("Sticker 🎈")].map((b) => b.getBoundingClientRect().top);
        if (Math.abs(one - ten) > 2) cuts.push("the stickers take two rows");
      }
      if (page.includes("trace")) { // a small phone with its browser's bars showing: a page's question and all of its paper
        f.style.width = "375px"; f.style.height = "553px";
        const pad = d.querySelector(".trace-pad"), card = d.querySelector(".trace-page"), buttons = press("Skip ▶").parentElement, bar = d.querySelector(".trace-foot") || buttons, says = d.querySelector("#game .bot-line"), head = d.querySelector(".site-header");
        const whole = (what) => { if (pad.getBoundingClientRect().bottom > bar.getBoundingClientRect().top + 2 || (!card.hidden && card.getBoundingClientRect().top < head.getBoundingClientRect().bottom)) cuts.push(`${what}: the question or the paper is off the screen (${[card, pad, bar].map((n) => Math.round(n.getBoundingClientRect().top))}, ${Math.round(pad.getBoundingClientRect().bottom)})`);
          const r = says.getBoundingClientRect(), low = buttons.getBoundingClientRect(); // the words, too, or nobody sees "Now the next green dot"
          if (r.top < pad.getBoundingClientRect().bottom - 2 || r.bottom > low.top + 1 || low.bottom > 554) cuts.push(`${what}: the pencil's words are off the screen`); };
        press("🔤 Letters").click(); whole("Letters");
        press("🐱 Words").click(); whole("Words");
        press("💬 Sentences").click(); whole("Sentences");
        press("📝 Paragraphs").click(); whole("Paragraphs");
        press("தமிழ்").click(); whole("Tamil paragraphs"); press("English").click();
        press("📚 Stories").click(); whole("Stories");
        card.style.paddingTop = "25px"; d.fonts.dispatchEvent(new Event("loadingdone")); whole("letters that arrive late"); card.style.paddingTop = "";
        press("Next ▶").click(); whole("the next page");
        d.defaultView.scrollTo(0, 9999); d.querySelector(".trace-tile:not([hidden])").click(); whole("a page picked below the paper");
      }
      f.style.width = "WIDTHpx"; f.style.height = "700px";
    }
    const fast = { "games/slice/index.html": [".slice-rule", ".slice-hud", ".slice-area", ".bot-line"], "games/snake/index.html": [".snake-board", ".dpad-grid"], "games/tumble/index.html": [".tumble-hud", ".tumble", ".tumble-pad"], "games/bike/index.html": [".bike-road", ".bike-controls"] }[page];
    if (fast) { // a small phone, while a fast game runs: nobody can scroll then, so all that matters is on the screen
      const d = f.contentDocument, w = f.contentWindow, head = d.querySelector(".site-header");
      f.style.width = "375px"; f.style.height = "553px";
      const scroll = w.Element.prototype.scrollIntoView;
      w.Element.prototype.scrollIntoView = function (o) { scroll.call(this, { ...o, behavior: "auto" }); }; // at once, not smoothly
      const start = [...d.querySelectorAll("main button")].find((b) => ["▶ Start", "▶ Ride!"].includes(b.textContent));
      w.dispatchEvent(new w.Event("resize")); // a drawn board takes its size from the screen
      if (w.SliceGame) for (let k = 0, level = d.querySelectorAll(".levels button")[2]; k < 400 && !d.querySelector(".slice-rule").textContent.includes("square"); k++) level.click(); // the longest rule
      start.click();
      for (const what of fast) {
        const r = d.querySelector(what).getBoundingClientRect();
        if (r.top < head.getBoundingClientRect().bottom - 1 || r.bottom > 554) cuts.push(`playing: ${what} is off the screen (${Math.round(r.top)} to ${Math.round(r.bottom)})`);
      }
      f.style.width = "WIDTHpx"; f.style.height = "700px";
    }
    const story = f.contentDocument.querySelector("main.story.reading"); // every page of every story: its buttons in sight, and at the end the lesson
    if (story) {
      const d = f.contentDocument, say = d.querySelector(".next-story"), buttons = d.querySelectorAll(".reader-bar .btn"), n = d.querySelectorAll(".page").length;
      const inSight = (e) => e.offsetWidth > 0 && e.getBoundingClientRect().bottom <= 701 && e.getBoundingClientRect().top >= d.querySelector(".site-header").getBoundingClientRect().bottom - 1;
      for (let k = 1; k <= n; k++) {
        if (!inSight(k < n ? buttons[1] : buttons[0])) cuts.push(`page ${k}: the button is off the screen`);
        const words = d.querySelector(".page:not([hidden]) p, .page:not([hidden]) h2").getBoundingClientRect().top; // at least three lines above the buttons
        if (words < d.querySelector(".site-header").getBoundingClientRect().bottom || words > 540) cuts.push(`page ${k}: the words start off the screen`);
        if (say && (say.offsetWidth > 0) !== (k === n)) cuts.push(`page ${k}: "Next story" is for the end`);
        d.defaultView.scrollTo(0, 9999); // a child who read to the bottom
        buttons[1].click();
      }
      d.defaultView.scrollTo(0, 0);
      if (!inSight(d.querySelector(".moral h2 + p"))) cuts.push("the lesson is off the screen");
    }
    const row = [page, de.clientWidth, de.scrollWidth - de.clientWidth, f.contentDocument.styleSheets.length,
      Math.min(...[...f.contentDocument.querySelectorAll(".dot, .cb, .letter")].map((e) => e.offsetWidth), 999)];
    const wins = { // plays a game to its end; then the words and the button for the next one are both on a small phone
      sudoku: (w, $, b) => { const g = w.SudokuGame.game(); g.puzzle.forEach((v, i) => { if (!v) { $(".sq")[i].click(); b(`Put ${g.solution[i]}`).click(); } }); return "New puzzle 🔄"; },
      trail: (w, $) => { for (const i of w.TrailGame.puzzle().solution) w.TrailGame.tap(i); return "New puzzle 🔄"; },
      quilt: (w) => { const q = w.QuiltGame.puzzle(); for (const r of q.solution) { w.QuiltGame.tap(r.r * q.size + r.c); w.QuiltGame.tap((r.r + r.h - 1) * q.size + r.c + r.w - 1); } return "New puzzle 🔄"; },
      words: (w, $) => { const g = w.WordsGame, c = ([x, y]) => $(".letter")[y * g.size + x]; for (const p of g.placed) { c(p.cells[0]).click(); c(p.cells.at(-1)).click(); } return "New grid 🔄"; },
      memory: (w, $) => { const at = {}; w.MemoryGame.state().deck.forEach((id, i) => (at[id] = at[id] || []).push(i)); for (const pair of Object.values(at)) for (const i of pair) $(".card")[i].click(); return "Play again 🔄"; },
      chess: (w, $, b) => { b("🧩 Mate in one · Intermediate").click(); const m = w.ChessLogic.matingMoves(w.ChessGame.state())[0]; w.ChessGame.tap(m.from); w.ChessGame.tap(m.to); return "Next puzzle"; },
      ladders: async (w, $, b) => { b("🎲 Roll").click(); for (let k = 0; k < 80 && !/Botty rolled/.test($(".bot-line")[0].textContent); k++) await new Promise((r) => setTimeout(r, 100)); await new Promise((r) => setTimeout(r, 200)); return "🎲 Roll"; },
      rhythm: (w, $, b) => { const G = w.RhythmGame; b("Two players").click(); while (G.pattern().length < 8) { for (const id of [...G.pattern(), "hat"]) $(`.pad-${id}`)[0].click(); } return "New beat 🔄"; },
      spot: (w, $, b) => { for (let k = 0; k < 8; k++) { b("🤖 AI-made").click(); if (k < 7) b("Next picture ▶").click(); } return "Play again 🔄"; },
    }[(page.match(/^games\\/(\\w+)\\/index/) || [])[1]];
    if (wins) {
      f.style.width = "375px"; f.style.height = "553px";
      f.contentWindow.location.reload();
      await new Promise((r) => { f.onload = () => setTimeout(r, 100); });
      const d = f.contentDocument, w = f.contentWindow, $ = (s) => [...d.querySelectorAll(s)];
      const b = (label) => $("main button").find((x) => x.getAttribute("aria-label") === label || x.textContent === label);
      const scroll = w.Element.prototype.scrollIntoView;
      w.Element.prototype.scrollIntoView = function (o) { scroll.call(this, { ...o, behavior: "auto" }); };
      const top = d.querySelector(".site-header").getBoundingClientRect().bottom, label = await wins(w, $, b);
      for (const [what, e] of [[label, b(label)], ["the words", d.querySelector(".bot-line")]]) {
        const r = e.getBoundingClientRect();
        if (e.hidden || r.top < top - 1 || r.bottom > 554) cuts.push(`won: ${what} off the screen (${Math.round(r.top)} to ${Math.round(r.bottom)})`);
      }
    }
    if (/games.(trail|quilt)/.test(page)) { // a finger draws on these boards, so it can't scroll there: all of the board is on a small phone from the start
      const d = f.contentDocument, w = f.contentWindow, scroll = w.Element.prototype.scrollIntoView;
      w.Element.prototype.scrollIntoView = function (o) { scroll.call(this, { ...o, behavior: "auto" }); };
      f.style.width = "375px"; f.style.height = "553px";
      for (const b of d.querySelectorAll(".sizes button")) {
        w.scrollTo(0, 0); b.click();
        const r = d.querySelector(".trail:not(.cell), .quilt").getBoundingClientRect();
        if (r.top < d.querySelector(".site-header").getBoundingClientRect().bottom || r.bottom > 554) cuts.push(`${b.textContent}: the board is off the screen (${Math.round(r.top)} to ${Math.round(r.bottom)})`);
      }
    }
    if (/^stories\\/(ta\\/)?index.html$/.test(page)) { // "Another one": each time another story, all of it on a small phone, and the button stays put
      const d = f.contentDocument, w = f.contentWindow, b = d.querySelector(".potd-more"), seen = new Set();
      f.style.width = "375px"; f.style.height = "553px";
      d.querySelector("#tonight").scrollIntoView();
      const top = d.querySelector(".site-header").getBoundingClientRect().bottom, count = d.querySelectorAll("#tonight li").length;
      for (let k = 0; k < count - 1; k++) {
        b.click();
        const card = d.querySelector("#tonight .today a"), r = card.getBoundingClientRect();
        seen.add(card.href);
        if (b.getBoundingClientRect().top < top || r.bottom > 554) cuts.push(`tonight, ${card.getAttribute("href")}: off the screen (${Math.round(b.getBoundingClientRect().top)} to ${Math.round(r.bottom)})`);
      }
      if (seen.size < count - 1) cuts.push(`only ${seen.size} stories for tonight`);
    }
    if (/games.(words|rangoli)/.test(page)) { // all the letters, or all the dots; a bigger grid of letters comes into sight with its list of words
      const d = f.contentDocument, w = f.contentWindow, scroll = w.Element.prototype.scrollIntoView;
      w.Element.prototype.scrollIntoView = function (o) { scroll.call(this, { ...o, behavior: "auto" }); };
      f.style.width = "375px"; f.style.height = "553px";
      const see = (when, ...parts) => { for (const what of parts) {
        const r = d.querySelector(what).getBoundingClientRect();
        if (r.top < d.querySelector(".site-header").getBoundingClientRect().bottom - 1 || r.bottom > 554) cuts.push(`${when}: ${what} is off the screen (${Math.round(r.top)} to ${Math.round(r.bottom)})`);
      } };
      if (page.includes("rangoli")) { w.scrollTo(0, 0); see("rangoli", ".rangoli"); }
      else for (let k = 0; k < 3; k++) {
        w.scrollTo(0, 0);
        d.querySelectorAll(".levels button")[k].click();
        see(`level ${k + 1}`, ".word-list", ".word-grid");
      }
    }
    if (page === "games/chess/index.html") { // your own pieces are the lowest row: all of the board is on a small phone, in every mode
      f.style.width = "375px"; f.style.height = "553px";
      const d = f.contentDocument;
      for (const b of d.querySelectorAll(".chess-modes button")) {
        b.click();
        const low = d.querySelector(".chess").getBoundingClientRect().bottom;
        if (low > 554) cuts.push(`${b.textContent}: the board ends at ${Math.round(low)}`);
        const tops = new Set([...d.querySelectorAll(".chess-options > *")].map((x) => Math.round(x.getBoundingClientRect().top)));
        if (tops.size > 1) cuts.push(`${b.textContent}: its choices take ${tops.size} rows`);
      }
    }
    if (page === "games/learnchess/index.html") { // Botty's words, all of the board and its buttons, on a small phone, in every lesson
      f.style.width = "375px"; f.style.height = "553px";
      const d = f.contentDocument;
      d.querySelectorAll(".chess-lessons button").forEach((b, n) => {
        b.click();
        for (let k = 0; k < 2; k++) {
          const low = d.querySelector(".chess ~ .row-buttons").getBoundingClientRect().bottom;
          if (low > 554) cuts.push(`lesson ${n + 1}: the buttons under the board end at ${Math.round(low)}`);
          const game = [...d.querySelectorAll("#game button")].find((x) => /to the game/.test(x.textContent));
          if (game) game.click();
        }
      });
    }
    if (page === "games/pallanguzhi/index.html") { // whoever plays: both rows of cups and both piles are on a small phone, without scrolling
      const d = f.contentDocument, buttons = [...d.querySelectorAll("#game > .row-buttons:first-child button")];
      f.style.width = "375px"; f.style.height = "553px";
      if (buttons.length < 4) cuts.push("the levels and the teams were not found");
      for (const b of buttons) {
        b.click(); f.contentWindow.scrollTo(0, 0);
        for (const e of d.querySelectorAll(".cups, .cups-pile")) if (e.getBoundingClientRect().bottom > 554) cuts.push(`${b.textContent}: ${e.className} is off the screen (${Math.round(e.getBoundingClientRect().bottom)})`);
      }
    }
    if (page === "art/colour/index.html") { // a small phone: colours, words and the whole picture together, while colouring and when it's done
      f.style.width = "375px"; f.style.height = "553px";
      const d = f.contentDocument, w = f.contentWindow, frame = () => new Promise((r) => setTimeout(r, 50));
      const look = (when) => {
        const top = d.querySelector(".site-header").getBoundingClientRect().bottom;
        for (const what of [".swatches", ".paints", ".art-line", ".colour-svg"]) {
          const r = d.querySelector(what).getBoundingClientRect();
          if (r.top < top - 1 || r.bottom > 554) cuts.push(`${when}: ${what} is off the screen (${Math.round(r.top)} to ${Math.round(r.bottom)})`);
        }
        return d.querySelector(".colour-svg").getBoundingClientRect().top;
      };
      d.querySelectorAll(".thumb")[4].click(); await frame();
      const at = look("a new picture");
      d.querySelector(".rainbow").click();
      for (const n of d.querySelectorAll(".colour-svg [data-id]")) n.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
      await frame();
      if (!/Every shape/.test(d.querySelector(".art-line").textContent)) cuts.push("the picture was not finished");
      if (Math.abs(look("finished") - at) > 1) cuts.push("the picture jumped when it was finished");
    }
    if (page === "study/coding/index.html" || page === "study/ai/index.html") { // a game inside a lesson: what it says after a tap is between the header and the replies, on a small phone
      f.style.width = "375px"; f.style.height = "553px";
      const d = f.contentDocument, w = f.contentWindow, { FLOW, START } = w.IdlyFlow, rest = (ms) => new Promise((r) => setTimeout(r, ms));
      const scroll = w.Element.prototype.scrollIntoView;
      w.Element.prototype.scrollIntoView = function (o) { scroll.call(this, { ...o, behavior: "auto" }); };
      const chips = async () => { for (let k = 0; k < 200 && !d.querySelector(".chip"); k++) await rest(100); return [...d.querySelectorAll(".chip")]; };
      const walk = async (from, to) => {
        const way = { [from]: [] }, queue = [from];
        for (const id of queue) for (const r of FLOW[id].replies) if (!r.when && !way[r.to]) { way[r.to] = [...way[id], r.label]; queue.push(r.to); }
        for (const label of way[to]) { (await chips()).find((c) => c.textContent === label).click(); }
        await chips(); await rest(800);
      };
      const said = () => [...d.querySelectorAll(".msg.wide")].at(-1).querySelector(".bot-line").textContent;
      const until = async (words) => { for (let k = 0; k < 200 && !words.test(said()); k++) await rest(100); await rest(300); }; // never a fixed time: a busy computer is slow
      const says = (what, words) => {
        const line = [...d.querySelectorAll(".msg.wide")].at(-1).querySelector(".bot-line"), r = line.getBoundingClientRect();
        if (!words.test(line.textContent)) cuts.push(`${what}: it says "${line.textContent}"`);
        if (r.top < d.querySelector(".site-header").getBoundingClientRect().bottom || r.bottom > d.querySelector(".more").parentElement.getBoundingClientRect().top) cuts.push(`${what}: its words are off the screen`);
      };
      const press = (words) => [...[...d.querySelectorAll(".msg.wide")].at(-1).querySelectorAll("button")].find((b) => words.test(b.textContent) && !b.disabled).click();
      if (page === "study/ai/index.html") { // a nudge changes the hint above and the rows below: all in sight at once
        await walk(START, "l6train");
        const card = d.querySelector(".neuron"), bar = d.querySelector(".more").parentElement.getBoundingClientRect().top, asked = new Set();
        for (let k = 0; k < 200 && asked.size < w.IdlyLogic.DECISIONS.length; k++) { // every question: some clues have longer names
          if (asked.has(card.puzzle.ask)) { press(/New question/); continue; }
          asked.add(card.puzzle.ask);
          card.scrollIntoView({ block: "start" }); await rest(50); // where the chat puts a game; its smooth scrolling does not run in here
          [...card.querySelectorAll(".nudge button")].at(-1).click(); await rest(100);
          says(card.puzzle.ask, /should be (Yes|No)\. Nudge/);
          const last = [...card.querySelectorAll("tr")].at(-1).getBoundingClientRect().bottom;
          if (last > bar) cuts.push(`${card.puzzle.ask} its last row is off the screen (${Math.round(last)}, ${Math.round(bar)})`);
        }
        if (asked.size < w.IdlyLogic.DECISIONS.length) cuts.push("not every question came up");
        await walk("l6train", "l5clean"); // cleaning, a wrong guess and a right one: the words, the speckles and the wishes stay in sight
        const noise = d.querySelector(".noise"), { wish, options } = noise.puzzle, floor = d.querySelector(".more").parentElement.getBoundingClientRect().top;
        const wishes = (o) => press(new RegExp(o.name.split(" ")[1]));
        noise.scrollIntoView({ block: "start" }); await rest(50);
        for (const [what, tap, words] of [["a clean", () => press(/Clean a bit/), /Cleaned 1 of 6/], ["a wrong guess", () => wishes(options.find((o) => o !== wish)), /Not that one/], ["a right guess", () => wishes(wish), /^Yes/], ["another wish", () => wishes(options.find((o) => o !== wish)), /Same speckles/]]) {
          tap(); await rest(100);
          says(`the noise, ${what}`, words);
          const low = [...noise.querySelectorAll("button")].at(-1).getBoundingClientRect().bottom;
          if (low > floor) cuts.push(`the noise, ${what}: its last button is off the screen (${Math.round(low)}, ${Math.round(floor)})`);
        }
      } else {
      await walk(START, "c1recipe"); press(/^Spread it round/); await until(/Hmm, not yet/); says("the recipe", /Hmm, not yet/);
      await walk("c1recipe", "c4rule"); press(/rainy|sunny/); await until(/Rule changed/); says("the rule", /Rule changed/);
      press(/Test the rule/); await until(/Perfect rule|wrong/); says("the rule tested", /Perfect rule|wrong/);
      }
    }
    found.push([...row, [...new Set(cuts)]]);
    f.remove(); open--; next();
  }, 900);
  f.src = page;
  document.body.append(f);
}
for (let k = 0; k < 8; k++) next();
"""


def find_chrome():
    for c in filter(None, CANDIDATES):
        path = c if os.path.isabs(c) else shutil.which(c)
        if path and os.access(path, os.X_OK):
            return path
    return None


class NarrowPhoneTests(unittest.TestCase):
    maxDiff = None

    def test_no_page_slides_sideways(self):
        chrome = find_chrome()
        if not chrome:
            if os.environ.get("CI"):
                self.fail("CI must have Chrome for this test")
            self.skipTest("Chrome not found; set CHROME=/path/to/chrome")
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            site = (Path(tmp) / "site").resolve()
            assemble_site.assemble(site)
            for page in (site / "index.html", site / "404.html"):  # these two name their stylesheet from the root; there is none on file://
                page.write_text(page.read_text(encoding="utf-8").replace('"/', '"'), encoding="utf-8")
            for css in site.rglob("styles.css"):
                css.write_text(css.read_text(encoding="utf-8") + WIDE, encoding="utf-8")
            pages = sorted(str(p.relative_to(site)) for p in site.rglob("*.html"))
            script = SCRIPT.replace("PAGES", json.dumps(pages)).replace("WIDTH", str(WIDTH))
            harness = site / "_narrow.html"
            harness.write_text(f"<!doctype html><body><script>{script}</script>", encoding="utf-8")
            args = [chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--host-resolver-rules=MAP * 127.0.0.1:9",
                    f"--user-data-dir={tmp}/profile", "--virtual-time-budget=300000", "--dump-dom", harness.as_uri()]
            if os.environ.get("CI"):
                args.insert(1, "--no-sandbox")
            dom = headless.run(args, 170).stdout
        out = re.search(r'<pre id="out">(.*?)</pre>', dom, re.S)
        self.assertTrue(out, "the harness did not finish")
        found = json.loads(html.unescape(out.group(1)))
        self.assertEqual(sorted(f[0] for f in found), pages, "every page was measured")
        self.assertEqual([f[0] for f in found if f[1] != WIDTH or not f[3]], [], "each page had its width and its styles")
        self.assertEqual([f"{page} by {over} px" for page, _, over, *_ in found if over > 0], [], "pages wider than the phone")
        self.assertEqual({page: cuts for page, *_, cuts in found if cuts}, {}, "something is cut off at the side of a box")
        boards = {page: small for page, *_, small, _ in found if small < 999}
        self.assertEqual(sorted(boards), [f"games/{g}/index.html" for g in ("chess", "learnchess", "rangoli", "words")])
        self.assertEqual({p: w for p, w in boards.items() if w < 24}, {}, "squares too small for a finger")

    def test_music_on_a_small_phone(self):
        # Only touch: no words about a computer's keys. While a song or rhythm is learnt, all of what a child plays is on the screen;
        # the recording bar waits, unless there is something in it.
        chrome = find_chrome()
        if not chrome:
            self.skipTest("Chrome not found; set CHROME=/path/to/chrome")  # the test above fails in CI without it
        script = """
const f = document.createElement("iframe"), out = [];
f.style.cssText = "width:375px;height:553px;border:0";
f.onload = async () => {
  const d = f.contentDocument, w = f.contentWindow, rest = (ms) => new Promise((r) => setTimeout(r, ms));
  const scroll = w.Element.prototype.scrollIntoView;
  w.Element.prototype.scrollIntoView = function (o) { scroll.call(this, { ...o, behavior: "auto" }); };
  const press = (id) => d.getElementById(id).click(), seen = (e) => e && e.getClientRects().length > 0;
  if (!w.matchMedia("(hover: none) and (pointer: coarse)").matches) out.push("this browser does not pretend to be a phone");
  const computer = (when) => { if (/computer|keys 1/.test(d.querySelector("main").innerText)) out.push(`${when}: words about a computer`); if ([...d.querySelectorAll(".key-code")].some(seen)) out.push(`${when}: a computer's key names`); };
  const whole = (what, e) => {
    const bar = d.querySelector(".loop-bar"), low = seen(bar) ? bar.getBoundingClientRect().top : 553, r = e.getBoundingClientRect();
    if (r.top < d.querySelector(".site-header").getBoundingClientRect().bottom || r.bottom > low + 1) out.push(`${what} is cut off: ${Math.round(r.top)} to ${Math.round(r.bottom)}, the screen ends at ${Math.round(low)}`);
  };
  computer("at first");
  if (!seen(d.querySelector(".loop-bar"))) out.push("no recording bar at first");
  whole("the piano at first", d.getElementById("keyboard"));
  d.querySelector("#songs button").click(); await rest(300);
  computer("a song"); whole("the song's title", d.getElementById("lesson-title")); whole("the piano", d.getElementById("keyboard"));
  press("parrot"); await rest(300);
  computer("the parrot"); whole("the parrot's title", d.getElementById("lesson-title")); whole("the parrot's piano", d.getElementById("keyboard"));
  for (const song of ["frogs", "boat", "jacques"]) for (const how of ["alone", "as a round"]) {
    if (how === "alone") press("song-" + song); else d.querySelector("#lesson-from button").click();
    await rest(300); whole(`${song} ${how}: the title`, d.getElementById("lesson-title")); whole(`${song} ${how}: the piano`, d.getElementById("keyboard"));
  }
  const whites = () => [...d.querySelectorAll("#keyboard .key.white")].filter((k) => k.offsetWidth);
  press("song-auld"); await rest(300); // climbs past the octave: nine white keys, still as wide as a finger
  whole("Auld Lang Syne: the title", d.getElementById("lesson-title")); whole("Auld Lang Syne: the piano", d.getElementById("keyboard"));
  if (whites().length !== 9 || whites().some((k) => k.offsetWidth < 34) || whites()[8].getBoundingClientRect().right > w.innerWidth) out.push(`Auld Lang Syne: ${whites().map((k) => k.offsetWidth)}`);
  press("mood"); await rest(300);
  if (whites().length !== 8) out.push(`after it: ${whites().length} white keys`);
  computer("the chords"); whole("the chords' title", d.getElementById("lesson-title")); whole("the chords' piano", d.getElementById("keyboard"));
  press("guess"); await rest(300);
  computer("guess the song"); whole("guess the song: its title", d.getElementById("lesson-title")); whole("guess the song: the piano", d.getElementById("keyboard"));
  press("who"); await rest(300);
  computer("who is playing"); whole("who is playing: its title", d.getElementById("lesson-title")); whole("who is playing: the piano", d.getElementById("keyboard"));
  press("climb"); await rest(300);
  computer("up or down"); whole("up or down: its title", d.getElementById("lesson-title")); whole("up or down: the piano", d.getElementById("keyboard"));
  press("tune"); await rest(300);
  computer("a tune"); whole("the tune's title", d.getElementById("lesson-title")); whole("the tune's piano", d.getElementById("keyboard"));
  press("lesson-stop"); if (!seen(d.querySelector(".loop-bar"))) out.push("the recording bar did not come back");
  d.querySelector("#rhythms button").click(); await rest(300);
  computer("a rhythm"); whole("the drum pads", d.querySelector("#drums .drum:not([hidden]) .pad.guide"));
  const o = document.createElement("pre"); o.id = "out"; o.textContent = JSON.stringify(out); document.body.append(o);
};
f.src = "music/index.html"; document.body.append(f);
"""
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            site = (Path(tmp) / "site").resolve()
            assemble_site.assemble(site)
            for css in site.rglob("styles.css"):  # GitHub's letters are wider than a Mac's, and so are some phones'
                css.write_text(css.read_text(encoding="utf-8") + WIDE, encoding="utf-8")
            harness = site / "_music.html"
            harness.write_text(f"<!doctype html><body><script>{script}</script>", encoding="utf-8")
            touch = "--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1"
            args = [chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--host-resolver-rules=MAP * 127.0.0.1:9", touch,
                    f"--user-data-dir={tmp}/profile", "--virtual-time-budget=20000", "--dump-dom", harness.as_uri()]
            if os.environ.get("CI"):
                args.insert(1, "--no-sandbox")
            dom = headless.run(args, 170).stdout
        out = re.search(r'<pre id="out">(.*?)</pre>', dom, re.S)
        self.assertTrue(out, "the harness did not finish")
        self.assertEqual(json.loads(html.unescape(out.group(1))), [])

    def test_a_phone_turned_sideways(self):
        # Low and wide (667x375): the whole paper beside its buttons, because nobody can scroll with a finger that draws.
        chrome = find_chrome()
        if not chrome:
            self.skipTest("Chrome not found; set CHROME=/path/to/chrome")  # the first test above fails in CI without it
        script = """
const out = [], pages = {
  "art/draw/index.html": ["", ".pad", ".swatches", ".brushes"],
  "art/draw/index.html#lesson": [".sketch", ".pad", ".idea"],
  "art/flip/index.html": ["", ".flip-paper", ".swatches", ".art-line", ".flip-thumbs", ".flip-main"],
  "art/colour/index.html": [".thumb:nth-child(2)", ".colour-svg", ".swatches", ".paints", ".art-line"],
  "art/kolam/index.html": ["", ".kolam-pad", ".kolam-top", ".kolam-line", ".kolam-buttons"],
  "art/mix/index.html": ["", ".mix-bowl", ".mix-finds", ".mix-line", ".mix-pots"],
  "art/number/index.html": ["", ".number-pad", ".number-keys", ".number-line", ".number-buttons"],
  "art/number/index.html#make": [".number-buttons .btn:nth-child(2)", ".number-pad", ".number-keys", ".number-line", ".row-buttons"],
  "art/dots/index.html": ["", ".dots-pad", ".dots-line"],
  "art/dots/index.html#own": [".brushes .btn:nth-child(4)", ".dots-pad", ".dots-line", ".dots-buttons"],
  "games/trace/index.html": ["", ".trace-pad", ".bot-line", ".trace-buttons"],
  "games/snake/index.html": [".play-cover .btn", ".snake-board", ".snake-word", ".dpad-grid", ".bot-line"],
  "games/tumble/index.html": [".play-cover .btn", ".tumble", ".tumble-hud", ".tumble-pad", ".bot-line"],
  "games/slice/index.html": [".play-cover .btn", ".slice-area", ".slice-rule", ".slice-hud", ".bot-line"],
  "games/bike/index.html": [".play-cover .btn", ".bike-road", ".bike-hud", ".bike-controls", ".bot-line"],
  "games/chess/index.html": ["", ".chess", ".chess-options", ".bot-line"],
  "games/learnchess/index.html": ["", ".chess", ".chess-lessons", ".bot-line", ".chess ~ .row-buttons"],
  "games/sudoku/index.html": ["", ".sudoku", ".numpad", ".bot-line"],
  "games/sudoku/index.html#nine": [".sizes .btn:last-child", ".sudoku", ".numpad", ".bot-line"],
  "games/maze/index.html": ["", ".robot-grid", ".robot .row-buttons", ".robot .bot-line"],
  "games/ladders/index.html": ["", ".ladders", ".ladders-controls", ".bot-line"],
  "games/memory/index.html": ["", ".memory", ".bot-line"],
  "games/memory/index.html#partners": [".teams .btn:last-child", ".memory", ".bot-line"],
  "games/memory/index.html#ten": [".levels .btn:last-child", ".memory", ".bot-line"],
  "games/quilt/index.html": ["", ".quilt", ".bot-line", ".quilt ~ .row-buttons"],
  "games/pallanguzhi/index.html": [".row-buttons .btn:nth-child(2)", ".cups", ".bot-line", ".cups ~ .cups-pile"],
  "games/jigsaw/index.html": ["", ".jigsaw", ".bot-line"],
  "games/twins/index.html": ["", ".twins", ".bot-line", ".twins + .row-buttons"],
  "games/twins/index.html#mine": [".twins + .row-buttons .btn:last-child", ".twins", ".bot-line", ".twins + .row-buttons"],
  "games/tower/index.html": ["", ".tower", ".bot-line", ".tower-score"],
  "games/clocks/index.html": ["", ".zone-board", ".zone-choices", ".bot-line"],
  "games/three/index.html": ["", ".three", ".bot-line", ".three-score"],
  "games/boxes/index.html": [".row-buttons .btn:nth-child(2)", ".boxes", ".bot-line", ".boxes + .row-buttons"],
  "games/trail/index.html": ["", ".trail", ".bot-line", ".trail ~ .row-buttons"],
  "games/words/index.html": ["", ".word-grid", ".word-list", ".bot-line"],
  "games/rangoli/index.html": ["", ".rangoli", ".swatches"],
  "games/rangoli/index.html#wide": ["", ".rangoli", ".swatches", ".rangoli ~ .row-buttons", ".bot-line"],
  "games/rhythm/index.html": [".listen", ".pads", ".listen", ".bot-line"],
  "games/rhythm/index.html#two": [".teams .btn:last-child", ".pads", ".listen", ".players", ".bot-line"],
  "games/tamil/index.html": ["", ".tiles", ".train", ".bot-line"],
  "games/abc/index.html": ["", ".tiles", ".train", ".bot-line"],
  "games/abc/index.html#mine": [".row-buttons .btn:last-child", ".tiles", ".train", ".bot-line"],
  "games/maze/index.html#mine": ["#game > .row-buttons .btn.ghost", ".maker .robot-grid", ".maker .bot-line", ".maker .row-buttons"],
  "games/maze/index.html#solved": ["", ".result", ".result + .row-buttons .btn"],
  "music/index.html": ["#songs button", ".keyboard", ".lesson-notes", ".lesson-status"],
  "music/index.html#name": ["#name", ".name-keys", ".lesson-notes", ".lesson-status"],
  "music/index.html#mix": ["#rhythm-mix", ".larder", ".lesson-notes", ".lesson-status"],
  "music/index.html#rhythm": ["#rhythms button", ".pad.guide", ".lesson-notes", ".lesson-status"],
  "games/trace/index.html#ta-tales/blue-jackal": ["", ".trace-pad", ".page-ask, .trace-page", ".bot-line", ".trace-buttons"],
};
let open = 0;
for (const [page, [tap, ...parts]] of Object.entries(pages)) {
  const f = document.createElement("iframe");
  const [W, H] = page.endsWith("#wide") ? [1000, 700] : [667, 375]; // a laptop, or a phone turned sideways
  open++;
  f.style.cssText = `width:${W}px;height:${H}px;border:0`;
  f.onload = () => setTimeout(() => {
    const d = f.contentDocument, w = f.contentWindow;
    const scroll = w.Element.prototype.scrollIntoView;
    w.Element.prototype.scrollIntoView = function (o) { scroll.call(this, { ...o, behavior: "auto" }); }; // at once, not smoothly
    if (tap) d.querySelector(tap).click();
    if (page === "games/trace/index.html") { // a finished letter: its stars are still on the screen
      const T = w.TraceGame, pad = d.querySelector(".trace-pad");
      const send = (type, [x, y]) => {
        const r = pad.getBoundingClientRect();
        pad.dispatchEvent(new w.PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 1, clientX: r.left + (x / T.size[0]) * r.width, clientY: r.top + (y / T.size[1]) * r.height }));
      };
      for (const s of T.strokes()) { send("pointerdown", s[0]); s.slice(1).forEach((p) => send("pointermove", p)); send("pointerup", s[s.length - 1]); }
      if (!/⭐/.test(d.querySelector(".bot-line").textContent)) out.push("the letter was not finished");
    }
    if (page.endsWith("#solved")) { // Botty gets there: the stars and "Next maze" are on the screen
      const by = (name) => [...d.querySelectorAll("#game button")].find((x) => (x.getAttribute("aria-label") || x.textContent) === name);
      for (const s of w.CodingLogic.solve(d.querySelector(".widget.robot").puzzle)) { by(`Add step: ${s.dir}`).click(); if (s.times > 1) by(`Repeat the last step ${s.times} times`).click(); }
      by("▶ Run").click();
    }
    setTimeout(() => {
      if (page.endsWith("#solved") && !/Perfect/.test(d.querySelector(".result").textContent)) out.push("the maze was not solved");
      for (const what of parts) {
        const r = d.querySelector(what).getBoundingClientRect(), y = `${Math.round(r.top)} to ${Math.round(r.bottom)}`;
        if (r.top < -1 || r.bottom > H + 1 || r.right > W + 1) out.push(`${page}: ${what} is off the screen (${y})`);
        if (what === parts[0] && !/^music|rhythm|tamil|abc|#solved/.test(page) && r.height < (H > 375 ? 340 : 220)) out.push(`${page}: ${what} is too small (${y})`);
      }
      if (page.endsWith("#lesson")) { // ✏️ Draw with me: the faint lines lie on the paper, not on the buttons beside it
        const [g, p] = [".with-me", ".pad"].map((q) => d.querySelector(q).getBoundingClientRect());
        if (Math.abs(g.left - p.left) > 1.5 || Math.abs(g.top - p.top) > 1.5 || Math.abs(g.width - p.width) > 1.5) out.push(`the faint lines are at ${Math.round(g.left)}, ${Math.round(g.top)}, the paper at ${Math.round(p.left)}, ${Math.round(p.top)}`);
      }
      if (d.documentElement.scrollWidth > W) out.push(`${page} slides sideways`);
      if (--open === 0) { const o = document.createElement("pre"); o.id = "out"; o.textContent = JSON.stringify(out); document.body.append(o); }
    }, page.endsWith("#solved") ? 9000 : 900);
  }, 600);
  f.src = page;
  document.body.append(f);
}
"""
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            site = (Path(tmp) / "site").resolve()
            assemble_site.assemble(site)
            for css in site.rglob("styles.css"):
                css.write_text(css.read_text(encoding="utf-8") + WIDE, encoding="utf-8")
            harness = site / "_side.html"
            harness.write_text(f"<!doctype html><body><script>{script}</script>", encoding="utf-8")
            args = [chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--host-resolver-rules=MAP * 127.0.0.1:9",
                    f"--user-data-dir={tmp}/profile", "--virtual-time-budget=20000", "--dump-dom", harness.as_uri()]
            if os.environ.get("CI"):
                args.insert(1, "--no-sandbox")
            dom = headless.run(args, 170).stdout
        found = re.search(r'<pre id="out">(.*?)</pre>', dom, re.S)
        self.assertTrue(found, "the harness did not finish")
        self.assertEqual(json.loads(html.unescape(found.group(1))), [])

    def test_a_finger_can_hit_it(self):
        # Colours, back links and the beat maker's squares were 15 to 22 px: easy to miss. What answers around each middle must be 30 px tall and 22 px wide.
        chrome = find_chrome()
        if not chrome:
            self.skipTest("Chrome not found; set CHROME=/path/to/chrome")
        script = """
const out = [], pages = [["art/colour/index.html#fish", ".swatch"], ["art/draw/index.html", ".swatch"], ["art/draw/index.html", ".back a"], ["games/chess/index.html", ".back a"],
  ["fun/jokes/index.html", ".back a"], ["stories/tenali-raman/the-portrait/index.html", ".back a"], ["music/index.html", "#grid .cell"]];
let open = 0;
for (const [page, what] of pages) for (const [w, h] of [[375, 667], [667, 375]]) {
  const f = document.createElement("iframe");
  open++;
  f.style.cssText = `width:${w}px;height:${h}px;border:0`;
  f.onload = () => setTimeout(() => {
    const d = f.contentDocument;
    if (page.startsWith("music")) [...d.querySelectorAll("button")].find((b) => b.textContent.trim() === "Advanced").click();
    const all = [...d.querySelectorAll(what)].filter((e) => e.getClientRects().length);
    if (!all.length) out.push(`${page}: no ${what}`);
    for (const e of [...new Set([all[0], all[1], all[all.length - 1]])].filter(Boolean)) {
      e.scrollIntoView({ block: "center" });
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const miss = [[0, -14], [0, 14], [-10, 0], [10, 0]].filter(([a, c]) => { const hit = d.elementFromPoint(x + a, y + c); return !hit || !e.contains(hit); });
      if (miss.length) out.push(`${page} ${w}: ${what} is only ${Math.round(r.width)} by ${Math.round(r.height)}`);
    }
    if (--open === 0) { const o = document.createElement("pre"); o.id = "out"; o.textContent = JSON.stringify([...new Set(out)]); document.body.append(o); }
  }, 600);
  f.src = page;
  document.body.append(f);
}
"""
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            site = (Path(tmp) / "site").resolve()
            assemble_site.assemble(site)
            harness = site / "_finger.html"
            harness.write_text(f"<!doctype html><body><script>{script}</script>", encoding="utf-8")
            args = [chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--host-resolver-rules=MAP * 127.0.0.1:9",
                    f"--user-data-dir={tmp}/profile", "--virtual-time-budget=20000", "--dump-dom", harness.as_uri()]
            if os.environ.get("CI"):
                args.insert(1, "--no-sandbox")
            dom = headless.run(args, 170).stdout
        found = re.search(r'<pre id="out">(.*?)</pre>', dom, re.S)
        self.assertTrue(found, "the harness did not finish")
        self.assertEqual(json.loads(html.unescape(found.group(1))), [])


if __name__ == "__main__":
    unittest.main()
