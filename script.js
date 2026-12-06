const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const themeButton = document.querySelector("#theme");
const themeMeta = document.querySelector('meta[name="theme-color"]');

function applyTheme(dark) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  themeButton.setAttribute("aria-pressed", String(dark));
  themeMeta.content = dark ? "#2f2f34" : "#fcfcfd";
}

let savedDark = false;
try { savedDark = localStorage.getItem("portfolio-theme") === "dark"; } catch {}
applyTheme(savedDark);
themeButton.addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  applyTheme(dark);
  try { localStorage.setItem("portfolio-theme", dark ? "dark" : "light"); } catch {}
});

const introScreen = document.querySelector(".intro-screen");
try {
  if (!location.hash && !sessionStorage.getItem("seen-intro") && !reducedMotion.matches) {
    introScreen.hidden = false;
    sessionStorage.setItem("seen-intro", "1");
    setTimeout(() => { introScreen.hidden = true; }, 900);
  }
} catch {}

const menu = document.querySelector("#menu");
const navigation = document.querySelector("#navigation");
function setMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  navigation.classList.toggle("is-open", open);
}
menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
document.addEventListener("click", event => {
  if (event.target.closest("nav a") || !event.target.closest(".site-head")) setMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menu.focus();
  }
});
matchMedia("(max-width: 700px)").addEventListener("change", () => setMenu(false));

const links = [...navigation.querySelectorAll("a")];
const sections = links.map(link => document.querySelector(link.hash));
let scrollFrame = 0;
function markSection() {
  scrollFrame = 0;
  const marker = window.innerHeight * .4;
  let active = sections[0];
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= marker) active = section;
  }
  for (const link of links) {
    if (link.hash === "#" + active.id) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
function queueSectionUpdate() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(markSection);
}
window.addEventListener("scroll", queueSectionUpdate, { passive: true });
window.addEventListener("resize", queueSectionUpdate);
markSection();

const typed = document.querySelector("#typed-role");
const roles = [typed.textContent, "Full-stack developer", "Aspiring cloud engineer"];
let roleIndex = 0;
let length = roles[0].length;
let deleting = true;
let typingTimer;
let heroVisible = true;
function stepTyping() {
  const role = roles[roleIndex];
  length += deleting ? -1 : 1;
  typed.textContent = role.slice(0, length);
  let delay = deleting ? 32 : 65;
  if (length === 0) {
    roleIndex = (roleIndex + 1) % roles.length;
    deleting = false;
    delay = 200;
  } else if (length === role.length) {
    deleting = true;
    delay = 2800;
  }
  typingTimer = setTimeout(stepTyping, delay);
}
function updateTyping() {
  clearTimeout(typingTimer);
  if (reducedMotion.matches) {
    typed.textContent = roles[0];
    roleIndex = 0;
    length = roles[0].length;
    deleting = true;
  } else if (heroVisible && !document.hidden) {
    typingTimer = setTimeout(stepTyping, 2500);
  }
}
new IntersectionObserver(([entry]) => {
  heroVisible = entry.isIntersecting;
  updateTyping();
}).observe(document.querySelector(".hero"));
reducedMotion.addEventListener("change", updateTyping);
document.addEventListener("visibilitychange", updateTyping);

const reveal = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add(entry.target.matches(".stand-diagram") ? "in-view" : "arrived");
    reveal.unobserve(entry.target);
  }
}, { threshold: .3 });
document.querySelectorAll(".section-title, .stand-diagram").forEach(element => reveal.observe(element));

const copyButton = document.querySelector(".copy-email");
const emailAddress = document.querySelector("#email-address");
const copyStatus = document.querySelector("#copy-status");
copyButton.hidden = false;

copyButton.addEventListener("click", async () => {
  let copied = false;
  try {
    await navigator.clipboard.writeText(emailAddress.textContent);
    copied = true;
  } catch {
    const range = document.createRange();
    range.selectNodeContents(emailAddress);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copied = document.execCommand("copy");
    if (copied) selection.removeAllRanges();
  }
  copyStatus.textContent = copied
    ? "Email address copied."
    : "Email address selected. Use your device’s Copy command.";
});

