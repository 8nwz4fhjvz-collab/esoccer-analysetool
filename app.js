/* eSoccer-Analysetool – statische Seite, lädt data.json (alle 2 Min. + beim Öffnen/Zurückkehren). */
"use strict";
(function () {
  var DATA = null, LOADED_AT = 0, LOAD_ERR = "", LOADING = false;
  var SRC_NAME = { esportsbattle: "esportsbattle", valkyrie: "Valkyrie Cup", valhalla: "Valhalla Cup" };
  var SRCS = ["esportsbattle", "valkyrie", "valhalla"];
  var KIND = { ft: "Gesamt", ht: "HZ", tt: "Team" };
  var AREAS = ["heute", "rank", "abfrage", "spiele", "mehr"];
  var AREA_LABEL = { heute: "Nächste", rank: "Ranking", abfrage: "Abfrage", spiele: "Spiele", mehr: "Mehr" };
  var SNAP_WARN_MIN = 20, LEAGUE_WARN_MIN = 120, RELOAD_MS = 120000;
  var DEF = { area: "heute", lg: "alle", ou: "alle", onlyGreen: false, showOm: false, showSel: false, showNo: false,
    rLg: "valhalla", rMk: "ht:1", rSide: "over", rSort: "base", rMinN: "15", rQ: "", rToday: false, rN: "40",
    qLg: "valhalla", qA: "", qB: "", qS: "", bG: "Liga", openTage: false, showNoq: false, openStatus: false, openFilter: false, openLast: false, tw: "next", openRules: false, hideLive: false,
    gTw: "all", gLg: "alle", gHide: false, gQ: "", gSort: "start", gMin: "0", gMk: "alle", gSide: "alle", gOpen: false, openGF: false };
  var S = {};
  try { S = JSON.parse(localStorage.getItem("esoccer-ui") || "{}") || {}; } catch (e) { S = {}; }
  Object.keys(DEF).forEach(function (k) { if (!(k in S) || typeof S[k] !== typeof DEF[k]) S[k] = DEF[k]; });
  if (AREAS.indexOf(S.area) < 0) S.area = "heute";
  function save() { try { localStorage.setItem("esoccer-ui", JSON.stringify(S)); } catch (e) { /* privat-Modus */ } }
  if (["live", "soon", "next", "h4", "all"].indexOf(S.tw) < 0) S.tw = "next";

  /* ---------- Regeln (einstellbar, auf dem Gerät gespeichert; Standard = Chat-Regeln) ---------- */
  var ESE = window.ESE, RDEF = ESE.E_DEFAULTS, RULES = {}, RKEY = "esoccer-rules", CACHE = {}, PIDX = null;
  (function () { var r = {}; try { r = JSON.parse(localStorage.getItem(RKEY) || "{}") || {}; } catch (e) { r = {}; }
    Object.keys(RDEF).forEach(function (k) { var v = r[k]; RULES[k] = typeof v === typeof RDEF[k] && (typeof v !== "number" || isFinite(v)) ? v : RDEF[k]; }); })();
  function saveRules() { CACHE = {}; try { localStorage.setItem(RKEY, JSON.stringify(RULES)); } catch (e) { /* privat-Modus */ } }
  function rulesChanged() { return Object.keys(RDEF).some(function (k) { return RULES[k] !== RDEF[k]; }); }
  /* Regler: key, Beschriftung, min, max, Schritt, Faktor (Wert = Regler × Faktor), Format */
  var RSL = [
    ["minBP", "Basis mindestens", 40, 90, 1, 1, "pc"], ["minRP", "Letzte 8 mindestens", 0, 8, 1, 12.5, "k8"], ["minOdds", "Quote mindestens", 1, 2.5, 0.05, 1, "od"],
    ["minRN", "Letzte Duelle: mindestens n", 0, 8, 1, 1, "n"], ["minBN", "Basis: mindestens n (0 = aus)", 0, 40, 1, 1, "n"], ["min24", "24-h-Quote mindestens (0 = aus)", 0, 100, 5, 1, "pc"],
    ["teamBP", "Team-Tipp: Basis mindestens", 50, 100, 1, 1, "pc"], ["teamRP", "Team-Tipp: letzte 8 mindestens", 0, 8, 1, 12.5, "k8"],
    ["gN", "Grün: Basis-n mindestens", 5, 40, 1, 1, "n"], ["gRP", "Grün: letzte 8 mindestens", 0, 8, 1, 12.5, "k8"], ["gBP", "Grün: Basis mindestens (0 = aus)", 0, 90, 1, 1, "pc"]];
  var RTG = [["mFT", "Gesamt (FT)"], ["mHT", "Halbzeit (HZ)"], ["teamOn", "Team-Tipps"], ["sOver", "Über"], ["sUnder", "Unter"], ["counter", "Gegentrend-Warnung (rot)"]];
  function rFmt(f, v) { return f === "pc" ? D(v, 0) + " %" : f === "k8" ? D(v, 0) + " von 8 (" + D(v * 12.5, 1) + " %)" : f === "od" ? D(v, 2) : String(v); }
  function rulesPanel() {
    var ch = rulesChanged();
    var h = '<details data-det="openRules"' + (S.openRules ? " open" : "") + "><summary>Regeln" + (ch ? " (angepasst)" : "") + '</summary><div class="rules">' +
      small("Standard = Chat-Regeln. Änderungen gelten sofort für alle Karten und bleiben auf diesem Gerät gespeichert.") + '<div class="tgl">' +
      RTG.map(function (t) { return '<span class="tog ' + (RULES[t[0]] ? "on" : "") + '" role="switch" aria-checked="' + (RULES[t[0]] ? "true" : "false") + '" tabindex="0" data-rtog="' + t[0] + '"><i></i>' + esc(t[1]) + "</span>"; }).join("") + "</div>";
    RSL.forEach(function (r) { var v = RULES[r[0]] / r[5];
      h += '<div class="rng"><div class="rl"><span>' + esc(r[1]) + '</span><b data-rv="' + r[0] + '">' + esc(rFmt(r[6], v)) + '</b></div><input type="range" data-rng="' + r[0] + '" min="' + r[2] + '" max="' + r[3] + '" step="' + r[4] + '" value="' + v + '" aria-label="' + esc(r[1]) + '"></div>'; });
    return h + '<button type="button" class="btn rst" data-act="rreset"' + (ch ? "" : " disabled") + ">Zurücksetzen auf Standard</button></div></details>";
  }
  /* ---------- Zeit: laufende Spiele ---------- */
  var TW_LBL = { live: "Live", soon: "Jetzt gleich", next: "Demnächst", h4: "Nächste 4 Std.", all: "Alle" };
  function isLive(e) { var n = Date.now(); return e.t <= n && n < e.e; }
  function pairRow(e) {
    if (!PIDX) { PIDX = {}; SRCS.forEach(function (s) { ((DATA.pairs || {})[s] || []).forEach(function (p) { PIDX[s + "|" + p[0].toLowerCase() + "|" + p[1].toLowerCase()] = p; PIDX[s + "|" + p[1].toLowerCase() + "|" + p[0].toLowerCase()] = p; }); }); }
    return PIDX[e.src + "|" + e.h.toLowerCase() + "|" + e.a.toLowerCase()] || null;
  }
  /* Tipps/Weitere Linien/Gründe eines Spiels mit den eingestellten Regeln (zwischengespeichert) */
  function calc(e) {
    var c = CACHE[e.id];
    if (!c) {
      var ev = e;
      if (e.od === 0 && !(e.cd && e.cd.length) && e.t <= Date.now()) { /* läuft, kein Wettfeed mehr: Statistik-Empfehlung ohne Quote */
        var p = pairRow(e), cd = p ? ESE.statCd(e, p[5][0], DATA.ftl, DATA.htl) : [];
        ev = Object.assign({}, e, { cd: cd, od: 1, nr: cd.length });
      }
      c = CACHE[e.id] = ESE.computeEvent(ev, RULES);
    }
    return c;
  }

  /* ---------- Hilfen ---------- */
  function esc(s) { return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function D(x, d) { d = d === undefined ? 1 : d; return (typeof x === "number" && isFinite(x)) ? x.toFixed(d).replace(".", ",") : "–"; }
  function PC(x, d) { return x === null || x === undefined || !isFinite(x) ? "–" : D(x, d || 0) + " %"; }
  function EUR(x) { return (x > 0 ? "+" : x < 0 ? "−" : "") + D(Math.abs(x), 2) + " €"; }
  function hm(ts) { return String(ts).slice(11, 16); }
  function dm(ts) { ts = String(ts); return ts.slice(8, 10) + "." + ts.slice(5, 7) + ". " + ts.slice(11, 16); }
  function ageMin(t) { return Math.max(0, Math.round((Date.now() - t) / 60000)); }
  function ageTxt(m) { return m < 1 ? "gerade eben" : m < 60 ? m + " Min." : m < 1440 ? D(m / 60, 1) + " Std." : D(m / 1440, 1) + " Tage"; }
  function hit(v, side, line) { return side === "over" ? v > line : v < line; }
  function sideDe(s) { return s === "over" ? "Über" : "Unter"; }
  function lineDe(l) { return D(l, 1); }
  function selDe(sel) { return String(sel).replace(/Over/g, "Über").replace(/Under/g, "Unter").replace(/(\d)\.(\d)/g, "$1,$2"); }
  function berlinHM(t) { try { return new Date(t).toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } }
  function counterTrend(vals, side, line, baseMean, isFt) {
    var v = vals.filter(function (x) { return x >= 0; }), out = [];
    if (!v.length) return out;
    var last = v[v.length - 1], tol = isFt ? 1 : 0.75;
    if (side === "over" && last < line - 1) out.push("Letztes Spiel lief deutlich gegen den Tipp (" + last + " Tore)");
    if (side === "under" && last > line + 1) out.push("Letztes Spiel lief deutlich gegen den Tipp (" + last + " Tore)");
    if (v.length >= 3 && baseMean !== null) {
      var m3 = (v[v.length - 1] + v[v.length - 2] + v[v.length - 3]) / 3;
      if (side === "under" && m3 >= baseMean + tol) out.push("Tore steigen (letzte 3 über dem Schnitt), kein Unter");
      if (side === "over" && m3 <= baseMean - tol) out.push("Tore fallen (letzte 3 unter dem Schnitt), kein Über");
    }
    return out;
  }
  function NF() { return DATA.ftl.length; }
  function rate(w, ht, li, side) { var n = ht ? w[1] : w[0]; if (!n) return null; var c = ht ? w[4 + NF() + li] : w[4 + li]; return 100 * (side === "over" ? c : n - c) / n; }
  function nOf(w, ht) { return ht ? w[1] : w[0]; }
  function meanOf(w, ht) { var n = nOf(w, ht); return n ? (ht ? w[3] : w[2]) / n : null; }
  function l8(vals, line, side) { var v = vals.filter(function (x) { return x >= 0; }).slice(-8); return { k: v.filter(function (x) { return hit(x, side, line); }).length, n: v.length }; }
  function pairName(r) { return r[0] + " – " + r[1]; }
  function lc(a, b) { a = a.toLowerCase(); b = b.toLowerCase(); return a < b ? -1 : a > b ? 1 : 0; }

  /* ---------- Bausteine (HTML-Strings; alle Datenwerte über esc) ---------- */
  function pill(t, txt) { return '<span class="pill ' + t + '">' + esc(txt) + "</span>"; }
  function sec(h, cap, body) { return '<section class="sec">' + (h ? "<h2>" + esc(h) + "</h2>" : "") + (cap ? '<div class="cap">' + esc(cap) + "</div>" : "") + body + "</section>"; }
  function txt(s) { return '<div class="small">' + esc(s) + "</div>"; }
  function small(s, cls) { return '<div class="small ' + (cls || "") + '">' + esc(s) + "</div>"; }
  function callout(tone, s) { return '<div class="callout ' + tone + '">' + esc(s) + "</div>"; }
  function seg(key, opts, val) {
    return '<div class="seg" role="tablist">' + opts.map(function (o) { return '<button type="button" data-set="' + key + '" data-v="' + esc(o[0]) + '" class="' + (String(val) === String(o[0]) ? "on" : "") + '">' + esc(o[1]) + "</button>"; }).join("") + "</div>";
  }
  function tog(key, label) { return '<span class="tog ' + (S[key] ? "on" : "") + '" role="switch" aria-checked="' + (S[key] ? "true" : "false") + '" tabindex="0" data-tog="' + key + '"><i></i>' + esc(label) + "</span>"; }
  function selectF(key, label, opts, val, ph) {
    return '<div class="fld"><label>' + esc(label) + '</label><select data-sel="' + key + '">' + (opts.length ? "" : "<option>" + esc(ph || "–") + "</option>") +
      opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select></div>";
  }
  function inputF(key, label, ph, type) { return '<div class="fld"><label>' + esc(label) + '</label><input data-inp="' + key + '" id="inp-' + key + '" value="' + esc(S[key]) + '" placeholder="' + esc(ph || "") + '"' + (type === "number" ? ' inputmode="numeric" type="number"' : ' type="search" autocomplete="off" autocapitalize="off" spellcheck="false"') + "></div>"; }
  function table(cols, rows) {
    return '<div class="tw"><table><thead><tr>' + cols.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) { var rc = ""; r.forEach(function (c) { if (c && typeof c === "object" && c.row) rc = c.row; }); return "<tr" + (rc ? ' class="' + rc + '"' : "") + ">" + r.map(function (c) { if (c && typeof c === "object") return '<td class="' + (c.tone || "") + '">' + esc(c.text) + "</td>"; return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
  }
  function metrics(ms) { return '<div class="metrics">' + ms.map(function (m) { return '<div class="metric ' + (m.tone || "") + '"><b>' + esc(m.value) + "</b><span>" + esc(m.label) + (m.detail ? " · " + esc(m.detail) : "") + "</span></div>"; }).join("") + "</div>"; }
  function bullets(items) { return '<ul class="bl">' + items.map(function (i) { return "<li>" + esc(i) + "</li>"; }).join("") + "</ul>"; }
  function rateBar(items) {
    var col = ["var(--c0)", "var(--c1)", "var(--c2)"];
    return '<div class="rb">' + items.map(function (it, i) { var w = it.v === null || it.v === undefined ? 0 : Math.max(2, Math.min(100, it.v)); return '<div class="rbR"><span>' + esc(it.label) + '</span><div class="bar"><div style="width:' + w + "%;background:" + col[i % 3] + '"></div></div><span>' + esc(PC(it.v)) + "</span></div>"; }).join("") + "</div>";
  }
  function seq(label, vals, line, side, strong) {
    return '<div class="seq"><span class="lb' + (strong ? " s" : "") + '">' + esc(label) + "</span>" + vals.map(function (v, i) {
      var last = i === vals.length - 1, known = v >= 0, h = null;
      if (known && line !== undefined && line !== null) {
        if (side === "line") h = v > line ? true : v < line ? false : null;
        else if (side) h = hit(v, side, line);
      }
      return '<span class="v' + (h === null ? "" : h ? " h" : " m") + (last ? " l" : "") + '">' + (known ? v : "?") + "</span>";
    }).join("") + '<span class="an">alt → neu</span></div>';
  }
  function card(inner, cls) { return '<div class="card ' + (cls || "") + '">' + inner + "</div>"; }
  function lineChart(points) {
    if (points.length < 2) return "";
    var W = 640, H = 200, P = 30, vals = points.map(function (p) { return p.v; });
    var lo = Math.floor(Math.min(0, Math.min.apply(null, vals)) / 50 - 1) * 50, hi = Math.ceil(Math.max(0, Math.max.apply(null, vals)) / 50 + 1) * 50;
    function x(i) { return P + (W - 2 * P) * i / (points.length - 1); }
    function y(v) { return H - P - (H - 2 * P) * (v - lo) / (hi - lo || 1); }
    var path = points.map(function (p, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.v).toFixed(1); }).join(" ");
    var step = Math.max(1, Math.ceil(points.length / 6)), lbl = "";
    points.forEach(function (p, i) { if (i === 0 || i === points.length - 1 || i % step === 0) lbl += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(p.l) + "</text>"; });
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" width="100%" role="img" aria-label="Ergebnis kumuliert"><line x1="' + P + '" x2="' + (W - P) + '" y1="' + y(0) + '" y2="' + y(0) + '" stroke="#3a3a46" stroke-dasharray="4 4"/>' +
      '<text x="2" y="' + (y(hi) + 4) + '">' + hi + ' €</text><text x="2" y="' + (y(lo) + 4) + '">' + lo + ' €</text><text x="2" y="' + (y(0) + 4) + '">0</text>' +
      '<path d="' + path + '" fill="none" stroke="var(--c0)" stroke-width="2.5" stroke-linejoin="round"/>' + lbl + "</svg>";
  }

  /* ---------- Datenstand oben: eine farbige Zeile, Details zugeklappt ---------- */
  function statusBox() {
    if (!DATA) return '<div class="status"><div class="stLine ' + (LOAD_ERR ? "bad" : "") + '"><span class="dot"></span><span>' + esc(LOAD_ERR ? "Daten konnten nicht geladen werden (" + LOAD_ERR + ")" : "Lade Daten …") + "</span>" + (LOAD_ERR ? '<button class="btn" data-act="reload">↻</button>' : "") + "</div></div>";
    var snap = ageMin(DATA.genT), lvl = snap > 60 ? "bad" : snap > SNAP_WARN_MIN ? "warn" : "ok", warns = [];
    if (snap > SNAP_WARN_MIN) warns.push([snap > 60 ? "bad" : "warn", "Datenstand " + ageTxt(snap) + " alt – neue Spiele und Quoten fehlen evtl."]);
    DATA.leagues.forEach(function (l) { var a = ageMin(l.lastT); if (a > LEAGUE_WARN_MIN) { lvl = "bad"; warns.push(["bad", SRC_NAME[l.src] + ": neuestes Ergebnis " + ageTxt(a) + " alt"]); } });
    if (DATA.chk && DATA.chk.ok === false) { if (lvl === "ok") lvl = "warn"; warns.push(["warn", "Spielplan-Abgleich: " + ((DATA.chk.msgs || [])[0] || "Lücke gefunden")]); }
    if (LOAD_ERR) { if (lvl === "ok") lvl = "warn"; warns.push(["warn", "Letzter Abruf fehlgeschlagen: " + LOAD_ERR]); }
    var head = (lvl === "ok" ? "Daten aktuell" : lvl === "warn" ? "Teils veraltet" : "Veraltet") + " · " + hm(DATA.gen) + " MEZ · vor " + ageTxt(snap) + (LOADING ? " · lädt …" : "");
    var lgs = DATA.leagues.map(function (l) { var a = ageMin(l.lastT), c = a > LEAGUE_WARN_MIN ? "bad" : a > 60 ? "warn" : "ok"; return '<div class="lg ' + c + '">' + esc(SRC_NAME[l.src]) + "<b>" + esc(hm(l.last) + " · " + ageTxt(a)) + "</b>letztes Spiel</div>"; }).join("");
    var c = DATA.chk;
    var det = '<details class="stDet" data-det="openStatus"' + (S.openStatus ? " open" : "") + '><summary class="stLine ' + lvl + '"><span class="dot"></span><span class="stT">' + esc(head) + '</span><span class="more">Details</span><button class="btn" data-act="reload" aria-label="Neu laden">↻</button></summary><div class="lgs">' + lgs + "</div>" +
      small("Quoten " + (DATA.oddsT ? berlinHM(DATA.oddsT) + " Uhr" : "–") + " · Seite geladen " + berlinHM(LOADED_AT) + " Uhr · lädt alle 2 Min. neu. Alle Zeiten MEZ (Europe/Berlin).") +
      (c ? small("Spielplan-Abgleich: " + c.cards + " Spiele als Karte" + (c.noq ? ", " + c.noq + " weitere laut Spielplan noch ohne Quoten" : "") + " · " + (c.ok ? "vollständig" : "Lücke") + ((c.msgs || []).length ? " – " + c.msgs.join(" · ") : "")) : "") + "</details>";
    return '<div class="status">' + det + warns.map(function (w) { return '<div class="stWarn ' + w[0] + '">' + esc(w[1]) + "</div>"; }).join("") + "</div>";
  }

  /* ---------- Nächste ---------- */
  function statsLine(c) {
    return "Basis " + PC(c.bp) + " (n=" + (c.bn === null ? "–" : c.bn) + ") · letzte " + (c.rn === null ? 8 : c.rn) + ": " + (c.k8 === null ? "–" : c.k8 + "/" + c.rn) + " · 24 h " + (c.ln ? PC(c.lp) + " (" + c.ln + ")" : "–");
  }
  function tipBlock(e, c) {
    var isHt = c.k === "ht", name = (c.k === "tt" ? "Team " + c.tp + " " : KIND[c.k] + " ") + selDe(c.sel);
    var ampLbl = c.amp === "g" ? "stark" : c.amp === "y" ? "wackelig" : "auslassen";
    var vv = (c.vals || []).filter(function (x) { return x >= 0; }).slice(-3);
    var trend = c.bm !== null && c.bm !== undefined && vv.length >= 3 ? "Trend: letzte 3 Ø " + D((vv[0] + vv[1] + vv[2]) / 3, 1) + " vs. Basis Ø " + D(c.bm, 1) : "";
    var h = '<div class="tip"><div class="tipH"><span class="tipN">' + esc(name) + "</span>" + pill(c.amp, ampLbl) + '<span class="cap">' + esc(c.o === null ? "keine Quote" : "@" + D(c.o, 2) + " (Kontrolle)") + "</span></div>";
    h += small(statsLine(c) + (trend ? " · " + trend : ""));
    if (c.k === "tt") h += seq(c.tp, c.vals, c.l, c.s, true) + '<details class="mini"><summary>FT/HZ-Reihen</summary>' + seq("FT", e.f, null, null, false) + seq("HZ", e.hz, null, null, false) + "</details>";
    else h += (isHt ? seq("HZ", e.hz, c.l, c.s, true) : seq("FT", e.f, c.l, c.s, true)) + '<details class="mini"><summary>' + (isHt ? "FT-Reihe" : "HZ-Reihe") + "</summary>" + (isHt ? seq("FT", e.f, null, null, false) : seq("HZ", e.hz, null, null, false)) + "</details>";
    (c.red || []).forEach(function (w) { h += small("⚠️ " + w, "r"); });
    (c.yel || []).forEach(function (w) { h += small("Hinweis: " + w, "y"); });
    if (c.alt && c.alt.length) h += small("Weitere Linien: " + c.alt.map(selDe).join(" · "));
    return h + "</div>";
  }
  function omFit(o) { return S.ou === "alle" || o.sel.indexOf(S.ou === "over" ? "Over" : "Under") === 0; }
  function evHead(e, withLeague) {
    var now = Date.now(), live = e.t <= now, lv = e.lv ? (e.lv.s && e.lv.s.length >= 2 ? " · Stand " + e.lv.s[0] + ":" + e.lv.s[1] : "") + (e.lv.m ? " · " + e.lv.m : "") : "";
    var when = live ? "seit " + Math.max(0, Math.round((now - e.t) / 60000)) + " Min." + lv : "in " + Math.round((e.t - now) / 60000) + " Min.";
    return '<div class="meta">' + (live ? pill("live", "LIVE") + " " : "") + esc(hm(e.st) + " · " + when + (withLeague ? " · " + SRC_NAME[e.src] : "") + " · " + e.comp + " · n=" + e.n) + '</div><div class="title">' + esc(e.h + " – " + e.a) + "</div>";
  }
  function liveNote(e) {
    return small("Läuft schon: Tipp wie vor dem Spiel berechnet – die Quoten können sich inzwischen geändert haben." + (e.od === 0 ? " Kein Quoten-Feed mehr: Linien nur aus der Statistik, bitte Quote selbst prüfen." : ""), "y") + (e.od === 0 ? "" : small(bkTxt(e), "bk"));
  }
  function evCard(e, tips, o) {
    var h = evHead(e) + (e.t <= Date.now() ? liveNote(e) : "") + tips.map(function (c) { return tipBlock(e, c); }).join("");
    var om = (o.om || []).filter(omFit);
    if (om.length && S.showOm) h += small("Weggelassen: " + om.map(function (o) { return (o.k === "tt" ? "Team " + o.tp + " " : KIND[o.k] + " ") + selDe(o.sel) + " (" + o.why.join(", ") + ")"; }).join(" · "));
    return card(h);
  }
  function bkTxt(e) {
    var bk = e.bk || {};
    function f(x) { return x === null || x === undefined ? "–" : D(x, 2); }
    function one(a) { return D(a[0], 1) + " (Ü " + f(a[1]) + " / U " + f(a[2]) + ")"; }
    function part(k, lbl) { var r = bk[k]; if (!r || !r.length) return ""; return lbl + " " + one(r[0]) + (r.length > 1 ? " · weitere: " + r.slice(1).map(one).join(", ") : ""); }
    var t = [part("ft", "Gesamt"), part("ht", "HZ")].filter(Boolean);
    return "Buchmacher: " + (t.length ? t.join(" · ") : "keine Linie im Feed");
  }
  function noTipCard(e, why) {
    var h = evHead(e) + (e.od === 0 ? "" : small(bkTxt(e), "bk")) + (e.t <= Date.now() ? small("Läuft schon – Quoten können sich inzwischen geändert haben.", "y") : "") + small("Kein Tipp: " + why.map(selDe).join(" · "));
    h += e.f && e.f.length ? '<details class="mini"><summary>Torreihen</summary>' + seq("FT", e.f, null, null, false) + seq("HZ", e.hz, null, null, false) + "</details>" : small("Noch keine Duelle dieser Paarung in den Daten.");
    return card(h, "mute");
  }
  function heute() {
    var now = Date.now(), twl = TW_LBL[S.tw];
    var nLive = DATA.events.filter(isLive).length;
    var skipLive = S.hideLive && S.tw !== "live";
    var vis = DATA.events.filter(function (e) { return now < e.e && ESE.timeFits(S.tw, e.t, e.e, now) && (S.lg === "alle" || e.src === S.lg) && !(skipLive && isLive(e)); });
    function ouFit(s) { return S.ou === "alle" || s === S.ou; }
    function tipFit(c) { return ouFit(c.s) && (!S.onlyGreen || c.amp === "g"); }
    var rows = vis.map(function (e) { var o = calc(e); return { e: e, o: o, tips: o.tips.filter(tipFit) }; });
    var withTips = rows.filter(function (x) { return x.tips.length > 0 || (S.showOm && (x.o.om || []).some(omFit)); });
    var noTips = rows.filter(function (x) { return withTips.indexOf(x) < 0; });
    var all = [].concat.apply([], withTips.map(function (x) { return x.tips; }));
    var nG = all.filter(function (c) { return c.amp === "g"; }).length, nY = all.filter(function (c) { return c.amp === "y"; }).length, nR = all.filter(function (c) { return c.amp === "r"; }).length;
    var sideWort = S.ou === "over" ? "Über-Tipp" : S.ou === "under" ? "Unter-Tipp" : "Tipp";
    var b = DATA.bil, lr = b && b.lastRound ? b.lastRound : null;
    var weak = b ? b.l10[1] > 0 && b.l10[0] / b.l10[1] < 0.5 : false, lrWeak = lr ? lr[2] > 0 && lr[1] / lr[2] < 0.5 : false;
    var nFilt = (S.onlyGreen ? 1 : 0) + (S.showNo ? 1 : 0) + (S.showOm ? 1 : 0) + (S.showSel ? 1 : 0);
    var nTipGames = rows.filter(function (x) { return x.tips.length > 0; }).length, nTipLive = rows.filter(function (x) { return x.tips.length > 0 && isLive(x.e); }).length;
    var h = '<section class="sec tight">' + seg("tw", [["live", "Live" + (nLive ? " " + nLive : "")], ["soon", "Jetzt gleich"], ["next", "Demnächst"], ["h4", "Nächste 4 Std."], ["all", "Alle"]], S.tw) +
      seg("lg", [["alle", "Alle"], ["esportsbattle", "esportsbattle"], ["valkyrie", "Valkyrie"], ["valhalla", "Valhalla"]], S.lg) +
      seg("ou", [["alle", "Über + Unter"], ["over", "Nur Über"], ["under", "Nur Unter"]], S.ou) +
      '<div class="tgl quick">' + tog("hideLive", "Live-Spiele ausblenden") + "</div>" +
      '<details data-det="openFilter"' + (S.openFilter ? " open" : "") + "><summary>Filter" + (nFilt ? " (" + nFilt + " aktiv)" : "") + '</summary><div class="tgl">' +
      tog("onlyGreen", "Nur starke Tipps (grün)") + tog("showNo", "Spiele ohne Tipp zeigen") + tog("showOm", "Weggelassene Linien mit Grund") + tog("showSel", "Meine Auswahl anzeigen") + "</div></details>" + rulesPanel() + "</section>";
    h += '<div class="ovl">' + esc(all.length + " " + (all.length === 1 ? sideWort : sideWort + "s") + " · " + nTipGames + " Spiele" + (nTipLive ? " (" + nTipLive + " live)" : "")) + pill("g", String(nG)) + pill("y", String(nY)) + pill("r", String(nR)) + "</div>";
    if (S.hideLive && S.tw === "live") h += small("Im Fenster „Live“ bleiben laufende Spiele sichtbar. In den anderen Fenstern blendet der Schalter sie aus.");
    if (rulesChanged()) h += '<div class="stWarn warn">' + esc("Eigene Regeln aktiv – die Tipps weichen von den Chat-Regeln ab (zurücksetzen unter „Regeln“).") + "</div>";
    if (weak || lrWeak) h += '<div class="stWarn warn">' + esc("Die letzten Runden liefen schwach – Vorsicht oder Pause.") + "</div>";
    if (!withTips.length) h += small(S.tw === "live" && !nLive ? "Gerade läuft laut Spielplan kein Spiel." : "Gerade kein Spiel im Zeitfenster „" + twl + "“ mit einem " + sideWort + ", der die Regeln erfüllt" + (S.onlyGreen ? " (nur grün)" : "") + ".");
    else if (nG === 0) h += small("Kein Tipp ist richtig stark – die Runde kannst du auch auslassen.");
    SRCS.filter(function (s) { return S.lg === "alle" || S.lg === s; }).forEach(function (s) {
      var list = withTips.filter(function (x) { return x.e.src === s; });
      if (list.length) h += '<section class="sec tight"><h2>' + esc(SRC_NAME[s] + " (" + list.length + ")") + '</h2><div class="cards">' + list.map(function (x) { return evCard(x.e, x.tips, x.o); }).join("") + "</div></section>";
    });
    if (S.showNo) {
      if (noTips.length) h += sec("Ohne passenden " + sideWort + " (" + noTips.length + ")", "", '<div class="cards">' + noTips.map(function (x) {
        var e = x.e, why = x.o.tips.length ? ["Tipps passen nicht zum Filter (" + [S.onlyGreen ? "nur grün" : "", S.ou !== "alle" ? (S.ou === "over" ? "nur Über" : "nur Unter") : ""].filter(Boolean).join(", ") + ")"] : x.o.no.length ? x.o.no : e.od === 0 ? ["Noch keine Quoten im Feed"] : ["Keine Linie erfüllt die Regeln"];
        return noTipCard(e, why); }).join("") + "</div>");
      var noq = (DATA.noq || []).filter(function (r) { return r.t > now && ESE.timeFits(S.tw, r.t, r.t, now) && (S.lg === "alle" || r.src === S.lg); });
      if (noq.length) h += sec("Laut Spielplan, noch ohne Quoten (" + noq.length + ")", "", '<div class="cards">' + noq.map(function (r) {
        var head = '<div class="meta">' + esc(hm(r.st) + " · in " + Math.round((r.t - now) / 60000) + " Min. · " + SRC_NAME[r.src] + " · " + r.comp + " · n=" + r.n + (r.mf !== null ? " · Ø FT " + D(r.mf, 1) : "") + (r.mh !== null ? " · Ø HZ " + D(r.mh, 1) : "")) + '</div><div class="title">' + esc(r.h + " – " + r.a) + "</div>";
        return card(head + (r.f.length ? '<details class="mini"><summary>Torreihen</summary>' + seq("FT", r.f, null, null, false) + seq("HZ", r.hz, null, null, false) + "</details>" : small("Noch keine Duelle dieser Paarung in den Daten.")), "mute");
      }).join("") + "</div>");
    }
    if (S.showSel) {
      var pool = DATA.events.filter(function (e) { return now < e.e && ESE.timeFits(S.tw, e.t, e.e, now) && !(skipLive && isLive(e)); }).map(function (e) { return { id: e.id, tips: calc(e).tips, e: e }; });
      var selAll = ESE.pickSel(pool).map(function (x) { return { e: pool.filter(function (p) { return p.id === x.id; })[0].e, c: x.c }; });
      var sel = selAll.filter(function (x) { return ouFit(x.c.s); });
      h += sec("Meine Auswahl", "", (sel.length ? bullets(sel.map(function (x) { return hm(x.e.st) + (x.e.t <= now ? " (live)" : "") + " " + SRC_NAME[x.e.src] + ", " + x.e.h + " – " + x.e.a + ": " + (x.c.k === "tt" ? "Team " + x.c.tp + " " : KIND[x.c.k] + " ") + selDe(x.c.sel) + (x.c.o === null ? " ohne Quote" : " @" + D(x.c.o, 2)) + " (" + x.c.k8 + "/" + x.c.rn + ", Basis " + PC(x.c.bp) + ")"; }))
        : small(selAll.length ? "In „Meine Auswahl“ steht gerade kein " + sideWort + "." : "Keine klare Auswahl: kein Tipp ist grün.")));
    }
    if (b) h += '<section class="sec tight"><details data-det="openLast"' + (S.openLast ? " open" : "") + "><summary>" + esc("Letzte Tipps: " + b.l10[0] + " von " + b.l10[1] + " (letzte 10)") + "</summary>" +
      small((lr ? "Letzte abgerechnete Runde (" + dm(lr[0]) + "): " + lr[1] + " von " + lr[2] + " Treffern. " : "") + "Gesamt " + b.total[2] + " von " + b.total[1] + (b.open.length ? ". Offen: " + b.open.length + "." : ".") + "") + "</details></section>";
    return h;
  }

  /* ---------- Ranking ---------- */
  function mkOpts() { return DATA.ftl.slice(0, 6).map(function (l, i) { return ["ft:" + i, "Gesamt " + lineDe(l)]; }).concat(DATA.htl.slice(0, 3).map(function (l, i) { return ["ht:" + i, "HZ " + lineDe(l)]; })); }
  function ranking() {
    var p = S.rMk.split(":"), ht = p[0] === "ht", li = Number(p[1]) || 0, line = ht ? DATA.htl[li] : DATA.ftl[li];
    var minN = Math.max(0, parseInt(S.rMinN, 10) || 0), q = S.rQ.trim().toLowerCase(), side = S.rSide;
    var rows = (DATA.pairs[S.rLg] || []).filter(function (r) { return nOf(r[5][0], ht) >= minN && (!S.rToday || nOf(r[5][1], ht) > 0) && (q === "" || pairName(r).toLowerCase().indexOf(q) >= 0); }).map(function (r) {
      var b = rate(r[5][0], ht, li, side), td = rate(r[5][1], ht, li, side), d24 = rate(r[5][2], ht, li, side), d3 = rate(r[5][3], ht, li, side), x8 = l8(ht ? r[4] : r[3], line, side);
      return { r: r, b: b, td: td, d24: d24, d3: d3, x8: x8, tr: td !== null && b !== null && nOf(r[5][1], ht) >= 2 ? td - b : null };
    });
    function key(x) { var s = S.rSort; return s === "base" ? (x.b === null ? -1 : x.b) : s === "l8" ? (x.x8.n ? x.x8.k / x.x8.n : -1) * 1000 + (x.b || 0) : s === "trend" ? (x.tr === null ? -999 : x.tr) : s === "d24" ? (x.d24 === null ? -1 : x.d24) : s === "d3" ? (x.d3 === null ? -1 : x.d3) : nOf(x.r[5][0], ht); }
    rows.sort(function (a, c) { return key(c) - key(a); });
    var shown = S.rN === "alle" ? rows : rows.slice(0, Number(S.rN));
    function cellR(v, w) { return v === null ? "–" : PC(v) + " (" + nOf(w, ht) + ")"; }
    function toneR(v, s) { return v === null ? "–" : { text: s, tone: v >= 70 ? "success" : v < 50 ? "danger" : "" }; }
    var h = sec("Paarungs-Ranking " + SRC_NAME[S.rLg], "Trefferquote je Paarung für " + (ht ? "HZ " : "Gesamt ") + sideDe(side) + " " + lineDe(line) + ". Basis = letzte " + (S.rLg === "esportsbattle" ? 15 : 20) + " Tage, nur Paarungen ab 8 Duellen. Heute = Kalendertag des Datenstands (" + DATA.gen.slice(8, 10) + "." + DATA.gen.slice(5, 7) + ".).",
      seg("rLg", [["esportsbattle", "esportsbattle"], ["valkyrie", "Valkyrie"], ["valhalla", "Valhalla"]], S.rLg) +
      '<div class="row">' + selectF("rMk", "Markt", mkOpts(), S.rMk) + selectF("rSort", "Sortieren nach", [["base", "Basis"], ["l8", "Letzte 8"], ["trend", "Trend heute vs. Basis"], ["d24", "Letzte 24 h"], ["d3", "Letzte 3 Tage"], ["n", "Anzahl Duelle"]], S.rSort) + "</div>" +
      '<div class="row">' + inputF("rMinN", "Mind. n", "15", "number") + inputF("rQ", "Spieler suchen", "z. B. Rooney") + "</div>" +
      seg("rSide", [["over", "Über"], ["under", "Unter"]], side) +
      '<div class="row" style="align-items:center;gap:16px">' + tog("rToday", "Nur heute gespielt") + seg("rN", [["40", "Top 40"], ["100", "Top 100"], ["alle", "Alle (" + rows.length + ")"]], S.rN) + "</div>");
    if (shown.length) {
      h += sec(shown.length + " von " + rows.length + " Paarungen", "Werte: Trefferquote (n). Trend = heute minus Basis in Prozentpunkten, ab 2 Spielen heute. Grün ab 70 %, rot unter 50 %.",
        table(["Paarung", "Basis", "Letzte 8", "Heute", "Trend", "24 h", "3 Tage", "Ø " + (ht ? "HZ" : "FT")], shown.map(function (x) {
          return [pairName(x.r), toneR(x.b, cellR(x.b, x.r[5][0])), x.x8.n ? x.x8.k + "/" + x.x8.n : "–", cellR(x.td, x.r[5][1]), x.tr === null ? "–" : { text: (x.tr > 0 ? "+" : "") + D(x.tr, 0), tone: x.tr >= 15 ? "success" : x.tr <= -15 ? "danger" : "" }, cellR(x.d24, x.r[5][2]), cellR(x.d3, x.r[5][3]), D(meanOf(x.r[5][0], ht) || 0, 1)];
        })) + (S.rLg === "esportsbattle" && (DATA.pairs.esportsbattle || []).length < DATA.esbTotalPairs ? txt("esportsbattle: Aus Platzgründen stehen nur die " + DATA.pairs.esportsbattle.length + " aktivsten von " + DATA.esbTotalPairs + " Paarungen im Datenstand.") : ""));
    } else h += sec("Keine Paarung", "", txt("Mit diesen Filtern bleibt keine Paarung übrig. Mindest-n senken oder Suche leeren."));
    return h;
  }

  /* ---------- Abfrage ---------- */
  function abfrage() {
    var list = DATA.pairs[S.qLg] || [], qs = S.qS.trim().toLowerCase(), seen = {}, players = [];
    list.forEach(function (r) { [r[0], r[1]].forEach(function (p) { if (!seen[p]) { seen[p] = 1; players.push(p); } }); });
    players = players.filter(function (p) { return qs === "" || p.toLowerCase().indexOf(qs) >= 0; }).sort(lc);
    var A = players.indexOf(S.qA) >= 0 ? S.qA : players[0] || "";
    var opps = list.filter(function (r) { return r[0] === A || r[1] === A; }).map(function (r) { return r[0] === A ? r[1] : r[0]; }).sort(lc);
    var B = opps.indexOf(S.qB) >= 0 ? S.qB : opps[0] || "";
    var r = list.filter(function (x) { return (x[0] === A && x[1] === B) || (x[0] === B && x[1] === A); })[0];
    var h = sec("Paarungs-Abfrage", "Wie die Rückfrage im Chat („X Y hz?“): Torreihen, Trefferraten pro Linie und ein Fazit.",
      seg("qLg", [["esportsbattle", "esportsbattle"], ["valkyrie", "Valkyrie"], ["valhalla", "Valhalla"]], S.qLg) +
      '<div class="row">' + inputF("qS", "Spieler suchen", "z. B. Eder") + selectF("qA", "Spieler A", players.map(function (p) { return [p, p]; }), A, "Spieler wählen …") + selectF("qB", "Gegner", opps.map(function (p) { return [p, p]; }), B, "Gegner wählen …") + "</div>" +
      (!r ? txt("Für diese Auswahl gibt es keine Paarung mit mindestens 8 Duellen im Datenstand.") : ""));
    if (!r) return h;
    var w = r[5][0], lines = [];
    [false, true].forEach(function (ht) { (ht ? DATA.htl : DATA.ftl).forEach(function (l, i) { ["over", "under"].forEach(function (s) { var x = l8(ht ? r[4] : r[3], l, s); lines.push({ ht: ht, l: l, side: s, b: rate(w, ht, i, s), k8: x.k, n8: x.n, d24: rate(r[5][2], ht, i, s), n24: nOf(r[5][2], ht) }); }); }); });
    var good = lines.filter(function (x) { return x.b !== null && x.b >= 60 && x.n8 >= 6 && x.k8 / x.n8 >= 0.75; }).map(function (x) { return { x: x, warn: counterTrend(x.ht ? r[4] : r[3], x.side, x.l, meanOf(w, x.ht), !x.ht) }; })
      .sort(function (a, c) { return (a.warn.length - c.warn.length) || (((c.x.b || 0) + 100 * c.x.k8 / c.x.n8) - ((a.x.b || 0) + 100 * a.x.k8 / a.x.n8)); });
    var best = good.filter(function (g) { return !g.warn.length; })[0], bestHt = good.filter(function (g) { return !g.warn.length && g.x.ht; })[0];
    function lab(x) { return (x.ht ? "HZ " : "Gesamt ") + sideDe(x.side) + " " + lineDe(x.l); }
    var fazit = best ? "Fazit: " + lab(best.x) + " passt am besten (" + best.x.k8 + " von " + best.x.n8 + ", Basis " + PC(best.x.b) + " bei n=" + nOf(w, best.x.ht) + ")" + (bestHt && bestHt !== best ? ". Bei der Halbzeit: " + lab(bestHt.x) + " (" + bestHt.x.k8 + "/" + bestHt.x.n8 + ", Basis " + PC(bestHt.x.b) + ")" : "") + "."
      : good.length ? "Fazit: Lieber Finger weg. Die passenden Linien laufen gerade gegen den Trend (" + good[0].warn[0] + ")." : "Fazit: Lieber Finger weg. Keine Linie hat Basis ab 60 % und mindestens 6 der letzten 8.";
    function tbl(ht) {
      return table(["Linie", "Über Basis", "Über letzte 8", "Über 24 h", "Unter Basis", "Unter letzte 8"], (ht ? DATA.htl : DATA.ftl).map(function (l) {
        var o = lines.filter(function (x) { return x.ht === ht && x.l === l && x.side === "over"; })[0], u = lines.filter(function (x) { return x.ht === ht && x.l === l && x.side === "under"; })[0];
        function tc(v) { return v === null ? "–" : { text: PC(v), tone: v >= 70 ? "success" : v < 40 ? "danger" : "" }; }
        return [(ht ? "HZ " : "Gesamt ") + lineDe(l), tc(o.b), o.k8 + "/" + o.n8, o.n24 ? PC(o.d24) + " (" + o.n24 + ")" : "–", tc(u.b), u.k8 + "/" + u.n8];
      }));
    }
    var mt = r[5][1];
    h += sec(pairName(r), "Letztes Duell " + dm(r[2]) + " Uhr · Basis n=" + w[0] + " (HZ n=" + w[1] + ") · heute " + mt[0] + " · 24 h " + r[5][2][0] + " · 3 Tage " + r[5][3][0],
      card(seq("FT", r[3], null, null, true) + seq("HZ", r[4], null, null, true) + small("Ø Basis: FT " + D(meanOf(w, false) || 0, 1) + ", HZ " + D(meanOf(w, true) || 0, 1) + (mt[0] ? " · Ø heute: FT " + D(meanOf(mt, false) || 0, 1) + (mt[1] ? ", HZ " + D(meanOf(mt, true) || 0, 1) : "") : ""))) +
      callout(best ? "s" : "w", fazit) +
      (best ? card('<div class="tipN">' + esc(lab(best.x)) + "</div>" + rateBar([{ label: "Basis", v: best.x.b }, { label: "Letzte " + best.x.n8, v: 100 * best.x.k8 / best.x.n8 }, { label: "24 h", v: best.x.n24 ? best.x.d24 : null }]) + seq(best.x.ht ? "HZ" : "FT", best.x.ht ? r[4] : r[3], best.x.l, best.x.side, true)) : ""));
    h += sec("Halbzeit-Linien", "", tbl(true)) + sec("Gesamt-Linien", "", tbl(false));
    return h;
  }

  /* ---------- Spiele: alle Spiele mit Statistik, ohne Tipps ---------- */
  var GLIM = 60, GOPEN = {};
  function pairW(e) { var p = pairRow(e); return p ? p[5] : null; }
  function gItems() {
    var now = Date.now(), items = DATA.events.slice();
    (DATA.noq || []).forEach(function (r, i) {
      if (r.t > now) items.push(Object.assign(ESE.gEvFromNoq(r.src, r.h, r.a, r.n, r.mf, r.mh, r.f, r.hz), { id: "q" + i, q: 1, st: r.st, t: r.t, e: r.t, comp: r.comp }));
    });
    return items;
  }
  function pcCls(v) { return v === null || v === undefined || !isFinite(v) ? "" : v >= 70 ? "g" : v >= 55 ? "g2" : v > 45 ? "y" : "r"; }
  function arrow(m) { return m.trend === null ? "" : m.trend >= m.tol ? "▲" : m.trend <= -m.tol ? "▼" : "■"; }
  function arrowHtml(m) {
    if (m.trend === null) return "";
    var k = m.trend >= m.tol ? "up" : m.trend <= -m.tol ? "dn" : "st";
    var a = k === "up" ? "steigt" : k === "dn" ? "fällt" : "stabil";
    return ' <span class="garr ' + k + '" title="' + a + '" aria-label="' + a + '">' + (k === "up" ? "▲" : k === "dn" ? "▼" : "■") + "</span>";
  }
  function gLab(m) { return m.key === "ht" ? "HZ" : m.label.replace(/^Team /, ""); }
  function gMain(m) {
    var i, best = null, bd = 1e9;
    for (i = 0; i < m.rows.length; i++) if (m.rows[i].main) return m.rows[i];
    for (i = 0; i < m.rows.length; i++) if (m.rows[i].book) return m.rows[i];
    if (m.mean !== null) for (i = 0; i < m.rows.length; i++) { var d = Math.abs(m.rows[i].l - m.mean); if (d < bd) { bd = d; best = m.rows[i]; } }
    return best || m.rows[0] || null;
  }
  function gSide(kind, pct, k, n, q) {
    var l8 = n ? '<span class="pc ' + pcCls(100 * k / n) + '">' + esc(" · " + k + "/" + n) + "</span>" : "";
    var odd = q === null || q === undefined ? "" : '<span class="qo">' + esc(D(q, 2)) + "</span>";
    return '<span class="gl-s gl-' + (kind === "Ü" ? "o" : "u") + '"><span class="pc ' + pcCls(pct) + '">' + esc(kind + " " + PC(pct)) + "</span>" + l8 + odd + "</span>";
  }
  function gLine(m, r, withName) {
    var ov = S.gSide !== "under", un = S.gSide !== "over";
    var h = '<div class="gline' + (r && r.main ? " main" : "") + '"><div class="gl-top">';
    h += '<span class="gl-k">' + (withName ? esc(gLab(m)) + arrowHtml(m) : "") + "</span>";
    h += '<span class="gl-l">' + esc(r ? (r.book ? "● " : "") + D(r.l, 1) : (m.mean !== null ? "Ø " + D(m.mean, 1) : "–")) + "</span></div>";
    if (r && (ov || un)) {
      h += '<div class="gl-sides">';
      if (ov) h += gSide("Ü", r.ov, r.k8o, r.n8, r.qo);
      if (un) h += gSide("U", r.un, r.k8u, r.n8, r.qu);
      h += "</div>";
    }
    return h + "</div>";
  }
  function gMkOk(m) {
    var team = m.key === "th" || m.key === "ta";
    return S.gMk === "alle" || (S.gMk === "tt" ? team : m.key === S.gMk);
  }
  function gDetail(e, g) {
    var h = "";
    if (g.win.length) {
      h += '<div class="gwin">' + esc("Ø Gesamt " + g.win.map(function (w) { return w.lbl + " " + D(w.mf, 1) + " (n=" + w.n + ")"; }).join(" · ")) + "</div>";
      var hw = g.win.filter(function (w) { return w.mh !== null; });
      if (hw.length) h += '<div class="gwin">' + esc("Ø HZ " + hw.map(function (w) { return w.lbl + " " + D(w.mh, 1); }).join(" · ")) + "</div>";
    } else h += small("Zu wenige Duelle für Paarungsfenster (Basis n=" + e.n + ").");
    g.hints.forEach(function (w) { h += small(w, /^Gegentrend/.test(w) ? "r" : ""); });
    g.mk.forEach(function (m) {
      if (!gMkOk(m)) return;
      var team = m.key === "th" || m.key === "ta";
      var main = gMain(m);
      h += '<div class="gm">' + esc(m.label) + (m.mean !== null ? " · Basis Ø " + D(m.mean, 1) : "") + "</div>";
      h += m.vals.length ? seq(team ? "Tore" : "Serie", m.vals, main ? main.l : null, main ? "line" : null, false) : small(team ? "Keine Team-Torreihe verfügbar." : "Noch keine Duelle dieser Paarung in den Daten.");
      if (m.rows.length) h += '<div class="glines">' + m.rows.map(function (r) { return gLine(m, r, false); }).join("") + "</div>";
      else if (team) h += small("Keine Team-Linien im Feed.");
    });
    return h + '<div class="gleg">Trefferquote: ab 70 % fett grün, 55–69 % grün, 46–54 % gelb, bis 45 % rot (Über und Unter je für sich). ▲ Tore steigen, ▼ fallen, ■ stabil. Serie: über der Buchmacher-Hauptlinie grün, darunter rot. ● und Markierung = Linie beim Buchmacher.</div>';
  }
  function gHead(e) {
    var now = Date.now(), live = e.t <= now;
    var lv = e.lv ? (e.lv.s && e.lv.s.length >= 2 ? " · Stand " + e.lv.s[0] + ":" + e.lv.s[1] : "") + (e.lv.m ? " · " + e.lv.m : "") : "";
    var when = live ? "seit " + Math.max(0, Math.round((now - e.t) / 60000)) + " Min." + lv : "in " + Math.round((e.t - now) / 60000) + " Min.";
    return '<div class="meta">' + (live ? pill("live", "LIVE") + " " : "") + esc(hm(e.st) + " · " + when + " · " + SRC_NAME[e.src]) + '</div><div class="title">' + esc(e.h + " – " + e.a) + "</div>" + (e.comp ? '<div class="gcomp">' + esc(e.comp) + "</div>" : "");
  }
  function gCard(x) {
    var e = x.e, g = x.g, ft = g.mk[0], ht = g.mk[1], live = e.t <= Date.now();
    var h = gHead(e);
    h += '<div class="gcore"><span>n=' + e.n + " · Ø " + (ft.mean === null ? "–" : D(ft.mean, 1)) + " / " + (ht.mean === null ? "–" : D(ht.mean, 1)) + "</span>";
    [ft, ht].forEach(function (m) { if (m.trend !== null) h += "<span>" + esc((m.key === "ht" ? "HZ" : "FT") + " ") + arrowHtml(m) + " " + esc(D(m.m3, 1)) + "</span>"; });
    h += "</div>";
    var rows = g.mk.filter(function (m) { return gMkOk(m) && (gMain(m) || !(m.key === "th" || m.key === "ta")); });
    if (rows.some(function (m) { return gMain(m); })) h += '<div class="glines">' + rows.map(function (m) { var r = gMain(m); return r ? gLine(m, r, true) : ""; }).join("") + "</div>";
    g.hints.filter(function (w) { return /^Gegentrend/.test(w); }).forEach(function (w) { h += small(w, "r"); });
    h += e.od ? (live ? small("Quoten evtl. veraltet.", "y") : "") : small("Keine Quoten im Feed.", "y");
    h += '<details class="mini" data-gid="' + esc(e.id) + '"' + (S.gOpen || GOPEN[e.id] ? " open" : "") + "><summary>Weitere Linien &amp; Serien</summary>" + gDetail(e, g) + "</details>";
    return card(h, "gcard" + (e.od ? "" : " mute"));
  }
  function spiele() {
    var now = Date.now(), q = S.gQ.trim().toLowerCase(), minN = parseInt(S.gMin, 10) || 0, skip = S.gHide && S.gTw !== "live";
    var nLive = DATA.events.filter(isLive).length;
    var items = gItems().filter(function (e) {
      return now < e.e && ESE.timeFits(S.gTw, e.t, e.e, now) && (S.gLg === "alle" || e.src === S.gLg) && !(skip && isLive(e)) && e.n >= minN &&
        (!q || (e.h + " " + e.a + " " + e.comp + " " + SRC_NAME[e.src]).toLowerCase().indexOf(q) >= 0);
    }).map(function (e) { return { e: e, g: ESE.gameInfo(e, pairW(e), DATA.ftl, DATA.htl) }; });
    if (S.gSort === "n") items.sort(function (a, b) { return b.e.n - a.e.n || a.e.t - b.e.t; });
    else if (S.gSort === "trend") items.sort(function (a, b) { return b.g.score - a.g.score || a.e.t - b.e.t; });
    else items.sort(function (a, b) { return a.e.t - b.e.t || lc(a.e.h, b.e.h); });
    var shown = items.slice(0, GLIM), nBk = items.filter(function (x) { return x.e.od; }).length, nL = items.filter(function (x) { return isLive(x.e); }).length;
    var nAct = (S.gSort !== "start" ? 1 : 0) + (S.gMin !== "0" ? 1 : 0) + (S.gMk !== "alle" ? 1 : 0) + (S.gSide !== "alle" ? 1 : 0) + (S.gOpen ? 1 : 0);
    var h = '<section class="sec tight">' + seg("gTw", [["live", "Live" + (nLive ? " " + nLive : "")], ["soon", "Jetzt gleich"], ["next", "Demnächst"], ["h4", "Nächste 4 Std."], ["all", "Alle"]], S.gTw) +
      seg("gLg", [["alle", "Alle"], ["esportsbattle", "esportsbattle"], ["valkyrie", "Valkyrie"], ["valhalla", "Valhalla"]], S.gLg) +
      '<div class="tgl quick">' + tog("gHide", "Live-Spiele ausblenden") + "</div>" + inputF("gQ", "Suche (Spieler, Team, Turnier)", "z. B. Rooney") +
      '<details data-det="openGF"' + (S.openGF ? " open" : "") + "><summary>Sortierung &amp; weitere Filter" + (nAct ? " (" + nAct + " aktiv)" : "") + '</summary><div class="tgl">' +
      seg("gSort", [["start", "Startzeit"], ["n", "Duell-Anzahl"], ["trend", "Stärkster Trend"]], S.gSort) + seg("gMin", [["0", "Alle n"], ["8", "n ≥ 8"], ["15", "n ≥ 15"], ["25", "n ≥ 25"]], S.gMin) +
      seg("gMk", [["alle", "Alle Märkte"], ["ft", "Gesamt"], ["ht", "HZ"], ["tt", "Team"]], S.gMk) + seg("gSide", [["alle", "Über + Unter"], ["over", "Nur Über"], ["under", "Nur Unter"]], S.gSide) +
      tog("gOpen", "Alle Karten aufgeklappt") + "</div></details></section>";
    h += '<div class="ovl">' + esc(items.length + " Spiele" + (nL ? " · " + nL + " live" : "") + " · " + nBk + " mit Buchmacher-Linien" + (items.length > shown.length ? " · zeige " + shown.length : "")) + "</div>";
    if (!items.length) h += small(S.gTw === "live" && !nLive ? "Gerade läuft laut Spielplan kein Spiel." : "Kein Spiel passt zu den Filtern.");
    h += '<div class="cards">' + shown.map(gCard).join("") + "</div>";
    if (items.length > shown.length) h += '<button type="button" class="btn rst" data-act="gmore">Weitere ' + Math.min(60, items.length - shown.length) + " Spiele anzeigen (" + (items.length - shown.length) + " übrig)</button>";
    return h + small("Reine Statistik der Paarungen und Buchmacher-Linien, ohne Tipps oder Empfehlungen. Die Tipps stehen im Reiter „Nächste“.");
  }

  /* ---------- Mehr ---------- */
  function mehr() {
    var snap = ageMin(DATA.genT);
    var h = sec("Datenstand", "", table(["Liga", "Neuestes Spiel", "Alter", "Spiele Basis", "Heute", "HZ-Daten", "Paarungen ab 8"], DATA.leagues.map(function (l) { var a = ageMin(l.lastT); return [SRC_NAME[l.src], dm(l.last) + " · " + l.lastM, { text: ageTxt(a), tone: a > LEAGUE_WARN_MIN ? "danger" : a > 60 ? "warning" : "success" }, l.n + " (" + l.days + " Tage)", String(l.today), D(l.htShare, 0) + " %", String(l.pairs)]; })) +
      txt("Datenstand gebaut " + dm(DATA.gen) + " Uhr (MEZ), vor " + ageTxt(snap).replace(/\.$/, "") + ". Quoten von SG Casino: " + (DATA.odds ? dm(DATA.odds) + " Uhr" : "keine") + ", Abruf: " + DATA.fetch + ", Quelle der Karten: " + (DATA.oddsSrc || "–") + ". Die Box rechnet die Daten etwa alle 10 Minuten neu und legt sie hier ab; diese Seite lädt sie beim Öffnen und alle 2 Minuten nach. GitHub Pages braucht nach jedem Update meist 1–2 Minuten, bis die neue Datei ausgeliefert wird.") +
      txt("Warnungen: Datenstand älter als " + SNAP_WARN_MIN + " Min. = gelb, älter als 60 Min. = rot; neuestes Ergebnis einer Liga älter als 2 Std. = rot (bei esportsbattle läuft sonst fast immer ein Turnier; bei Valkyrie/Valhalla kann es nachts Pausen geben)."));
    var c = DATA.chk;
    if (c) h += sec("Vollständigkeit (Spielplan-Abgleich)", "", txt("Spielplan im Wettfeed: " + c.alt + " Spiele, alle als Karte: " + c.cards + (c.noOdds ? " (davon " + c.noOdds + " noch ohne Quoten)" : "") + ". Offizieller Spielplan (drafted.gg, Valkyrie/Valhalla) im Fenster: " + c.off + ", davon im Wettfeed " + c.offIn + ", ohne Wettfeed " + c.noq + " (stehen unter „Weitere Spiele“). " + (c.volta ? c.volta + " Volta-Spiele bewusst ausgenommen. " : "") + "Ergebnis: " + (c.ok ? "vollständig." : "Lücke gefunden.")) + ((c.msgs || []).length ? bullets(c.msgs) : ""));
    h += sec("Reiter „Spiele“", "", bullets(["Alle kommenden und laufenden Spiele mit Statistik, ganz ohne Tipps und Empfehlungen. Oben die Paarung, darunter n und Ø sowie je Markt eine Zeile mit Hauptlinie, Basis-%, letzten 8 und Buchmacher-Quote. Farbe der Trefferquote: ab 70 % fett grün, 55–69 % grün, 46–54 % gelb, bis 45 % rot (Über und Unter je für sich). ▲ Tore steigen (grün), ▼ fallen (rot), ■ stabil. Gegentrend orange/rot. In der Torreihe: über der Buchmacher-Hauptlinie grün, darunter rot. Weitere Linien und die kompletten Serien sind zugeklappt.", "Spiele laut Spielplan ohne Wettquote stehen ebenfalls drin (Hinweis „Keine Quoten im Feed“).", "Filter: Zeitfenster, Liga, Live ausblenden, Suche, Sortierung (Startzeit, Duell-Anzahl, stärkster Trend), Mindest-n, Markt, Über/Unter. Sie wirken nur in diesem Reiter und werden auf dem Gerät gespeichert; die Regeln unter „Nächste“ bleiben unberührt."]));
    h += sec("Hinweise zur Liste „Nächste“", "", bullets(["Alle Zeiten MEZ (Europe/Berlin).", "Zeitfenster oben: „Live“ = nur laufende Spiele, „Jetzt gleich“ = laufende und Start in bis zu 15 Min., „Demnächst“ = laufende und Start in bis zu 60 Min. (Standard), „Nächste 4 Std.“ = laufende und alle Spiele der nächsten 4 Stunden, „Alle“ = jedes Spiel im verfügbaren Spielplan (laufende inklusive, ohne Zeitfenster-Grenze). Laufende Spiele sind mit LIVE markiert und verschwinden nach dem Ende (Ergebnis in den Daten oder Spielzeit + 6 Min.) Mit dem Schalter „Live-Spiele ausblenden“ (neben der Zeitauswahl, Standard aus) verschwinden laufende Spiele aus Liste und Zählern; im Fenster „Live“ bleibt der Schalter ohne Wirkung, damit die Liste nicht leer ist.", "Laufende Spiele behalten die Empfehlung von vor dem Spiel; die Quoten können sich inzwischen geändert haben. Gibt es keinen Quoten-Feed mehr, kommt die Empfehlung nur aus der Statistik („keine Quote“), die Quote musst du selbst prüfen.", "Mit den Reglern unter „Regeln“ lassen sich die Schwellen ändern (Standard = Chat-Regeln, auf dem Gerät gespeichert).", "Spiele ohne passenden Tipp und Spiele laut Spielplan ohne Quoten: unter „Filter“ → „Spiele ohne Tipp zeigen“.", "Je Tipp ist die passende Torreihe (FT oder HZ) sichtbar, die andere lässt sich aufklappen. Der umrandete Wert ist das zuletzt beendete Spiel."]));
    h += sec("Standardregeln (wie im Chat)", "", bullets([
      "Nur Gesamt- (FT) und Halbzeit-Märkte (HZ), Über und Unter. Team-Tipps nur bei Basis ab 70 % und mindestens 7 von 8.",
      "Filter: mindestens 6 Duelle in den letzten 8, Basis ab 60 %, letzte 8 ab 62,5 % (5 von 8), Quote ab 1,40.",
      "Statistik zuerst: Basis mit n (esportsbattle 15 Tage, Valkyrie und Valhalla 20 Tage), letzte 8 Duelle, letzte 24 Stunden, Trend. Die Quote dient nur zur Kontrolle.",
      "Pro Markt und Spiel steht die beste Linie als Tipp, weitere passende Linien darunter. Alle übrigen kommenden Spiele stehen mit Grund unter „Spiele ohne passenden Tipp“.",
      "Torreihen: die letzten 10 Duelle, links alt, rechts neu; der umrandete Wert ist das zuletzt beendete Spiel. Grün = hätte gepasst, rot = nicht.",
      "Gegentrend (rot, auslassen): letztes Spiel lief deutlich gegen den Tipp, oder die letzten 3 Spiele liegen klar über (kein Unter) bzw. unter dem Schnitt (kein Über).",
      "Grün = stark: Basis n ab 15, mindestens 6 von 8, keine Warnung. Gelb = wackelig: dünne Basis, Grenzlinie, nur 5 von 8 oder Hinweis. Laufen die letzten Runden schwach: Vorsicht oder Pause.",
      "Halbzeit-Tipps waren bisher am stärksten, Gesamt-Über in Valhalla und Team-Tipps schwach."]));
    h += sec("Ampel", "", '<div class="row">' + pill("g", "stark") + pill("y", "wackelig") + pill("r", "auslassen") + "</div>");
    h += sec("Quellen", "", bullets(["esportsbattle: football.esportsbattle.com (öffentliche Ergebnis-API)", "Valkyrie Cup und Valhalla Cup: drafted.gg (öffentliche Ergebnisseiten)", "Quoten: öffentlicher Sportwetten-Feed der SG-Casino-App (Altenar-Widget)", "Tipp-Bilanz: eigenes Tipp-Log aus dem Chat"]));
    h += sec("Zum Home-Bildschirm", "", txt("iPhone: In Safari auf Teilen tippen, dann „Zum Home-Bildschirm“. Die App öffnet dann ohne Browserleiste und lädt die Daten bei jedem Öffnen neu."));
    h += sec("Wichtig", "", callout("i", "Alles sind Auswertungen vergangener Spiele. Vergangene Trefferquoten sind keine Garantie, und bei rund 10 % Buchmacher-Marge bleibt auch die beste Regel nur knapp über null. Setz nur Geld, dessen Verlust dir nichts ausmacht."));
    return h;
  }

  /* ---------- Rendern ---------- */
  var ICON = {
    heute: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>', rank: '<path d="M5 20V11M12 20V5M19 20v-6"/>', abfrage: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
    spiele: '<path d="M5 7h14M5 12h14M5 17h9"/>', mehr: '<circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/>'
  };
  function tabbar() {
    return "<div>" + AREAS.map(function (a) { return '<button type="button" data-area="' + a + '" class="' + (S.area === a ? "on" : "") + '" aria-label="' + AREA_LABEL[a] + '"' + (S.area === a ? ' aria-current="page"' : "") + '><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[a] + "</svg><span>" + AREA_LABEL[a] + "</span></button>"; }).join("") + "</div>";
  }
  var app = document.getElementById("app"), bar = document.getElementById("tabbar");
  function render() {
    CACHE = {};
    var f = document.activeElement, fid = f && f.id ? f.id : null, ss = null, se = null;
    try { if (fid) { ss = f.selectionStart; se = f.selectionEnd; } } catch (e) { /* number-Felder */ }
    var body = "";
    if (DATA) {
      try { body = S.area === "rank" ? ranking() : S.area === "abfrage" ? abfrage() : S.area === "spiele" ? spiele() : S.area === "mehr" ? mehr() : heute(); }
      catch (e) { body = callout("b", "Anzeigefehler: " + e.message); }
    }
    app.innerHTML = '<h1>eSoccer-Analysetool</h1>' + statusBox() + body + '<div class="foot">Auswertung vergangener Spiele, keine Gewinn-Garantie' + (DATA ? " · Datenstand " + esc(dm(DATA.gen)) + " Uhr (MEZ)" : "") + "</div>";
    bar.innerHTML = tabbar(); bar.hidden = false;
    if (fid) { var n = document.getElementById(fid); if (n) { n.focus(); try { if (ss !== null) n.setSelectionRange(ss, se); } catch (e) { /* ok */ } } }
  }
  function renderStatusOnly() { var st = app.querySelector(".status"); if (st) { var d = document.createElement("div"); d.innerHTML = statusBox(); st.replaceWith(d.firstChild); } }

  /* ---------- Ereignisse ---------- */
  document.addEventListener("click", function (ev) {
    var t = ev.target.closest ? ev.target.closest("[data-set],[data-tog],[data-rtog],[data-area],[data-act]") : null;
    if (!t) return;
    if (t.dataset.area) { S.area = t.dataset.area; save(); render(); window.scrollTo(0, 0); return; }
    if (t.dataset.set || t.dataset.tog) { if (/^g[A-Z]/.test(t.dataset.set || t.dataset.tog)) GLIM = 60; }
    if (t.dataset.set) { S[t.dataset.set] = t.dataset.v; if (t.dataset.set === "qLg") { S.qA = ""; S.qB = ""; } save(); render(); return; }
    if (t.dataset.tog) { S[t.dataset.tog] = !S[t.dataset.tog]; save(); render(); return; }
    if (t.dataset.rtog) { RULES[t.dataset.rtog] = !RULES[t.dataset.rtog]; saveRules(); render(); return; }
    if (t.dataset.act === "rreset") { Object.keys(RDEF).forEach(function (k) { RULES[k] = RDEF[k]; }); saveRules(); render(); return; }
    if (t.dataset.act === "gmore") { GLIM += 60; render(); return; }
    if (t.dataset.act === "reload") { ev.preventDefault(); ev.stopPropagation(); load(true); }
  });
  document.addEventListener("keydown", function (ev) { var t = ev.target; if (t && t.dataset && (t.dataset.tog || t.dataset.rtog) && (ev.key === " " || ev.key === "Enter")) { ev.preventDefault(); t.click(); } });
  document.addEventListener("change", function (ev) {
    var t = ev.target;
    if (t.dataset && t.dataset.sel) { S[t.dataset.sel] = t.value; if (t.dataset.sel === "qA") S.qB = ""; save(); render(); }
  });
  /* Textfelder: erst bei „Fertig“/Enter/Verlassen neu rechnen (kein Tastatur-Flackern auf dem iPhone) */
  document.addEventListener("change", function (ev) { var t = ev.target; if (t.dataset && t.dataset.inp) { GLIM = 60; S[t.dataset.inp] = t.value; save(); render(); } });
  document.addEventListener("keydown", function (ev) { var t = ev.target; if (t.dataset && t.dataset.inp && ev.key === "Enter") { t.blur(); } });
  /* Regler: beim Ziehen nur Wert anzeigen und speichern, erst beim Loslassen neu rechnen */
  document.addEventListener("input", function (ev) {
    var t = ev.target; if (!t.dataset || !t.dataset.rng) return;
    var sp = RSL.filter(function (r) { return r[0] === t.dataset.rng; })[0]; if (!sp) return;
    var v = parseFloat(t.value); if (!isFinite(v)) return;
    RULES[sp[0]] = Math.round(v * sp[5] * 1000) / 1000; saveRules();
    var lbl = app.querySelector('[data-rv="' + sp[0] + '"]'); if (lbl) lbl.textContent = rFmt(sp[6], v);
  });
  document.addEventListener("change", function (ev) { var t = ev.target; if (t.dataset && t.dataset.rng) render(); });
  document.addEventListener("toggle", function (ev) { var t = ev.target; if (t.dataset && t.dataset.det) { S[t.dataset.det] = t.open; save(); } if (t.dataset && t.dataset.gid) { if (t.open) GOPEN[t.dataset.gid] = 1; else delete GOPEN[t.dataset.gid]; } }, true);

  /* ---------- Laden ---------- */
  function load(manual) {
    if (LOADING) return; LOADING = true; var changed = false; if (manual) renderStatusOnly();
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
    fetch("data.json?t=" + Date.now(), { cache: "no-store", signal: ctl ? ctl.signal : undefined }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status); return r.json();
    }).then(function (d) {
      if (!d || !d.leagues || !d.events) throw new Error("Datei unvollständig");
      if (!DATA || d.genT > DATA.genT) { DATA = d; PIDX = null; CACHE = {}; changed = true; }
      if (LOAD_ERR) changed = true;
      LOADED_AT = Date.now(); LOAD_ERR = "";
    }).catch(function (e) { LOAD_ERR = (e && e.name === "AbortError") ? "Zeitüberschreitung" : (e && e.message) || "Netzwerkfehler"; changed = !DATA; })
      .then(function () { clearTimeout(to); LOADING = false; var a = document.activeElement, typing = a && (a.tagName === "INPUT" || a.tagName === "SELECT"); if (changed && !typing) render(); else renderStatusOnly(); });
  }
  render(); load(false);
  setInterval(function () { if (!document.hidden) load(false); }, RELOAD_MS);
  setInterval(function () { if (document.hidden || !DATA) return; var a = document.activeElement; if (a && (a.tagName === "INPUT" || a.tagName === "SELECT")) renderStatusOnly(); else render(); }, 60000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && Date.now() - LOADED_AT > 30000) load(false); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) load(false); });
  window.addEventListener("online", function () { load(false); });
})();
