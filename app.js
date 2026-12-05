// Aurora · C5S1 locker. Pulls every BR cosmetic from fortnite-api.com, keeps C1 S1 (1) → C5 S1 (28).
const API = window.AURORA_API || "https://fortnite-api.com/v2/cosmetics/br?language=en";
const MAX_SEASON = 28;
const PAGE = 60;
const CACHE_KEY = "aurora-locker-v7";
const CACHE_HOURS = 24;

const SEASONS = [
  [1,1,"1","Season 1"],[2,1,"2","Medieval"],[3,1,"3","Space"],[4,1,"4","Superheroes"],[5,1,"5","Worlds Collide"],
  [6,1,"6","Darkness Rises"],[7,1,"7","You Better Watch Out"],[8,1,"8","X Marks the Spot"],[9,1,"9","The Future Is Yours"],[10,1,"X","Out of Time"],
  [11,2,"1","New World"],[12,2,"2","Top Secret"],[13,2,"3","Splash Down"],[14,2,"4","Nexus War"],[15,2,"5","Zero Point"],
  [16,2,"6","Primal"],[17,2,"7","Invasion"],[18,2,"8","Cubed"],[19,3,"1","Flipped"],[20,3,"2","Resistance"],
  [21,3,"3","Vibin'"],[22,3,"4","Paradise"],[23,4,"1","Chapter 4"],[24,4,"2","MEGA"],[25,4,"3","WILDS"],
  [26,4,"4","Last Resort"],[27,4,"OG","Fortnite OG"],[28,5,"1","Underground"],
].map(([n, ch, s, theme]) => ({ n, ch, s, theme }));
const label = (n) => { const x = SEASONS[n - 1]; return x ? `C${x.ch} S${x.s}` : "?"; };

const RARITY = {
  common: ["Common", "oklch(0.62 0.01 260)", "oklch(0.38 0.01 260)"],
  uncommon: ["Uncommon", "oklch(0.74 0.18 138)", "oklch(0.42 0.13 145)"],
  rare: ["Rare", "oklch(0.7 0.15 230)", "oklch(0.4 0.14 255)"],
  epic: ["Epic", "oklch(0.66 0.22 310)", "oklch(0.36 0.17 300)"],
  legendary: ["Legendary", "oklch(0.78 0.16 60)", "oklch(0.5 0.16 40)"],
  mythic: ["Mythic", "oklch(0.86 0.15 92)", "oklch(0.55 0.13 80)"],
  exotic: ["Exotic", "oklch(0.8 0.14 200)", "oklch(0.5 0.12 210)"],
  marvel: ["Marvel", "oklch(0.62 0.22 27)", "oklch(0.34 0.14 22)"],
  dc: ["DC", "oklch(0.58 0.16 255)", "oklch(0.28 0.1 262)"],
  starwars: ["Star Wars", "oklch(0.42 0.03 260)", "oklch(0.16 0.01 260)"],
  icon: ["Icon Series", "oklch(0.74 0.12 200)", "oklch(0.42 0.09 215)"],
  gaming: ["Gaming Legends", "oklch(0.55 0.17 285)", "oklch(0.26 0.11 285)"],
  shadow: ["Shadow", "oklch(0.45 0.04 300)", "oklch(0.18 0.02 300)"],
  frozen: ["Frozen", "oklch(0.88 0.07 215)", "oklch(0.6 0.1 230)"],
  lava: ["Lava", "oklch(0.7 0.18 45)", "oklch(0.38 0.14 30)"],
  slurp: ["Slurp", "oklch(0.8 0.14 185)", "oklch(0.48 0.11 200)"],
  dark: ["Dark", "oklch(0.5 0.2 330)", "oklch(0.22 0.09 300)"],
};
const SERIES = [["marvel","marvel"],["dc series","dc"],["star wars","starwars"],["icon","icon"],["gaming legends","gaming"],["shadow","shadow"],["frozen","frozen"],["lava","lava"],["slurp","slurp"],["dark","dark"]];
const TYPES = [["all","All"],["outfit","Outfits"],["backpack","Back Blings"],["pickaxe","Pickaxes"],["glider","Gliders"],["emote","Emotes"],["wrap","Wraps"],["contrail","Contrails"],["other","Other"]];
const KNOWN = new Set(TYPES.map((t) => t[0]));
const GLYPH = { outfit: "👕", backpack: "🎒", pickaxe: "⛏", glider: "🪂", emote: "💃", wrap: "🎨", contrail: "✨", other: "📦" };

