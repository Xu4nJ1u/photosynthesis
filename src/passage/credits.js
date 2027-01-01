// The WebGL loop stops on black. Only a single compositor animation remains.
export function rollCredits(container, onEnd) {
  const reel = container.querySelector("[data-roll]");
  const delay = 3000;
  container.hidden = false;
  let animation,
    paused = false;
  function sync() {
    if (paused || document.hidden) animation.pause();
    else animation.play();
  }
  function layout() {
    const elapsed = animation?.currentTime ?? 0;
    const progress = animation?.effect.getComputedTiming().progress ?? 0;
    animation?.cancel();
    const start = container.clientHeight;
    const end = -reel.offsetHeight - 2;
    const speed = parseFloat(getComputedStyle(reel).fontSize) * 3.55;
    const duration = (1000 * (start - end)) / speed;
    animation = reel.animate(
      [
        { transform: `translateY(${start}px)` },
        { transform: `translateY(${end}px)` },
      ],
      { duration, delay, easing: "linear", fill: "both" },
    );
    animation.currentTime = Math.min(elapsed, delay) + progress * duration;
    animation.onfinish = finish;
    sync();
  }
  function toggle(e) {
    if (
      e.type === "keydown" &&
      (e.code !== "Space" || e.repeat || e.altKey || e.ctrlKey || e.metaKey)
    )
      return;
    if (animation.currentTime < delay) return;
    e.preventDefault();
    paused = !paused;
    sync();
  }
  function finish() {
    window.removeEventListener("resize", layout);
    window.removeEventListener("keydown", toggle);
    document.removeEventListener("visibilitychange", sync);
    container.removeEventListener("click", toggle);
    container.hidden = true;
    animation.cancel();
    onEnd();
  }
  layout();
  window.addEventListener("resize", layout);
  window.addEventListener("keydown", toggle);
  document.addEventListener("visibilitychange", sync);
  container.addEventListener("click", toggle);
}
