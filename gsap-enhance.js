/* UNIQUE ANIMATION: Government Form Annexure — panels land with a
   rubber-stamp slam (scale 1.15 -> 1, rotation -2deg, power4), and
   form rows feed in stepwise like paper into a typewriter.
   Safe: no-op without GSAP / reduced-motion, never hides content in CSS,
   transform/opacity only, idempotent. */
(function () {
  "use strict";
  if (typeof window === "undefined") return;
  if (window.__uniqueAnimDone) return;
  window.__uniqueAnimDone = true;

  var gsap = window.gsap;
  if (!gsap) return; // CDN failed: page stays exactly as it was.
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var hasST = typeof window.ScrollTrigger !== "undefined";
  if (hasST) gsap.registerPlugin(window.ScrollTrigger);

  function visible(el) {
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function usable(els) {
    return [].slice.call(els).filter(function (el) {
      return visible(el) && !el.closest("[hidden], .modal, dialog");
    });
  }

  /* Stamp-slam: oversized + tilted, slammed flat with power4. */
  function stampIn(els, delay) {
    gsap.fromTo(els,
      { scale: 1.15, rotation: -2, autoAlpha: 0 },
      {
        scale: 1, rotation: 0, autoAlpha: 1,
        duration: 0.42, stagger: 0.14, ease: "power4.out",
        delay: delay || 0,
        clearProps: "transform,opacity,visibility"
      });
  }

  /* Typewriter feed: rows step up into place, line by line. */
  function feedIn(els, delay) {
    gsap.fromTo(els,
      { y: 16, autoAlpha: 0 },
      {
        y: 0, autoAlpha: 1,
        duration: 0.28, stagger: 0.055, ease: "power1.out",
        delay: delay || 0,
        clearProps: "transform,opacity,visibility"
      });
  }

  function run() {
    var head = usable(document.querySelectorAll(".topbar, .hero"));
    if (head.length) stampIn(head, 0);

    var cells = usable(document.querySelectorAll(".hero .eyebrow, .hero h1, .hero .sub, .hero .hstat"));
    if (cells.length) feedIn(cells, 0.3);

    var chips = usable(document.querySelectorAll(".presets .chip"));
    if (chips.length) stampIn(chips, 0.55);

    var panels = usable(document.querySelectorAll(".panel"));
    var first = panels.slice(0, 2);
    var rest = panels.slice(2);
    if (first.length) stampIn(first, 0.7);

    var rows = usable(document.querySelectorAll(
      ".inputs .field, .inputs .toggle-field, .regime, .actions .btn"
    ));
    if (rows.length) feedIn(rows, 1.05);

    if (hasST && rest.length) {
      gsap.set(rest, { scale: 1.15, rotation: -2, autoAlpha: 0 });
      window.ScrollTrigger.batch(rest, {
        start: "top 94%",
        once: true,
        onEnter: function (batch) {
          gsap.to(batch, {
            scale: 1, rotation: 0, autoAlpha: 1,
            duration: 0.42, stagger: 0.14, ease: "power4.out",
            overwrite: true,
            clearProps: "transform,opacity,visibility"
          });
        }
      });
      setTimeout(function () {
        rest.forEach(function (el) {
          if (gsap.getProperty(el, "opacity") === 0) {
            gsap.set(el, { clearProps: "transform,opacity,visibility" });
          }
        });
      }, 3500);
    } else if (rest.length) {
      stampIn(rest, 1.2);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }
})();