const POIS = ["Grand Glacier","Lavish Lair","Snooty Steppes","Ruined Reels","Hazy Hillside","Fencing Fields","Pleasant Piazza","Lonely Labs","Reckless Railways","Classy Courts","Ritzy Riviera","Brutal Boxcars","Grim Gate"];
const LOOT = ["Hammer Pump Shotgun","Frenzy Auto Shotgun","Nemesis AR","Warforged Assault Rifle","Striker AR","Hyper SMG","Thunder Burst SMG","Hand Cannon","Reaper Sniper Rifle"];

const state = { items: [], season: null, type: "all", q: "", shown: PAGE };
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function normalize(json) {
  const list = Array.isArray(json?.data) ? json.data : Array.isArray(json?.data?.br) ? json.data.br : [];
  const out = [];
  const seen = new Set();
  for (const it of list) {
    if (!it?.id || !it?.name || seen.has(it.id)) continue;
    const intro = it.introduction || {};
    // Fortnite-API may return chapter as "Chapter 2" rather than the number 2.
    // Extract the numeric token so Number("Chapter 2") cannot silently become NaN.
    const chapterText = String(intro.chapter ?? "");
    const chapterMatch = chapterText.match(/\d+/);
    const chapter = chapterMatch ? Number(chapterMatch[0]) : Number(intro.chapter);
    const seasonText = String(intro.season ?? "").trim().toUpperCase().replace(/^SEASON\s+/i, "");
    // Chapter + season are the authoritative Fortnite-API fields. Do not let
    // backendValue override them: that was mixing cosmetics between eras.
    let season = SEASONS.find((entry) =>
      entry.ch === chapter && String(entry.s).toUpperCase() === seasonText
    )?.n;
    // backendValue is an internal API marker, not a safe chapter/season substitute.
    if (!season) continue;
    seen.add(it.id);
    const images = it.images || {};
    const sr = String(it.series?.value || "").toLowerCase();
    const series = SERIES.find(([k]) => sr.includes(k))?.[1];
    const t = String(it.type?.value || it.type?.backendValue || "").toLowerCase();
    const imageUrl = (value) => typeof value === "string" ? value : (typeof value?.url === "string" ? value.url : "");
    const imageCandidates = [
      images.icon, images.smallIcon, images.featured, images.large,
      images.small, images.background, images.coverart, images.other
    ].map(imageUrl).filter((url, index, all) => url.startsWith("https://") && all.indexOf(url) === index);
    out.push({
      id: it.id, name: it.name.trim(), season,
      type: KNOWN.has(t) ? t : "other", typeLabel: it.type?.displayValue || it.type?.value || t,
      rarity: series || String(it.rarity?.value || "common").toLowerCase(),
      img: imageCandidates[0] || "",
      imageFallbacks: imageCandidates.slice(1),
      big: imageUrl(images.featured) || imageUrl(images.large) || imageUrl(images.icon) || imageCandidates[0] || "",
      desc: it.description || "", set: it.set?.text || "",
    });
  }
  return out;
}

async function load() {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    if (c && Date.now() - c.at < CACHE_HOURS * 3600e3 && c.items?.length) return c.items;
  } catch {}
  const res = await fetch(API);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const items = normalize(await res.json());
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), items })); } catch {}
  return items;
}

