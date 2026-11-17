// Uday Docs — client script: theme toggle + client-side substring search
// over the build-time search index. No framework, no external requests.

(function () {
  "use strict";

  var BASE = document.body.dataset.base || "/docs";

  // ---- Theme ---------------------------------------------------------
  var toggle = document.getElementById("theme-toggle");
  var stored = null;
  try {
    stored = localStorage.getItem("uday-docs-theme");
  } catch (e) {
    /* private mode */
  }
  var theme =
    stored ||
    (window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light");
  apply(theme);
  if (toggle) {
    toggle.addEventListener("click", function () {
      apply(
        document.documentElement.getAttribute("data-theme") === "dark"
          ? "light"
          : "dark"
      );
    });
  }
  function apply(t) {
    document.documentElement.setAttribute("data-theme", t);
    try {
      localStorage.setItem("uday-docs-theme", t);
    } catch (e) {
      /* private mode */
    }
  }

  // ---- Search --------------------------------------------------------
  var input = document.getElementById("search");
  var results = document.getElementById("search-results");
  var index = null;
  var timer = null;

  if (!input || !results) return;

  input.addEventListener("focus", load);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Escape") hide();
    if (e.key === "Enter") {
      var first = results.querySelector("a.result");
      if (first && !results.hidden) {
        window.location.href = first.getAttribute("href");
      }
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "k" && e.shiftKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      input.focus();
      input.select();
    }
  });
  document.addEventListener("click", function (e) {
    if (!results.contains(e.target) && e.target !== input) hide();
  });
  input.addEventListener("input", function () {
    clearTimeout(timer);
    timer = setTimeout(run, 120);
  });

  function load() {
    if (index) return;
    fetch(BASE + "/search-index.json")
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        index = data;
        if (input.value) run();
      })
      .catch(function () {
        index = [];
      });
  }

  function run() {
    load();
    if (!index) return;
    var q = input.value.trim().toLowerCase();
    if (q.length < 2) {
      hide();
      return;
    }
    var terms = q.split(/\s+/);
    var hits = [];
    for (var i = 0; i < index.length && hits.length < 12; i++) {
      var page = index[i];
      var title = page.title.toLowerCase();
      var score = 0;
      var all = true;
      for (var j = 0; j < terms.length; j++) {
        var t = terms[j];
        var inTitle = title.indexOf(t) !== -1;
        var inBody = page.text.indexOf(t) !== -1;
        if (!inTitle && !inBody) {
          all = false;
          break;
        }
        score += inTitle ? 10 : 1;
      }
      if (all) {
        hits.push({ page: page, score: score });
      }
    }
    hits.sort(function (a, b) {
      return b.score - a.score;
    });
    if (hits.length === 0) {
      results.innerHTML =
        '<div class="result"><span class="r-title">No results</span></div>';
    } else {
      results.innerHTML = hits
        .map(function (h) {
          return (
            '<a class="result" href="' +
            h.page.url +
            '"><div class="r-title">' +
            escape(h.page.title) +
            '</div><div class="r-desc">' +
            escape(h.page.description || "") +
            "</div></a>"
          );
        })
        .join("");
    }
    results.hidden = false;
  }

  function hide() {
    results.hidden = true;
  }

  function escape(s) {
    return s.replace(/[&<>"']/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[c];
    });
  }
})();
