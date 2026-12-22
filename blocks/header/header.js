const menu = document.querySelector(".header__menu");
const nav = document.querySelector(".header__nav");
if (menu && nav) {
  const toggle = (open) => {
    menu.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("header__nav--open", open);
    menu.textContent = open ? "Закрыть" : "Меню";
  };
  menu.addEventListener("click", () =>
    toggle(menu.getAttribute("aria-expanded") !== "true"),
  );
  document.addEventListener("click", (e) => {
    if (
      menu.getAttribute("aria-expanded") === "true" &&
      !menu.contains(e.target)
    )
      toggle(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      toggle(false);
      menu.focus();
    }
  });
}

const cities = document.querySelector(".header__cities");
if (cities) {
  function dismiss(event) {
    if (cities.open && !cities.contains(event.target)) cities.open = false;
  }
  document.addEventListener("click", dismiss);
  document.addEventListener("focusin", dismiss);
  cities.querySelector("a").addEventListener("click", () => {
    cities.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && cities.open) {
      cities.open = false;
      cities.querySelector("summary").focus();
    }
  });
}
