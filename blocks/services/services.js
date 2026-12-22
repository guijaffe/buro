function initServices(section) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const rows = section.querySelectorAll(".services__item");
  const easing = "cubic-bezier(.2,.72,.24,1)";

  // В редакторе сразу показываем выбранную услугу.
  if (
    !reduced.matches &&
    window.self === window.top &&
    "IntersectionObserver" in window
  ) {
    const observer = new IntersectionObserver((entries) => {
      let delay = 0;
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        if (reduced.matches || target.matches(":focus-within, [open]"))
          continue;
        const heading = target.classList.contains("services__intro");
        const reveal = target.animate(
          [
            {
              opacity: 0,
              transform: heading ? "translateY(22px)" : "translateX(16px)",
            },
            { opacity: 1, transform: "none" },
          ],
          {
            duration: heading ? 510 : 360,
            delay: heading ? 0 : delay,
            easing,
            fill: "backwards",
          },
        );
        if (!heading) delay = Math.min(210, delay + 42);
        target.addEventListener("focusin", () => reveal.cancel(), {
          once: true,
        });
      }
    });
    observer.observe(section.querySelector(".services__intro"));
    rows.forEach((row) => observer.observe(row));
  }

  for (const row of rows) {
    const body = row.querySelector(".services__body");
    const summary = row.querySelector("summary");
    let animation;
    let expanding;
    summary.addEventListener("click", (event) => {
      if (reduced.matches || !body.animate) return;
      event.preventDefault();
      expanding = animation ? !expanding : !row.open;
      const height = row.open ? body.getBoundingClientRect().height : 0;
      const opacity = row.open ? getComputedStyle(body).opacity : 0;
      animation?.cancel();
      row.open = true;
      animation = body.animate(
        [
          { height: height + "px", opacity },
          {
            height: (expanding ? body.scrollHeight : 0) + "px",
            opacity: expanding ? 1 : 0,
          },
        ],
        { duration: expanding ? 320 : 230, easing },
      );
      animation.onfinish = () => {
        row.open = expanding;
        animation = null;
      };
    });
  }
}
document.querySelectorAll(".services").forEach(initServices);