function renderRail() {
  const counts = {};
  for (const it of state.items) if (state.type === "all" || it.type === state.type) counts[it.season] = (counts[it.season] || 0) + 1;
  const max = Math.max(1, ...Object.values(counts));
  $("#rail").innerHTML = [1,2,3,4,5].map((ch) => {
    const list = SEASONS.filter((s) => s.ch === ch);
    const bars = list.map((s) => {
      const c = counts[s.n] || 0; const on = state.season === s.n;
      return `<button class="bar ${on ? "on" : ""} ${s.n === 28 ? "live" : ""}" data-season="${s.n}" aria-pressed="${on}" title="C${s.ch} S${s.s} · ${esc(s.theme)} · ${c}" aria-label="Chapter ${s.ch} Season ${s.s}, ${esc(s.theme)}, ${c} cosmetics"><span style="height:${10 + (c / max) * 90}%"></span></button>`;
    }).join("");
    const nums = list.map((s) => `<span class="${state.season === s.n ? "on" : ""} ${s.n === 28 ? "live" : ""}">${s.s}</span>`).join("");
    return `<div class="chapter" style="flex:${Math.max(list.length, 2)}"><div class="bars">${bars}</div><div class="nums">${nums}</div><div class="ch-label">Ch. ${ch}</div></div>`;
  }).join("");
}

function filtered() {
  const q = state.q.trim().toLowerCase();
  return state.items
    .filter((it) => (!state.season || it.season <= state.season) && (state.type === "all" || it.type === state.type) && (!q || it.name.toLowerCase().includes(q)))
    .sort((a, b) => b.season - a.season || a.name.localeCompare(b.name));
}

function card(it, i) {
  const r = RARITY[it.rarity] || RARITY.common;
  const img = it.img ? `<img src="${esc(it.img)}" data-fallbacks="${esc(JSON.stringify(it.imageFallbacks || []))}" alt="${esc(it.name)}" loading="lazy" decoding="async">` : `<span class="image-missing" role="img" aria-label="No official artwork available">Artwork unavailable</span>`;
  return `<button class="card" data-i="${i}" style="background:radial-gradient(120% 90% at 50% 25%, ${r[1]}, ${r[2]});box-shadow:inset 0 0 0 2px ${r[1]}">
    <span class="ph" aria-hidden="true">${GLYPH[it.type] || "📦"}</span>${img}
    <span class="season">${label(it.season)}</span>
    <span class="label"><span class="name">${esc(it.name)}</span><span class="rar" style="display:block;color:${r[1]}">${r[0]}${it.type === "other" ? ` · ${esc(it.typeLabel)}` : ""}</span></span>
  </button>`;
}

let current = [];
function updateOutfitStat() {
  const selected = state.season
    ? state.items.filter((item) => item.season <= state.season && item.type === "outfit").length
    : state.items.filter((item) => item.type === "outfit").length;
  const stat = $("#stat-outfits");
  if (stat) stat.textContent = selected.toLocaleString();
  const statLabel = $("#stat-outfits-label");
  if (statLabel) statLabel.textContent = state.season ? `Outfits through ${label(state.season)}` : "Outfits in catalogue";
}
function renderGrid() {
  current = filtered();
  const sel = state.season ? SEASONS[state.season - 1] : null;
  $("#locker-sub").innerHTML = sel ? `Chapter ${sel.ch} Season ${sel.s}: <b>${esc(sel.theme)}</b>` : "28 seasons. Tap a bar to jump in.";
  $("#count").innerHTML = `<b>${current.length.toLocaleString()}</b> cosmetics${sel ? ` from C1 S1 through ${label(sel.n)}` : " · C1 S1 → C5 S1"}`;
  updateOutfitStat();
  $("#clear").hidden = !(state.season || state.type !== "all" || state.q);
  $("#grid").innerHTML = current.length
    ? current.slice(0, state.shown).map(card).join("")
    : `<div class="empty"><strong>Empty slot</strong>Nothing matches. Try another filter.</div>`;
  const left = current.length - state.shown;
  $("#more").hidden = left <= 0;
  $("#more").textContent = `Show more (${left.toLocaleString()} left)`;
}