function setUpSlider(track, controls, compactLayout) {
  const slides = [...track.children];
  const [previous, next] = controls.querySelectorAll("button");
  const status = controls.querySelector('[role="status"]');

  function currentIndex() {
    const spacing = slides[1].offsetLeft - slides[0].offsetLeft;
    return Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / spacing)));
  }

  function updateControls() {
    if (controls.hidden) return;
    const index = currentIndex();
    previous.setAttribute("aria-disabled", String(index === 0));
    next.setAttribute("aria-disabled", String(index === slides.length - 1));
    const count = (index + 1) + " of " + slides.length;
    if (status.textContent !== count) status.textContent = count;
  }

  function move(direction) {
    const slide = slides[currentIndex() + direction];
    if (slide) track.scrollLeft = slide.offsetLeft - slides[0].offsetLeft;
    updateControls();
  }

  previous.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  track.addEventListener("scroll", updateControls, { passive: true });
  track.addEventListener("keydown", event => {
    if (controls.hidden || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    move(event.key === "ArrowRight" ? 1 : -1);
  });

  function fit() {
    controls.hidden = Boolean(compactLayout && !compactLayout.matches);
    track.tabIndex = controls.hidden ? -1 : 0;
    updateControls();
  }
  new ResizeObserver(fit).observe(track);
  compactLayout?.addEventListener("change", fit);
  fit();
}

setUpSlider(document.querySelector("#skill-groups"), document.querySelector(".skill-controls"), matchMedia("(max-width: 700px)"));

function setUpAutoplay(gallery, advance) {
  const status = gallery.querySelector('[role="status"]');
  const hoverSupported = matchMedia("(hover: hover)");
  let visible = false;
  let timer;

  function schedule() {
    clearTimeout(timer);
    const paused = !visible || document.hidden || reducedMotion.matches ||
      gallery.matches(":focus-within") || (hoverSupported.matches && gallery.matches(":hover"));
    if (status) status.setAttribute("aria-live", paused ? "polite" : "off");
    if (paused) return;
    timer = setTimeout(() => {
      advance();
      schedule();
    }, 3000);
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .2;
    schedule();
  }, { threshold: .2 }).observe(gallery);
  gallery.addEventListener("pointerenter", schedule);
  gallery.addEventListener("pointerleave", schedule);
  gallery.addEventListener("focusin", schedule);
  gallery.addEventListener("focusout", () => queueMicrotask(schedule));
  gallery.addEventListener("scroll", schedule, { capture: true, passive: true });
  document.addEventListener("visibilitychange", schedule);
  reducedMotion.addEventListener("change", schedule);
}

function setUpProjectGallery(gallery) {
  const track = gallery.querySelector(".project-slides");
  const slides = [...track.children];
  const controls = gallery.querySelector(".project-controls");
  let destination = null;

  function move(direction) {
    const index = destination ?? Math.round(track.scrollLeft / track.clientWidth);
    destination = (index + direction + slides.length) % slides.length;
    const wrapping = Math.abs(index - destination) > 1;
    track.scrollTo({
      left: destination * track.clientWidth,
      behavior: reducedMotion.matches || wrapping ? "instant" : "smooth"
    });
  }

  track.addEventListener("scroll", () => {
    if (destination !== null && Math.abs(track.scrollLeft - destination * track.clientWidth) < 1) {
      destination = null;
    }
  }, { passive: true });
  // A swipe or trackpad gesture takes over from any button-initiated movement.
  track.addEventListener("pointerdown", () => { destination = null; });
  track.addEventListener("wheel", () => { destination = null; }, { passive: true });
  track.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    move(event.key === "ArrowRight" ? 1 : -1);
  });
  controls.querySelector(".project-previous").addEventListener("click", () => move(-1));
  controls.querySelector(".project-next").addEventListener("click", () => move(1));
  controls.hidden = false;
  setUpAutoplay(gallery, () => move(1));
}

