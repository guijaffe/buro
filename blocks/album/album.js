function initAlbum(root) {
  const part = (name) => root.querySelector(`[data-${name}]`);
  const { cards, catalog } = JSON.parse(part("album-data").textContent);
  const card = part("card");
  const photo = part("photo");
  const sheets = root.querySelectorAll("[data-sheet]");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const picker = part("picker");
  const grid = part("grid");
  const browse = document.querySelector(
    '[data-browse][aria-controls="' + picker.id + '"]',
  );
  let current = 0;
  let touchStart;

  function setFlipped(flipped) {
    card.setAttribute("aria-pressed", flipped);
    part("front").setAttribute("aria-hidden", flipped);
    part("back").setAttribute("aria-hidden", !flipped);
    part("flip").textContent = flipped ? catalog.back : catalog.front;
  }

  function show(index, flipped = false) {
    current = (index + cards.length) % cards.length;
    const item = cards[current];
    photo.src = item.image;
    photo.alt = item.alt;
    part("name").textContent = item.title;
    part("summary").textContent = item.summary || "";
    card.setAttribute(
      "aria-label",
      item.title + ". " + (item.summary || "") + ". Перевернуть карточку",
    );
    [...grid.children].forEach((choice, i) =>
      choice.setAttribute("aria-pressed", i === current),
    );
    part("tip").textContent = item.tip;
    part("request").textContent = item.request;
    part("count").textContent = [current + 1, cards.length]
      .map((n) => String(n).padStart(2, "0"))
      .join(" / ");
    sheets.forEach((sheet, i) => {
      const next = cards[(current + i + 1) % cards.length];
      sheet.style.setProperty("--image", `url("${next.image}")`);
    });
    setFlipped(flipped);
  }

  function move(direction) {
    if (cards.length < 2) return;
    show(current + direction);
    if (!reducedMotion.matches) {
      card.animate(
        [
          {
            transform: `translateX(${direction * 15}%) rotate(${direction * 6}deg)`,
            opacity: 0.45,
          },
          { transform: "none", opacity: 1 },
        ],
        { duration: 340, easing: "ease-out" },
      );
    }
  }

  function createChoice(item, index) {
    const choice = document.createElement("button");
    choice.className = "album__choice";
    const image = new Image();
    image.className = "album__thumbnail";
    image.src = item.image;
    image.alt = "";
    const title = document.createElement("span");
    title.className = "album__choice-name";
    title.textContent = item.title;
    const summary = document.createElement("span");
    summary.className = "album__summary";
    summary.textContent = item.summary || "";
    choice.append(image, title, summary);
    choice.addEventListener("click", () => {
      show(index);
      picker.close();
      card.focus({ preventScroll: true });
      root.scrollIntoView({
        block: "nearest",
        behavior: reducedMotion.matches ? "instant" : "smooth",
      });
    });
    return choice;
  }

  grid.append(...cards.map(createChoice));
  browse?.addEventListener("click", () => picker.showModal());
  picker.addEventListener("click", (event) => {
    if (event.target !== picker) return;
    const rect = picker.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      picker.close();
  });

  const toggle = () => setFlipped(card.getAttribute("aria-pressed") !== "true");
  card.addEventListener("click", toggle);
  part("flip").addEventListener("click", toggle);
  for (const [name, direction] of [
    ["prev", -1],
    ["next", 1],
  ]) {
    part(name).disabled = cards.length === 1;
    part(name).addEventListener("click", () => move(direction));
  }
  card.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") move(1);
    if (event.key === "ArrowLeft") move(-1);
  });
  card.addEventListener(
    "touchstart",
    (event) => {
      touchStart = event.touches[0].clientX;
    },
    { passive: true },
  );
  card.addEventListener(
    "touchend",
    (event) => {
      const delta = touchStart - event.changedTouches[0].clientX;
      if (Math.abs(delta) > 45) {
        event.preventDefault();
        move(Math.sign(delta));
      }
    },
    { passive: false },
  );
  root.addEventListener("album:show", ({ detail }) =>
    show(detail.index, detail.flipped),
  );
  show(0);
}

document.querySelectorAll("[data-album]").forEach(initAlbum);