const ERA_ART = {
  // Original Fortnite season promotional/key art, hosted by the publications that originally featured it.
  c5s1: "https://staticg.sportskeeda.com/editor/2023/12/69f93-17015956221099-1920.jpg",
  c2s2: "https://static.standard.co.uk/s3fs-public/thumbnails/image/2020/02/21/08/fortnite-season2-key-art-epic-games.jpg?auto=webp&quality=75&width=1200",
  c1s4: "https://img.phonandroid.com/2018/04/fortnite-saison-4.jpg",
  c2s1: "https://cdn2.unrealengine.com/Fortnite/chapter2/IT_11BR_KeyArt_Social-1920x1080-d43b0aed09e774c18f8e97669d11c29f46a84a20.jpg",
  c3s1: "https://xboxwire.thesourcemediaassets.com/sites/2/2021/12/KeyArt.jpg"
};
const LOCKER_ERA_BY_SEASON = { 28:"c5s1", 12:"c2s2", 4:"c1s4", 11:"c2s1", 19:"c3s1" };
function syncLockerEra() {
  const key = state.season ? LOCKER_ERA_BY_SEASON[state.season] : null;
  if (key) document.body.dataset.era = key;
  const active = key || document.body.dataset.era || "c5s1";
  document.querySelectorAll("[data-select-era]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.selectEra === active)));
  const art = $("#locker-era-image");
  const profile = ERA_PROFILES[active];
  const artUrl = ERA_ART[active];
  if (art) {
    art.onerror = () => { art.hidden = true; art.parentElement?.classList.add("art-unavailable"); };
    art.onload = () => { art.hidden = false; art.parentElement?.classList.remove("art-unavailable"); };
    if (artUrl && art.getAttribute("src") !== artUrl) art.src = artUrl;
    art.alt = profile ? profile.chapter + " " + profile.season + " original season promotional artwork" : "Fortnite season promotional artwork";
  }
  const caption = $("#locker-era-caption");
  if (caption && profile) caption.textContent = profile.chapter + " " + profile.season + " · " + profile.theme;
}
function render() { syncLockerEra(); renderRail(); renderGrid(); }

function openDetail(it) {
  const r = RARITY[it.rarity] || RARITY.common;
  const s = SEASONS[it.season - 1];
  $("#detail-art").style.background = `radial-gradient(120% 90% at 50% 25%, ${r[1]}, ${r[2]})`;
  const detailImages = [it.big, it.img, ...(it.imageFallbacks || [])].filter((url, index, all) => url && all.indexOf(url) === index);
  $("#detail-art").innerHTML = detailImages.length ? `<img src="${esc(detailImages[0])}" data-fallbacks="${esc(JSON.stringify(detailImages.slice(1)))}" alt="${esc(it.name)}">` : `<span class="image-missing">Official artwork unavailable</span>`;
  $("#detail-season").textContent = `Introduced in Chapter ${s.ch}, Season ${s.s} · ${s.theme}`;
  $("#detail-name").textContent = it.name;
  $("#detail-rarity").textContent = `${r[0]} ${it.typeLabel}`;
  $("#detail-rarity").style.color = r[1];
  $("#detail-desc").textContent = it.desc;
  $("#detail-set").textContent = it.set;
  $("#detail").showModal();
}

let toastT;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600); }

function snow() {
  const box = document.querySelector(".snow"); let html = "";
  for (let i = 0; i < 36; i++) {
    const r = () => Math.random();
    const size = 1.5 + r() * 3;
    html += `<i style="left:${r() * 100}%;top:${r() * 70}%;width:${size}px;height:${size}px;animation-duration:${14 + r() * 18}s;animation-delay:${-r() * 30}s;--dx:${(r() - .5) * 120}px;--o:${.25 + r() * .5}"></i>`;
  }
  box.innerHTML = html;
}

