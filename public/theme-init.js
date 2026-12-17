(function () {
  try {
    var saved = localStorage.getItem("hunarho-theme");
    var prefersDark =
      saved === "dark" ||
      (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", prefersDark);
  } catch (e) {
    // Ignore storage access errors
  }
})();
