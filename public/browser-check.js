/*
 * DawaSaathi browser support check (b2). Deliberately ES5 so that it runs and explains
 * itself even where the app's own code cannot parse. The support floor is Chrome 85 /
 * Samsung Internet 14 / Safari 14 / Firefox 90 (package.json "browserslist"). If a
 * feature the app needs is missing, the page is replaced by a plain message in the
 * page's language and English. No data is collected or sent.
 */
(function () {
  "use strict";
  var w = window;
  function has(test) {
    try { return Boolean(test()); } catch (e) { return false; }
  }
  var checks = [
    function () { return typeof "".replaceAll === "function"; },
    function () { return typeof w.BigInt === "function"; },
    function () { return typeof Object.fromEntries === "function"; },
    function () { return typeof [].flatMap === "function"; },
    function () { return typeof w.Promise === "function" && typeof Promise.prototype["finally"] === "function"; },
    function () { return typeof w.fetch === "function"; },
    function () { return typeof w.TextDecoder === "function"; },
    function () { return typeof w.AbortController === "function"; },
    function () { return Boolean(w.crypto && typeof w.crypto.getRandomValues === "function"); },
    function () { return typeof w.Intl === "object" && Boolean(new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata" })); }
  ];
  var missing = 0;
  for (var i = 0; i < checks.length; i += 1) { if (!has(checks[i])) { missing += 1; } }
  w.__dawasaathiTooOld = missing > 0;
  if (missing === 0) { return; }
  var text = {
    en: "Your browser is too old for DawaSaathi. Please update Chrome, or open this page in a newer browser.",
    hi: "\u0906\u092a\u0915\u093e \u092c\u094d\u0930\u093e\u0909\u091c\u093c\u0930 DawaSaathi \u0915\u0947 \u0932\u093f\u090f \u092c\u0939\u0941\u0924 \u092a\u0941\u0930\u093e\u0928\u093e \u0939\u0948\u0964 \u0915\u0943\u092a\u092f\u093e Chrome \u0905\u092a\u0921\u0947\u091f \u0915\u0930\u0947\u0902, \u092f\u093e \u092f\u0939 \u092a\u0947\u091c \u0915\u093f\u0938\u0940 \u0928\u090f \u092c\u094d\u0930\u093e\u0909\u091c\u093c\u0930 \u092e\u0947\u0902 \u0916\u094b\u0932\u0947\u0902\u0964",
    ta: "\u0b89\u0b99\u0bcd\u0b95\u0bb3\u0bcd \u0b89\u0bb2\u0bbe\u0bb5\u0bbf DawaSaathi-\u0b95\u0bcd\u0b95\u0bc1 \u0bae\u0bbf\u0b95\u0bb5\u0bc1\u0bae\u0bcd \u0baa\u0bb4\u0bc8\u0baf\u0ba4\u0bc1. Chrome-\u0b90\u0baa\u0bcd \u0baa\u0bc1\u0ba4\u0bc1\u0baa\u0bcd\u0baa\u0bbf\u0b95\u0bcd\u0b95\u0bb5\u0bc1\u0bae\u0bcd, \u0b85\u0bb2\u0bcd\u0bb2\u0ba4\u0bc1 \u0b87\u0ba8\u0bcd\u0ba4\u0baa\u0bcd \u0baa\u0b95\u0bcd\u0b95\u0ba4\u0bcd\u0ba4\u0bc8 \u0baa\u0bc1\u0ba4\u0bbf\u0baf \u0b89\u0bb2\u0bbe\u0bb5\u0bbf\u0baf\u0bbf\u0bb2\u0bcd \u0ba4\u0bbf\u0bb1\u0b95\u0bcd\u0b95\u0bb5\u0bc1\u0bae\u0bcd.",
    bn: "\u0986\u09aa\u09a8\u09be\u09b0 \u09ac\u09cd\u09b0\u09be\u0989\u099c\u09be\u09b0\u099f\u09bf DawaSaathi-\u09b0 \u099c\u09a8\u09cd\u09af \u0996\u09c1\u09ac \u09aa\u09c1\u09b0\u09a8\u09cb\u0964 Chrome \u0986\u09aa\u09a1\u09c7\u099f \u0995\u09b0\u09c1\u09a8, \u0985\u09a5\u09ac\u09be \u098f\u0987 \u09aa\u09c7\u099c\u099f\u09bf \u09a8\u09a4\u09c1\u09a8 \u0995\u09cb\u09a8\u09cb \u09ac\u09cd\u09b0\u09be\u0989\u099c\u09be\u09b0\u09c7 \u0996\u09c1\u09b2\u09c1\u09a8\u0964",
    te: "\u0c2e\u0c40 \u0c2c\u0c4d\u0c30\u0c4c\u0c1c\u0c30\u0c4d DawaSaathi \u0c15\u0c4b\u0c38\u0c02 \u0c1a\u0c3e\u0c32\u0c3e \u0c2a\u0c3e\u0c24\u0c26\u0c3f. \u0c26\u0c2f\u0c1a\u0c47\u0c38\u0c3f Chrome\u0c28\u0c41 \u0c05\u0c2a\u0c4d\u200c\u0c21\u0c47\u0c1f\u0c4d \u0c1a\u0c47\u0c2f\u0c02\u0c21\u0c3f, \u0c32\u0c47\u0c26\u0c3e \u0c08 \u0c2a\u0c47\u0c1c\u0c40\u0c28\u0c3f \u0c15\u0c4a\u0c24\u0c4d\u0c24 \u0c2c\u0c4d\u0c30\u0c4c\u0c1c\u0c30\u0c4d\u200c\u0c32\u0c4b \u0c24\u0c46\u0c30\u0c35\u0c02\u0c21\u0c3f.",
    mr: "\u0924\u0941\u092e\u091a\u093e \u092c\u094d\u0930\u093e\u0909\u091d\u0930 DawaSaathi \u0938\u093e\u0920\u0940 \u0916\u0942\u092a \u091c\u0941\u0928\u093e \u0906\u0939\u0947. \u0915\u0943\u092a\u092f\u093e Chrome \u0905\u092a\u0921\u0947\u091f \u0915\u0930\u093e, \u0915\u093f\u0902\u0935\u093e \u0939\u0947 \u092a\u0947\u091c \u0928\u0935\u0940\u0928 \u092c\u094d\u0930\u093e\u0909\u091d\u0930\u092e\u0927\u094d\u092f\u0947 \u0909\u0918\u0921\u093e.",
    kn: "\u0ca8\u0cbf\u0cae\u0ccd\u0cae \u0cac\u0ccd\u0cb0\u0ccc\u0cb8\u0cb0\u0ccd DawaSaathi \u0c97\u0cc6 \u0ca4\u0cc1\u0c82\u0cac\u0cbe \u0cb9\u0cb3\u0cc6\u0caf\u0ca6\u0cc1. \u0ca6\u0caf\u0cb5\u0cbf\u0c9f\u0ccd\u0c9f\u0cc1 Chrome \u0c85\u0ca8\u0ccd\u0ca8\u0cc1 \u0c85\u0caa\u0ccd\u200c\u0ca1\u0cc7\u0c9f\u0ccd \u0cae\u0cbe\u0ca1\u0cbf, \u0c85\u0ca5\u0cb5\u0cbe \u0c88 \u0caa\u0cc1\u0c9f\u0cb5\u0ca8\u0ccd\u0ca8\u0cc1 \u0cb9\u0cca\u0cb8 \u0cac\u0ccd\u0cb0\u0ccc\u0cb8\u0cb0\u0ccd\u200c\u0ca8\u0cb2\u0ccd\u0cb2\u0cbf \u0ca4\u0cc6\u0cb0\u0cc6\u0caf\u0cbf\u0cb0\u0cbf.",
    ml: "\u0d28\u0d3f\u0d19\u0d4d\u0d19\u0d33\u0d41\u0d1f\u0d46 \u0d2c\u0d4d\u0d30\u0d57\u0d38\u0d7c DawaSaathi-\u0d15\u0d4d\u0d15\u0d4d \u0d35\u0d33\u0d30\u0d46 \u0d2a\u0d34\u0d2f\u0d24\u0d3e\u0d23\u0d4d. \u0d26\u0d2f\u0d35\u0d3e\u0d2f\u0d3f Chrome \u0d05\u0d2a\u0d4d\u0d21\u0d47\u0d31\u0d4d\u0d31\u0d4d \u0d1a\u0d46\u0d2f\u0d4d\u0d2f\u0d41\u0d15, \u0d05\u0d32\u0d4d\u0d32\u0d46\u0d19\u0d4d\u0d15\u0d3f\u0d7d \u0d08 \u0d2a\u0d47\u0d1c\u0d4d \u0d2a\u0d41\u0d24\u0d3f\u0d2f \u0d2c\u0d4d\u0d30\u0d57\u0d38\u0d31\u0d3f\u0d7d \u0d24\u0d41\u0d31\u0d15\u0d4d\u0d15\u0d41\u0d15.",
    gu: "\u0aa4\u0aae\u0abe\u0ab0\u0ac1\u0a82 \u0aac\u0acd\u0ab0\u0abe\u0a89\u0a9d\u0ab0 DawaSaathi \u0aae\u0abe\u0a9f\u0ac7 \u0aac\u0ab9\u0ac1 \u0a9c\u0ac2\u0aa8\u0ac1\u0a82 \u0a9b\u0ac7. \u0a95\u0ac3\u0aaa\u0abe \u0a95\u0ab0\u0ac0\u0aa8\u0ac7 Chrome \u0a85\u0aaa\u0aa1\u0ac7\u0a9f \u0a95\u0ab0\u0acb, \u0a85\u0aa5\u0ab5\u0abe \u0a86 \u0aaa\u0ac7\u0a9c \u0aa8\u0ab5\u0abe \u0aac\u0acd\u0ab0\u0abe\u0a89\u0a9d\u0ab0\u0aae\u0abe\u0a82 \u0a96\u0acb\u0ab2\u0acb."
  };
  var match = /^\/(hi|ta|bn|te|mr|kn|ml|gu)(\/|$)/.exec(w.location.pathname);
  var lines = match ? [text[match[1]], text.en] : [text.en];
  function show() {
    var body = document.body;
    if (!body) { return; }
    while (body.firstChild) { body.removeChild(body.firstChild); }
    var box = document.createElement("main");
    box.setAttribute("role", "alert");
    box.style.cssText = "max-width:36rem;margin:3rem auto;padding:0 1rem;font:1.25rem/1.5 sans-serif;color:#111;background:#fff";
    for (var j = 0; j < lines.length; j += 1) {
      var p = document.createElement("p");
      p.appendChild(document.createTextNode(lines[j]));
      box.appendChild(p);
    }
    body.appendChild(box);
  }
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", show); } else { show(); }
})();