function init() {
  snow();
  $("#pois").innerHTML = POIS.map((p) => `<li class="${p === "Grand Glacier" ? "hot" : ""}">${p}</li>`).join("");
  $("#loot").innerHTML = LOOT.map((w) => `<li>${w}</li>`).join("");
  $("#types").innerHTML = TYPES.map(([k, l]) => `<button data-type="${k}" aria-pressed="${k === "all"}">${l}</button>`).join("");
  $("#grid").innerHTML = Array.from({ length: 12 }, () => `<div class="skel"></div>`).join("");

  $("#rail").addEventListener("click", (e) => {
    const b = e.target.closest("[data-season]");
    if (!b) return;
    const n = Number(b.dataset.season);
    const eraKey = Object.entries({ c5s1:28, c2s2:12, c1s4:4, c2s1:11, c3s1:19 }).find(([, season]) => season === n)?.[0];
    if (eraKey) { selectEra(eraKey); return; }
    state.season = state.season === n ? null : n;
    state.shown = PAGE;
    render();
  });
  $("#types").addEventListener("click", (e) => { const b = e.target.closest("[data-type]"); if (!b) return; state.type = b.dataset.type; state.shown = PAGE; document.querySelectorAll("#types button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); render(); });
  let qt; $("#q").addEventListener("input", (e) => { clearTimeout(qt); qt = setTimeout(() => { state.q = e.target.value; state.shown = PAGE; renderGrid(); }, 120); });
  $("#clear").addEventListener("click", () => {
    state.season = null;
    state.type = "all";
    state.q = "";
    $("#q").value = "";
    document.querySelectorAll("#types button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.type === "all")));
    state.shown = PAGE;
    render();
  });
  $("#more").addEventListener("click", () => { state.shown += PAGE * 2; renderGrid(); });
  $("#grid").addEventListener("click", (e) => { const c = e.target.closest(".card"); if (c) openDetail(current[Number(c.dataset.i)]); });
  $("#grid").addEventListener("error", (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || !image.closest(".card")) return;
    let fallbacks = [];
    try { fallbacks = JSON.parse(image.dataset.fallbacks || "[]"); } catch {}
    const next = fallbacks.shift();
    image.dataset.fallbacks = JSON.stringify(fallbacks);
    if (next) image.src = next;
    else { image.removeAttribute("src"); image.classList.add("broken"); image.alt = "Official artwork unavailable"; image.closest(".card")?.classList.add("no-art"); }
  }, true);
  $("#detail-art").addEventListener("error", (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) return;
    let fallbacks = [];
    try { fallbacks = JSON.parse(image.dataset.fallbacks || "[]"); } catch {}
    const next = fallbacks.shift();
    image.dataset.fallbacks = JSON.stringify(fallbacks);
    if (next) image.src = next;
    else { image.removeAttribute("src"); image.classList.add("broken"); image.alt = "Official artwork unavailable"; }
  }, true);
    $("#detail-close").addEventListener("click", () => $("#detail").close());
  $("#detail").addEventListener("click", (e) => { if (e.target === $("#detail")) $("#detail").close(); });
  document.querySelectorAll("[data-toast]").forEach((b) => b.addEventListener("click", () => toast(b.dataset.toast)));

  load().then((items) => {
    state.items = items;
    updateOutfitStat();
    render();
  }).catch(() => {
    $("#count").textContent = "Couldn't reach fortnite-api.com. Refresh to try again.";
    $("#grid").innerHTML = `<div class="empty"><strong>Locker offline</strong>The cosmetics server didn't answer.</div>`;
    $("#stat-outfits").textContent = "–";
    const statLabel = $("#stat-outfits-label");
    if (statLabel) statLabel.textContent = "Outfits unavailable";
  });
}
init();


// Featured era switcher: selecting a card changes the whole page palette and hero copy.
const ERA_PROFILES = {
  c5s1: { chapter:"Chapter 5",season:"Season 1",theme:"Underground",kicker:"THE BIG BANG IS OVER. WELCOME UNDERGROUND.",date:"Dec 3, 2023",build:"28.00",lead:"The Society controls the island. Track down medallions, explore the Underground and revisit Chapter 5 Season 1.",island:"Icy peaks, Society strongholds and Underground landmarks define this island.",loot:"Mod benches, medallions and the Chapter 5 Season 1 arsenal.",pois:["Grand Glacier","Lavish Lair","Snooty Steppes","Ruined Reels","Hazy Hillside","Fencing Fields"],lootItems:["Hammer Pump Shotgun","Frenzy Auto Shotgun","Nemesis AR","Warforged Assault Rifle","Reaper Sniper Rifle"]},
  c2s2: { chapter:"Chapter 2",season:"Season 2",theme:"Top Secret",kicker:"THE AGENCY IS WATCHING.",date:"Feb 20, 2020",build:"12.00",lead:"Choose your side. Go undercover with rival agents, secret bases and The Agency at the heart of the island.",island:"Spy bases, hidden passages, the Yacht, the Grotto and The Agency.",loot:"Disguise booths, faction tech and the memorable spy-season arsenal.",pois:["The Agency","The Shark","The Yacht","The Grotto","The Rig","Eye Land"],lootItems:["Skye's Assault Rifle","Grappler","Boom Bow","Heavy Sniper Rifle","Suppressed Assault Rifle"]},
  c1s4: { chapter:"Chapter 1",season:"Season 4",theme:"Superheroes",kicker:"WHEN WORLDS COLLIDE.",date:"May 1, 2018",build:"4.00",lead:"A meteor strikes and the island becomes a blockbuster. Explore superhero hideouts, film sets and the Visitor mystery.",island:"Dusty Divot, Risky Reels, superhero hideouts and the meteor crater.",loot:"A season shaped by the meteor, blockbuster sets and superhero gear.",pois:["Dusty Divot","Risky Reels","Tilted Towers","Snobby Shores","Greasy Grove","Moisty Mire"],lootItems:["Hop Rocks","Hunting Rifle","Thermal Scoped AR","LMG","Drum Gun"]},
  c2s1: { chapter:"Chapter 2",season:"Season 1",theme:"New World",kicker:"A NEW WORLD. A NEW CHAPTER.",date:"Oct 15, 2019",build:"11.00",lead:"After the black hole, a brand-new island arrives. Swim, fish, ride boats and discover a fresh Battle Royale world.",island:"A fresh island with rivers, named locations, fishing spots and boat routes.",loot:"Fishing, swimming and a new island sandbox define this era.",pois:["Frenzy Farm","Sweaty Sands","Slurpy Swamp","Misty Meadows","Lazy Lake","Steamy Stacks"],lootItems:["Fishing Rod","Harpoon Gun","Bandage Bazooka","Pump Shotgun","Rocket Launcher"]},
  c3s1: { chapter:"Chapter 3",season:"Season 1",theme:"Flipped",kicker:"A NEW ISLAND. A FLIPPED WORLD.",date:"Dec 5, 2021",build:"19.00",lead:"The island flips to reveal a new world. Explore snowy peaks, the Daily Bugle and the first days of Chapter 3.",island:"A flipped island with snowy peaks, the Daily Bugle and new biomes.",loot:"Web-Shooters, sliding and the Chapter 3 launch-era arsenal.",pois:["The Daily Bugle","Logjam Lumberyard","Sleepy Sound","Coney Crossroads","Greasy Grove","Sanctuary"],lootItems:["MK-Seven Assault Rifle","Stinger SMG","Spider-Man's Web Shooters","Striker Pump Shotgun","Hunter Bolt-Action Sniper"]}
};
function selectEra(key) {
  const era = ERA_PROFILES[key]; if (!era) return;
  document.body.dataset.era = key;
  state.season = ({ c5s1:28, c2s2:12, c1s4:4, c2s1:11, c3s1:19 })[key] || null;
  state.type = "all";
  state.q = "";
  state.shown = PAGE;
  const search = $("#q"); if (search) search.value = "";
  document.querySelectorAll("#types button").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.type === "all")));
  document.querySelectorAll("[data-select-era]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.selectEra === key)));
  $("#hero-kicker").textContent = era.kicker;
  $("#hero-title").innerHTML = era.chapter + '<br><span class="ice">' + era.season + '</span>';
  $("#hero-lead").textContent = era.lead;
  $("#build-label").textContent = "BUILD // RELEASE-" + era.build;
  const brandBuild = $("#brand-build-label");
  if (brandBuild) brandBuild.textContent = era.build;
  document.title = "Aurora · " + era.chapter + " " + era.season + " · " + era.theme;
  $("#dossier-season").textContent = era.theme;
  $("#dossier-date").textContent = era.date;
  $("#island-description").textContent = era.island;
  $("#loot-description").textContent = era.loot;
  $("#pois").innerHTML = era.pois.map((p,i) => '<li class="' + (i===0 ? "hot" : "") + '">' + esc(p) + '</li>').join("");
  $("#loot").innerHTML = era.lootItems.map((w) => "<li>" + esc(w) + "</li>").join("");
  syncLockerEra();
  renderRail();
  renderGrid();
  try { localStorage.setItem("aurora-selected-era", key); } catch {}
}
const ERA_TRAILERS = {
  c5s1: "https://www.youtube.com/results?search_query=Fortnite+Chapter+5+Season+1+Underground+official+trailer+Fortnite",
  c2s2: "https://www.youtube.com/watch?v=JgPXMxW7zJk",
  c1s4: "https://www.youtube.com/results?search_query=Fortnite+Chapter+1+Season+4+official+trailer",
  c2s1: "https://www.youtube.com/watch?v=3KgmY5NrEzU",
  c3s1: "https://www.youtube.com/results?search_query=Fortnite+Chapter+3+Season+1+official+trailer"
};
function showEraIntro(key) {
  const era = ERA_PROFILES[key]; if (!era) return;
  const dialog = $("#era-intro");
  $("#era-intro-kicker").textContent = "CHAPTER " + era.chapter.replace("Chapter ","") + " · " + era.theme.toUpperCase();
  $("#era-intro-title").textContent = era.chapter + " " + era.season;
  $("#era-intro-description").textContent = era.lead + " " + era.island;
  $("#era-intro-art").style.backgroundImage = "linear-gradient(0deg,rgba(4,9,20,.12),rgba(4,9,20,.12)),url('" + ERA_ART[key] + "')";
  const trailer = $("#era-trailer");
  trailer.href = ERA_TRAILERS[key];
  trailer.setAttribute("aria-label", "Watch or find the " + era.chapter + " " + era.season + " trailer on YouTube");
  $("#trailer-note").textContent = key === "c2s2" || key === "c2s1"
    ? "Official season trailer link · Opens YouTube in a new tab. Watching is optional."
    : "Find the season trailer on YouTube · Watching is optional.";
  $("#era-enter").onclick = () => { dialog.close(); selectEra(key); document.querySelector("#top").scrollIntoView({behavior:"smooth"}); };
  if (!dialog.open) dialog.showModal();
}
document.querySelector(".era-grid")?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-select-era]");
  if (button) showEraIntro(button.dataset.selectEra);
});
$("#era-intro-close")?.addEventListener("click", () => $("#era-intro").close());
try { if (localStorage.getItem("aurora-welcome-seen") !== "1") $("#welcome-screen").showModal(); } catch { $("#welcome-screen").showModal(); }
$("#welcome-enter")?.addEventListener("click", () => {
  $("#welcome-screen").close();
  try { localStorage.setItem("aurora-welcome-seen", "1"); } catch {}
  document.querySelector("#eras").scrollIntoView({behavior:"smooth"});
});
try { selectEra(localStorage.getItem("aurora-selected-era") || "c5s1"); } catch { selectEra("c5s1"); }



