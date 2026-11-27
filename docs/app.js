// Opening viewer. Data comes from build.py: each node has its FEN, so no chess logic here.
const tg = window.Telegram && Telegram.WebApp && Telegram.WebApp.initData ? Telegram.WebApp : null;
const $ = (id) => document.getElementById(id);
let openings = [], op = null, cur = 0;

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

const isFork = (id) => op.nodes[id].p !== null && op.nodes[op.nodes[id].p].k.length > 1;

function render() {
  const node = op.nodes[cur];
  drawBoard(node);
  $("path").innerHTML = line().map((id, i) => {
    const cls = (id === cur ? "cur " : "") + (isFork(id) ? "fork" : "");
    return `<button data-id="${id}" class="${cls}">${moveLabel(op.nodes[id], i === 0)}</button>`;
  }).join("");
  const active = $("path").querySelector(".cur");
  // scrollIntoView would also scroll the page vertically: move only the strip
  if (active) $("path").scrollLeft = active.offsetLeft - ($("path").clientWidth - active.offsetWidth) / 2;
  $("comment").textContent = node.c;
  // a choice ahead wins; otherwise, standing on a forked move, show its alternatives
  const [choices, chosen] = node.k.length > 1 ? [node.k, node.k[0]]
    : isFork(cur) ? [op.nodes[node.p].k, cur] : [[], null];
  $("branches").dataset.label = node.k.length > 1 ? "Lines:" : "Instead:";
  $("branches").innerHTML = choices.map((id) =>
    `<button data-id="${id}" class="${id === chosen ? "on" : ""}">${moveLabel(op.nodes[id], true)}</button>`).join("");
  $("prev").disabled = $("start").disabled = node.p === null;
  $("next").disabled = !node.k.length;
}

function go(id) { if (id === null || id === undefined) return; cur = id; haptic(); render(); }

function open(id) {
  op = openings.find((o) => o.id === id);
  if (!op) return home();
  cur = 0; $("title").textContent = op.title;
  $("home").hidden = true; $("study").hidden = false;
  tg && tg.BackButton.show();
  render();
}
function home() {
  op = null;
  $("study").hidden = true; $("home").hidden = false;
  tg && tg.BackButton.hide();
  if (location.hash) history.replaceState(null, "", location.pathname);
}

$("list").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (b) location.hash = b.dataset.id;
});
for (const box of ["path", "branches"]) $(box).addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (b) { go(+b.dataset.id); }
});
$("start").onclick = () => { go(0); };
$("prev").onclick = () => { go(op.nodes[cur].p); };
$("next").onclick = () => { go(op.nodes[cur].k[0]); };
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
  const sections = [...new Set(data.map((o) => o.section))]; // file order sets section order
  $("list").innerHTML = sections.map((sec) => `<h2>${sec}</h2><ul>` + data.filter((o) => o.section === sec).map((o) => {
    const lines = o.nodes.filter((n) => !n.k.length).length;
    return `<li><button data-id="${o.id}">${o.title}<small>${lines} lines</small></button></li>`;
  }).join("") + "</ul>").join("");
  if (location.hash.length > 1) open(location.hash.slice(1));
});
