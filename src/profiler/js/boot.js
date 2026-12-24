// Runs before the page is drawn, so the chosen theme is there from the first frame.
(function () {
  try {
    var theme = localStorage.getItem("willow-theme");
    if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
  } catch (e) { /* storage can be switched off */ }
  if (location.protocol === "file:") {
    document.addEventListener("DOMContentLoaded", function () {
      document.querySelector(".booting").textContent =
        "Browsers don't run this page straight from a folder. Run “node serve.mjs” in tools/profiler and open the address it prints, or make the single-file version with “node standalone.mjs”.";
    });
  }
})();
