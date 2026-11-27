// Opening viewer. Data comes from build.py: each node has its FEN, so no chess logic here.
const tg = window.Telegram && Telegram.WebApp && Telegram.WebApp.initData ? Telegram.WebApp : null;
const $ = (id) => document.getElementById(id);
const AUTOPLAY_MS = 2600;
const PLAY = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M7 5v14l12-7z"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';
let openings = [], op = null, cur = 0, timer = null;

const moveLabel = (n, withBlackNumber) =>
  n.w ? `${n.n}. ${n.san}` : withBlackNumber ? `${n.n}… ${n.san}` : n.san;

function haptic() { tg && tg.HapticFeedback.selectionChanged(); }

function drawBoard(node) {
  const rows = node.fen.split("/").map((r) => r.replace(/\d/g, (d) => " ".repeat(d)));
  const flip = op.side === "black";
  const hl = node.m || [];
  let html = "";
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const r = flip ? 7 - i : i, f = flip ? 7 - j : j;
    const name = "abcdefgh"[f] + (8 - r);
    const p = rows[r][f];
    html += `<div class="sq ${(r + f) % 2 ? "d" : "l"}${hl.includes(name) ? " hl" : ""}">`
      + (p !== " " ? `<img src="pieces/${p === p.toUpperCase() ? "w" : "b"}${p.toUpperCase()}.svg" alt="">` : "")
      + (i === 7 ? `<i class="f">${"abcdefgh"[f]}</i>` : "")
      + (j === 0 ? `<i class="r">${8 - r}</i>` : "")
      + "</div>";
  }
  $("board").innerHTML = html;
}

function line() { // root..cur, then the main continuation, so the strip shows where we are going
  const ids = [];
  for (let i = cur; i !== null; i = op.nodes[i].p) ids.unshift(i);
  for (let i = cur; op.nodes[i].k.length; ) ids.push(i = op.nodes[i].k[0]);
  return ids.slice(1);
}

function render() {
  const node = op.nodes[cur];
  drawBoard(node);
  $("path").innerHTML = line().map((id, i) =>
    `<button data-id="${id}" class="${id === cur ? "cur" : ""}">${moveLabel(op.nodes[id], i === 0)}</button>`).join("");
  const active = $("path").querySelector(".cur");
  // scrollIntoView would also scroll the page vertically: move only the strip
  if (active) $("path").scrollLeft = active.offsetLeft - ($("path").clientWidth - active.offsetWidth) / 2;
  $("comment").textContent = node.c;
  $("branches").innerHTML = node.k.length > 1
    ? node.k.map((id) => `<button data-id="${id}">${moveLabel(op.nodes[id], true)}</button>`).join("") : "";
  $("prev").disabled = $("start").disabled = node.p === null;
  $("next").disabled = !node.k.length;
}

function go(id) { if (id === null || id === undefined) return; cur = id; haptic(); render(); }

function stop() { clearInterval(timer); timer = null; $("play").classList.remove("on"); $("play").innerHTML = PLAY; }
function play() {
  if (timer) return stop();
  if (!op.nodes[cur].k.length) cur = 0;
  $("play").classList.add("on"); $("play").innerHTML = PAUSE;
  timer = setInterval(() => op.nodes[cur].k.length ? go(op.nodes[cur].k[0]) : stop(), AUTOPLAY_MS);
}

function open(id) {
  op = openings.find((o) => o.id === id);
  if (!op) return home();
  cur = 0; $("title").textContent = op.title;
  $("home").hidden = true; $("study").hidden = false;
  tg && tg.BackButton.show();
  render();
}
function home() {
  stop(); op = null;
  $("study").hidden = true; $("home").hidden = false;
  tg && tg.BackButton.hide();
  if (location.hash) history.replaceState(null, "", location.pathname);
}

$("list").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (b) location.hash = b.dataset.id;
});
for (const box of ["path", "branches"]) $(box).addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (b) { stop(); go(+b.dataset.id); }
});
$("start").onclick = () => { stop(); go(0); };
$("prev").onclick = () => { stop(); go(op.nodes[cur].p); };
$("next").onclick = () => { stop(); go(op.nodes[cur].k[0]); };
$("play").onclick = play;
$("back").onclick = () => (location.hash = "");
window.addEventListener("hashchange", () => location.hash.length > 1 ? open(location.hash.slice(1)) : home());
document.addEventListener("keydown", (e) => {
  if (!op) return;
  if (e.key === "ArrowRight") $("next").click();
  if (e.key === "ArrowLeft") $("prev").click();
});

if (tg) {
  document.documentElement.classList.add("tg");
  tg.ready(); tg.expand();
  tg.BackButton.onClick(() => (location.hash = ""));
}
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

fetch("openings.json").then((r) => r.json()).then((data) => {
  openings = data;
  $("list").innerHTML = data.map((o) => {
    const lines = o.nodes.filter((n) => !n.k.length).length;
    return `<li><button data-id="${o.id}">${o.title}<small>${lines} lines · as ${o.side}</small></button></li>`;
  }).join("");
  if (location.hash.length > 1) open(location.hash.slice(1));
});
