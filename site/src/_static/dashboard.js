(function () {
  "use strict";

  var API =
    ((document.currentScript && document.currentScript.getAttribute("data-api-base")) || "") +
    "/v1/aggregates";
  var HISTORY_LIMIT = 90;
  var CONFIG_PREVIEW = 25;

  var GROUPS = [
    { key: "version", title: "Versions" },
    { key: "database", title: "Database" },
    { key: "arch", title: "CPU architecture" },
    { key: "install", title: "Install type" },
    { key: "config_source", title: "Config source" },
    { key: "clamav", title: "ClamAV reachable" },
    { key: "country", title: "Country" },
    { key: "users", title: "Users", order: "bucket" },
    { key: "totp_users", title: "Users with 2FA", order: "bucket" },
    { key: "active_shares", title: "Active shares", order: "bucket" },
    { key: "active_reverse_shares", title: "Active reverse shares", order: "bucket" },
    { key: "storage_used", title: "Storage used", order: "bucket" },
  ];

  // Bucket groups keep the order the schema defines, not count order.
  var BUCKET_ORDER = [
    "0", "1", "2-5", "6-10", "11-50", "51-200", "201-1000", "1000+",
    "<1GB", "1-10GB", "10-100GB", "100GB-1TB", ">1TB",
  ];

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function get(path) {
    return fetch(API + path).then(function (r) {
      if (!r.ok) throw new Error(path + " returned " + r.status);
      return r.json();
    });
  }

  // Suppressed values are the string "<5". Show them as is, never use them in math.
  function isNum(v) { return typeof v === "number"; }
  function show(v) { return isNum(v) ? v.toLocaleString() : String(v); }

  function renderGroup(def, data) {
    var card = el("div", { class: "card" });
    card.appendChild(el("h2", null, def.title));
    var names = Object.keys(data || {});
    if (!names.length) {
      card.appendChild(el("p", { class: "note" }, "No data yet."));
      return card;
    }
    if (def.order === "bucket") {
      names.sort(function (a, b) { return BUCKET_ORDER.indexOf(a) - BUCKET_ORDER.indexOf(b); });
    } else {
      names.sort(function (a, b) {
        var x = isNum(data[a]) ? data[a] : 0;
        var y = isNum(data[b]) ? data[b] : 0;
        return y - x || a.localeCompare(b);
      });
    }
    var max = 0;
    names.forEach(function (n) { if (isNum(data[n]) && data[n] > max) max = data[n]; });
    var bars = el("div", { class: "bars" });
    names.forEach(function (n) {
      var v = data[n];
      bars.appendChild(el("span", null, n));
      var track = el("div", { class: "track" });
      if (isNum(v) && max > 0) {
        var fill = el("div", { class: "fill" });
        fill.style.width = (v / max) * 100 + "%";
        track.appendChild(fill);
      }
      bars.appendChild(track);
      bars.appendChild(el("span", { class: "val" }, show(v)));
    });
    card.appendChild(bars);
    return card;
  }

  function renderConfig(config) {
    var rows = Object.keys(config || {}).map(function (k) {
      return { key: k, row: config[k] };
    });
    // Rank by changed %. Rows without a percentage go last.
    rows.sort(function (a, b) {
      var x = a.row.changed_pct, y = b.row.changed_pct;
      if (x === null && y === null) return a.key.localeCompare(b.key);
      if (x === null) return 1;
      if (y === null) return -1;
      return y - x || a.key.localeCompare(b.key);
    });
    var body = document.querySelector("#config tbody");
    var button = document.getElementById("config-more");
    function draw(all) {
      body.textContent = "";
      rows.slice(0, all ? rows.length : CONFIG_PREVIEW).forEach(function (r) {
        var tr = el("tr");
        tr.appendChild(el("td", null, r.key));
        tr.appendChild(el("td", { class: "num" }, show(r.row.reporting)));
        tr.appendChild(el("td", { class: "num" }, show(r.row.changed)));
        tr.appendChild(el("td", { class: "num" },
          r.row.changed_pct === null ? "not enough data" : r.row.changed_pct + "%"));
        body.appendChild(tr);
      });
    }
    draw(false);
    if (rows.length > CONFIG_PREVIEW) {
      button.hidden = false;
      button.onclick = function () { draw(true); button.hidden = true; };
    }
  }

  var SVG = "http://www.w3.org/2000/svg";
  function svg(tag, attrs, text) {
    var e = document.createElementNS(SVG, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  }

  // points: [{date, value}] where value is a number or null for "<5"
  function renderHistory(points) {
    var box = document.getElementById("history");
    var nums = points.filter(function (p) { return p.value !== null; });
    if (nums.length < 2) {
      box.appendChild(el("p", { class: "note" },
        "Not enough data yet. Days with fewer than 5 active installs are not plotted."));
      return;
    }
    var W = 800, H = 220, L = 44, R = 12, T = 12, B = 28;
    var max = Math.max.apply(null, nums.map(function (p) { return p.value; }));
    if (max < 1) max = 1;
    var t0 = Date.parse(points[0].date), t1 = Date.parse(points[points.length - 1].date);
    var span = t1 - t0 || 1;
    function x(p) { return L + ((Date.parse(p.date) - t0) / span) * (W - L - R); }
    function y(p) { return T + (1 - p.value / max) * (H - T - B); }

    var s = svg("svg", { class: "history", viewBox: "0 0 " + W + " " + H, role: "img",
      "aria-label": "Active installs per day" });
    s.appendChild(svg("line", { class: "axis", x1: L, y1: H - B, x2: W - R, y2: H - B }));
    s.appendChild(svg("line", { class: "axis", x1: L, y1: T, x2: L, y2: H - B }));
    s.appendChild(svg("text", { x: L - 6, y: T + 8, "text-anchor": "end" }, String(max)));
    s.appendChild(svg("text", { x: L - 6, y: H - B, "text-anchor": "end" }, "0"));
    s.appendChild(svg("text", { x: L, y: H - 8 }, points[0].date));
    s.appendChild(svg("text", { x: W - R, y: H - 8, "text-anchor": "end" }, points[points.length - 1].date));

    // Break the line at suppressed days instead of guessing a value.
    var d = "", pen = false;
    points.forEach(function (p) {
      if (p.value === null) { pen = false; return; }
      d += (pen ? "L" : "M") + x(p).toFixed(1) + " " + y(p).toFixed(1);
      pen = true;
    });
    s.appendChild(svg("path", { class: "line", d: d }));
    box.appendChild(s);
  }

  function loadHistory() {
    return get("").then(function (list) {
      var dates = (list.dates || []).slice(-HISTORY_LIMIT);
      return Promise.all(dates.map(function (date) {
        return get("/" + date).then(function (a) {
          return { date: date, value: isNum(a.active_24h) ? a.active_24h : null };
        });
      }));
    });
  }

  function init() {
    var status = document.getElementById("status");
    get("/latest").then(function (latest) {
      document.getElementById("active-24h").textContent = show(latest.active_24h);
      document.getElementById("active-30d").textContent = show(latest.active_30d);
      document.getElementById("generated").textContent = latest.date;
      var groups = document.getElementById("groups");
      GROUPS.forEach(function (def) { groups.appendChild(renderGroup(def, latest[def.key])); });
      renderConfig(latest.config);
      document.getElementById("dashboard").hidden = false;
      status.hidden = true;
      return loadHistory().then(renderHistory).catch(function () {
        document.getElementById("history").appendChild(
          el("p", { class: "error" }, "Could not load history."));
      });
    }).catch(function (err) {
      status.className = "error";
      status.textContent = err.message.indexOf("404") !== -1
        ? "No data has been published yet. Aggregates are written once a day."
        : "Could not load data: " + err.message;
    });
  }

  init();
})();