// Aurora shared-account store checkout.
(() => {
 const AUTH="https://ssoyhvajztypwgwdjqee.supabase.co/functions/v1/aurora-auth";
 const STORE="https://ssoyhvajztypwgwdjqee.supabase.co/functions/v1/aurora-store";
 const $s=q=>document.querySelector(q); let mode="login",session=null,pendingEmail="";
 const say=(id,msg)=>{const el=$s(id);if(el)el.textContent=msg;};
 async function auth(route,body){const r=await fetch(AUTH+route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok||d.error)throw new Error(d.error||"Account request failed.");return d;}
 async function catalog(){const r=await fetch(STORE);const d=await r.json();if(!r.ok)throw new Error(d.error||"Catalog unavailable.");const sel=$s("#store-price");sel.innerHTML="";for(const p of d.products||[])for(const x of (d.prices||[]).filter(v=>v.product_id===p.id)){const o=document.createElement("option");o.value=x.id;o.textContent=p.name+" · "+(x.duration_days>=36500?"Lifetime":x.duration_days+" days")+" · "+Number(x.amount).toFixed(2)+" "+x.currency;sel.append(o);}if(!sel.options.length)throw new Error("No active products are available.");}
 function signed(user){session=user;$s("#store-account").hidden=!!user;$s("#store-checkout").hidden=!user;if(user){$s("#store-user-email").textContent=user.user?.email||user.email||"Aurora account";catalog().catch(e=>say("#store-order-status",e.message));}}
 document.querySelectorAll("[data-auth-mode]").forEach(b=>b.addEventListener("click",()=>{mode=b.dataset.authMode;document.querySelectorAll("[data-auth-mode]").forEach(x=>x.classList.toggle("active",x===b));$s("#store-name-wrap").hidden=mode!=="register";$s("#store-auth-submit").textContent=mode==="register"?"Create account":"Log in";$s("#store-password").autocomplete=mode==="register"?"new-password":"current-password";}));
 $s("#store-auth-form").addEventListener("submit",async e=>{e.preventDefault();const b=$s("#store-auth-submit");b.disabled=true;try{const p={email:$s("#store-email").value.trim(),password:$s("#store-password").value};if(mode==="register")p.displayName=$s("#store-name").value.trim();const d=await auth(mode==="register"?"/v1/register":"/v1/login",p);pendingEmail=p.email;$s("#store-password").value="";if(d.verificationRequired){$s("#store-verify-wrap").hidden=false;say("#store-auth-status","Check your email for the 6-digit Aurora verification code.");}else{const s={token:d.token,refreshToken:d.refreshToken,user:d.user};localStorage.setItem("aurora-store-session",JSON.stringify(s));signed(s);}}catch(err){say("#store-auth-status",err.message);}finally{b.disabled=false;}});
 $s("#store-verify-submit").addEventListener("click",async()=>{try{const d=await auth("/v1/verify-email",{email:pendingEmail,token:$s("#store-verify-code").value.trim()});const s={token:d.token,refreshToken:d.refreshToken,user:d.user};localStorage.setItem("aurora-store-session",JSON.stringify(s));signed(s);$s("#store-verify-wrap").hidden=true;}catch(err){say("#store-auth-status",err.message);}});
 $s("#store-logout").addEventListener("click",async()=>{try{if(session?.token)await fetch(AUTH+"/v1/logout",{method:"POST",headers:{Authorization:"Bearer "+session.token,"Content-Type":"application/json"},body:"{}"});}catch{}localStorage.removeItem("aurora-store-session");signed(null);});
 $s("#store-order-form").addEventListener("submit",async e=>{e.preventDefault();if(!session?.token)return say("#store-order-status","Please log in first.");const b=$s("#store-order-submit");b.disabled=true;b.textContent="Submitting…";try{const r=await fetch(STORE,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.token},body:JSON.stringify({price_id:$s("#store-price").value,brand:$s("#store-brand").value,reference:$s("#store-reference").value.trim(),proof_url:$s("#store-proof").value.trim()})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Checkout failed.");$s("#store-reference").value="";$s("#store-proof").value="";say("#store-order-status",d.message+" Order ID: "+d.order.id);}catch(err){say("#store-order-status",err.message);}finally{b.disabled=false;b.textContent="Submit order for review";}});
 try{const s=JSON.parse(localStorage.getItem("aurora-store-session")||"null");if(s?.token)signed(s);}catch{}
})();
