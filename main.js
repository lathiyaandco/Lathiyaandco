// Mobile nav toggle + current-year stamp
(function () {
  var toggle = document.querySelector(".nav-toggle");
  var links = document.querySelector(".nav-links");
  if (toggle && links) {
    toggle.addEventListener("click", function () {
      var open = links.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  var yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  /* ---------- Bot-resistant email ----------
     The address is never in the HTML as plain text or a mailto:.
     It's assembled here at runtime from data-user + data-domain,
     so scrapers reading the static page find nothing usable. */
  var emailEls = document.querySelectorAll(".js-email");
  emailEls.forEach(function (el) {
    var user = el.getAttribute("data-user");
    var domain = el.getAttribute("data-domain");
    if (!user || !domain) return;
    var addr = user + "@" + domain;
    el.setAttribute("href", "mailto:" + addr);
    // Show the real address as the link text, unless the element
    // keeps its own label (e.g. the "Email the firm" button).
    if (el.getAttribute("data-keep-label") !== "true") {
      el.textContent = addr;
    }
  });

  /* ---------- Resources: category filter + search ---------- */
  var filterBar = document.querySelector(".filter-bar");
  if (filterBar) {
    var chips = filterBar.querySelectorAll(".filter-chip");
    var cards = document.querySelectorAll(".post-card");
    var emptyState = document.getElementById("emptyState");
    var searchInput = document.getElementById("resourceSearch");

    var activeCategory = "all";
    var searchQuery = "";

    function applyFilters() {
      var visible = 0;
      cards.forEach(function (card) {
        var matchesCategory =
          activeCategory === "all" ||
          card.getAttribute("data-category") === activeCategory;
        var matchesSearch =
          !searchQuery ||
          card.textContent.toLowerCase().indexOf(searchQuery) !== -1;
        var show = matchesCategory && matchesSearch;
        card.classList.toggle("is-hidden", !show);
        if (show) visible++;
      });
      if (emptyState) emptyState.hidden = visible !== 0;
    }

    filterBar.addEventListener("click", function (e) {
      var chip = e.target.closest(".filter-chip");
      if (!chip) return;
      chips.forEach(function (c) {
        c.classList.toggle("is-active", c === chip);
      });
      activeCategory = chip.getAttribute("data-filter");
      applyFilters();
    });

    if (searchInput) {
      searchInput.addEventListener("input", function () {
        searchQuery = searchInput.value.trim().toLowerCase();
        applyFilters();
      });
    }
  }

  /* ---------- Contact form validation ---------- */
  var form = document.querySelector("form.form");
  if (!form) return;

  var statusEl = form.querySelector(".form-status");

  /* Pre-fill the subject from a ?subject= query param (set by the
     "Get started" buttons on the Services page). Only accepts values
     that actually exist as options in the dropdown. */
  (function prefillSubject() {
    var subject = form.elements["subject"];
    if (!subject) return;
    var params = new URLSearchParams(window.location.search);
    var wanted = params.get("subject");
    if (!wanted) return;
    var options = Array.prototype.slice.call(subject.options);
    var match = options.filter(function (o) {
      return o.value && o.value === wanted;
    })[0];
    if (match) {
      subject.value = match.value;
    }
  })();

  var validators = {
    name: function (v) {
      if (!v.trim()) return "Please enter your name.";
      if (v.trim().length < 2) return "Please enter your full name.";
      return "";
    },
    email: function (v) {
      if (!v.trim()) return "Please enter your email address.";
      // Simple, permissive email check
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()))
        return "Please enter a valid email address.";
      return "";
    },
    phone: function (v) {
      // Optional field, only validate if something was typed
      if (!v.trim()) return "";
      var digits = v.replace(/[^0-9]/g, "");
      if (digits.length < 10) return "Please enter a valid phone number.";
      return "";
    },
    subject: function (v) {
      if (!v) return "Please select a subject.";
      return "";
    },
    message: function (v) {
      if (!v.trim()) return "Please enter a message.";
      if (v.trim().length < 10) return "Please add a little more detail.";
      return "";
    }
  };

  function fieldWrap(el) {
    return el.closest(".field");
  }

  function setError(el, msg) {
    var wrap = fieldWrap(el);
    if (!wrap) return;
    var errEl = wrap.querySelector(".field-error");
    if (msg) {
      wrap.classList.add("has-error");
      if (errEl) errEl.textContent = msg;
      el.setAttribute("aria-invalid", "true");
    } else {
      wrap.classList.remove("has-error");
      if (errEl) errEl.textContent = "";
      el.removeAttribute("aria-invalid");
    }
  }

  function validateField(el) {
    var fn = validators[el.name];
    if (!fn) return true;
    var msg = fn(el.value);
    setError(el, msg);
    return !msg;
  }

  // Live: clear/refresh error once the user has interacted
  Object.keys(validators).forEach(function (name) {
    var el = form.elements[name];
    if (!el) return;
    el.addEventListener("blur", function () {
      validateField(el);
    });
    el.addEventListener("input", function () {
      if (fieldWrap(el).classList.contains("has-error")) validateField(el);
    });
    el.addEventListener("change", function () {
      validateField(el);
    });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var firstInvalid = null;
    var allValid = true;

    Object.keys(validators).forEach(function (name) {
      var el = form.elements[name];
      if (!el) return;
      var ok = validateField(el);
      if (!ok) {
        allValid = false;
        if (!firstInvalid) firstInvalid = el;
      }
    });

    if (!allValid) {
      if (statusEl) {
        statusEl.textContent = "Please correct the highlighted fields.";
        statusEl.className = "form-status is-error";
      }
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    submitToFormspree();
  });

  /* ---------- Submission (Formspree, via fetch) ----------
     Posted in the background so the visitor stays on the page and
     keeps the inline error/status styling above. The form's action
     attribute holds the endpoint, so if this script ever fails to
     load the browser still submits it the ordinary way. */
  function submitToFormspree() {
    var submitBtn = form.querySelector('button[type="submit"]');
    var originalLabel = submitBtn ? submitBtn.textContent : "";

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Sending…";
    }
    if (statusEl) {
      statusEl.textContent = "Sending your message…";
      statusEl.className = "form-status";
    }

    function restoreButton() {
      if (!submitBtn) return;
      submitBtn.disabled = false;
      submitBtn.textContent = originalLabel;
    }

    function fail(msg) {
      restoreButton();
      if (statusEl) {
        statusEl.textContent = msg;
        statusEl.className = "form-status is-error";
      }
    }

    // Give the notification email a subject worth reading in an inbox,
    // rather than every enquiry arriving under an identical heading.
    var payload = new FormData(form);
    var chosen = form.elements["subject"] ? form.elements["subject"].value : "";
    var who = form.elements["name"] ? form.elements["name"].value.trim() : "";
    payload.set(
      "_subject",
      "Website enquiry" +
        (chosen ? " — " + chosen : "") +
        (who ? " (" + who + ")" : "")
    );

    fetch(form.action, {
      method: "POST",
      body: payload,
      headers: { Accept: "application/json" }
    })
      .then(function (res) {
        return res.json().then(function (data) {
          return { ok: res.ok, data: data };
        });
      })
      .then(function (result) {
        if (result.ok) {
          form.reset();
          restoreButton();
          if (statusEl) {
            statusEl.textContent =
              "Thank you. Your message has been sent — we'll reply within one working day.";
            statusEl.className = "form-status is-success";
          }
          return;
        }
        // Formspree returns { errors: [{ field, message }] } on rejection.
        var errors = (result.data && result.data.errors) || [];
        errors.forEach(function (err) {
          var el = err.field && form.elements[err.field];
          if (el) setError(el, err.message);
        });
        fail(
          errors.length
            ? "Please correct the highlighted fields."
            : "Sorry, your message could not be sent. Please email us instead."
        );
      })
      .catch(function () {
        fail(
          "Sorry, your message could not be sent. Please check your connection, or email us instead."
        );
      });
  }
})();
