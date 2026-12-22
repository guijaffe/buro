// Управление предпросмотром остаётся в редакторе и не попадает в сборку сайта.
export function setupPreview(frame, { tab, indices, back }) {
  const doc = frame.contentDocument;
  const view = frame.contentWindow;
  if (!doc) return;

  doc.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link) return;
    event.preventDefault();
    const href = link.getAttribute("href");
    if (!href.startsWith("#")) return;
    const anchor = doc.getElementById(href.slice(1));
    if (anchor)
      view.scrollBy({
        top: anchor.getBoundingClientRect().top,
        behavior: "smooth",
      });
  });

  if (tab === "services") {
    const item = doc.querySelectorAll("[data-service]")[indices.services];
    if (item) item.open = true;
  }
  if (tab === "cards") {
    doc.querySelector("[data-album]")?.dispatchEvent(
      new CustomEvent("album:show", {
        detail: { index: indices.cards, flipped: back },
      }),
    );
  }
  const id = {
    cards: "card",
    services: "services",
    opening: "opening",
    about: "about",
  }[tab];
  const box = (
    tab === "services"
      ? doc.querySelectorAll("[data-service]")[indices.services]
      : doc.getElementById(id)
  )?.getBoundingClientRect();
  const top = box
    ? view.scrollY + box.top - Math.max(0, (view.innerHeight - box.height) / 2)
    : 0;
  view.scrollTo({ top, behavior: "instant" });
}