document.querySelectorAll(".project-gallery").forEach(setUpProjectGallery);

function setUpAwardGallery() {
  const track = document.querySelector("#award-slides");
  const controls = document.querySelector(".award-controls");
  const dots = controls.querySelector(".award-dots");
  const status = controls.querySelector('[role="status"]');
  const originals = [...track.children];
  const count = originals.length;
  // Two bookends keep a neighbour visible even while crossing the last/first boundary.
  const bookends = 2;
  function copySlot(slot) {
    const copy = slot.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    return copy;
  }
  track.prepend(...originals.slice(-bookends).map(copySlot));
  track.append(...originals.slice(0, bookends).map(copySlot));
  const slots = [...track.children];
  const faces = slots.map(slot => slot.querySelector("figure"));
  faces.forEach(face => {
    const imagePath = face.querySelector("img").getAttribute("src");
    face.style.setProperty("--award-image", `url("${imagePath}")`);
  });
  let firstCentre = 0;
  let step = 0;
  let active = 0;
  let destination = null;
  let frame = 0;
  let settleTimer;

  function position() {
    return (track.scrollLeft - firstCentre) / step;
  }
  function realIndex(slotIndex) {
    return (slotIndex - bookends + count) % count;
  }
  function jumpTo(slotIndex) {
    track.scrollTo({ left: firstCentre + slotIndex * step, behavior: "instant" });
  }
  function render() {
    frame = 0;
    const centre = position();
    active = realIndex(Math.round(centre));
    faces.forEach((face, i) => {
      const offset = Math.max(-1, Math.min(1, i - centre));
      face.style.setProperty("--pull", (-10 * offset).toFixed(2) + "%");
      face.style.setProperty("--caption-opacity", (1 - Math.abs(offset)).toFixed(3));
      face.style.setProperty("--tilt", (-24 * offset).toFixed(2) + "deg");
      face.style.setProperty("--scale", (1 - Math.abs(offset) * .09).toFixed(4));
    });
    dots.querySelector('[aria-current="true"]')?.removeAttribute("aria-current");
    dots.children[active].setAttribute("aria-current", "true");
    const label = (active + 1) + " of " + count;
    if (status.textContent !== label) status.textContent = label;
  }
  function measure() {
    const start = slots[0].getBoundingClientRect();
    step = slots[1].getBoundingClientRect().left - start.left;
    firstCentre = start.left - track.getBoundingClientRect().left + track.scrollLeft
      + (start.width - track.clientWidth) / 2;
    destination = null;
    jumpTo(bookends + active);
    render();
  }
  function settle() {
    destination = null;
    const index = Math.round(position());
    if (index < bookends || index >= bookends + count) jumpTo(bookends + realIndex(index));
    render();
  }
  function goTo(index) {
    destination = index;
    track.scrollTo({
      left: firstCentre + index * step,
      behavior: reducedMotion.matches ? "instant" : "smooth"
    });
  }
  function advance(direction) {
    let from = destination ?? Math.round(position());
    if (!slots[from + direction]) {
      from = bookends + realIndex(from);
      jumpTo(from);
    }
    goTo(from + direction);
  }
  originals.forEach((slot, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", "Show " + slot.querySelector("h3").textContent);
    button.setAttribute("aria-controls", track.id);
    button.addEventListener("click", () => goTo(bookends + index));
    dots.append(button);
  });
  controls.querySelector(".award-previous").addEventListener("click", () => advance(-1));
  controls.querySelector(".award-next").addEventListener("click", () => advance(1));
  track.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    advance(event.key === "ArrowRight" ? 1 : -1);
  });
  track.addEventListener("scroll", () => {
    if (!frame) frame = requestAnimationFrame(render);
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settle, 150);
  }, { passive: true });
  controls.hidden = false;
  measure();
  new ResizeObserver(measure).observe(track);
  setUpAutoplay(controls.parentElement, () => advance(1));
}
setUpAwardGallery();
