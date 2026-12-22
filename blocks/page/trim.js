function initTrim(trim) {
  if (
    !trim ||
    self !== top ||
    !window.IntersectionObserver ||
    !window.ResizeObserver
  )
    return;

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const row = document.createElement("div");
  row.className = "page__trim-row";
  trim.append(row);

  // Смещаем рисунок на полповтора от центра, как у фонового SVG.
  function layout() {
    const size = trim.getBoundingClientRect().height;
    if (!size) return;
    const count = 8 * Math.ceil(trim.clientWidth / (8 * size) + 1);
    const half = count / 2;
    const visible = trim.clientWidth / size;
    const step = Math.min(42, 680 / visible);
    const tiles = document.createDocumentFragment();
    for (let i = -half; i < half; i++) {
      const tile = document.createElement("span");
      tile.className = "page__trim-tile";
      tile.style.setProperty("--piece", (i + 4 + count) % 8);
      tile.style.setProperty(
        "--delay",
        Math.max(0, (i + visible / 2) * step) + "ms",
      );
      tiles.append(tile);
    }
    row.replaceChildren(tiles);
  }

  // Полоса уже видна у нижнего края на широких экранах.
  // Запускаем волну, когда под ней покажется начало прайса.
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.intersectionRatio >= 0.99)
        row.classList.add("page__trim-row--wave");
      else if (!entry.isIntersecting || entry.boundingClientRect.top > 0)
        row.classList.remove("page__trim-row--wave");
    },
    { threshold: [0, 0.99], rootMargin: "0px 0px -24px 0px" },
  );
  const resize = new ResizeObserver(layout);
  function sync() {
    observer.disconnect();
    resize.disconnect();
    row.replaceChildren();
    row.classList.remove("page__trim-row--wave");
    if (motion.matches) return;
    resize.observe(trim);
    observer.observe(trim);
  }
  motion.addEventListener("change", sync);
  sync();
}
initTrim(document.querySelector(".page__trim"));
