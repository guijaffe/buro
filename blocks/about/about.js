function initStudio(studio) {
  if (
    !studio ||
    window.self !== window.top ||
    !("IntersectionObserver" in window)
  )
    return;

  // Повторяем сцену только после полного выхода панно за край экрана.
  studio.classList.add("studio--waiting");
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) studio.classList.add("studio--waiting");
        else if (entry.intersectionRatio >= 0.15)
          studio.classList.remove("studio--waiting");
      }
    },
    { threshold: [0, 0.15] },
  );
  observer.observe(studio);
}

initStudio(document.querySelector(".studio"));
