const heroArt = document.querySelector(".hero-art");
const heroFigure = document.querySelector("#heroFigureButton");
const heroReaction = document.querySelector("#heroReaction");
const mixerFigure = document.querySelector("#mixerFigure");
const mixerResult = document.querySelector("#mixerResult");
const useMixerIdea = document.querySelector("#useMixerIdea");
const randomizeMixer = document.querySelector("#randomizeMixer");
const priceChoice = document.querySelector("#priceChoice");
const usePriceChoice = document.querySelector("#usePriceChoice");
const transformRange = document.querySelector("#transformRange");
const comparison = document.querySelector("#comparison");
const transformStatus = document.querySelector("#transformStatus");
const orderMeterBar = document.querySelector("#orderMeterBar");
const orderMeterValue = document.querySelector("#orderMeterValue");
const orderMeterText = document.querySelector("#orderMeterText");

const mixerState = { hero: "робот", color: "фиолетовый", detail: "с короной" };
const mixerVisual = { color: "violet", detail: "crown" };
const moods = [
  ["pink", "Розовый характер: смелый и заметный"],
  ["violet", "Фиолетовый характер: космический и загадочный"],
  ["mint", "Мятный характер: спокойный и дружелюбный"]
];
let moodIndex = 0;

heroFigure?.addEventListener("click", () => {
  moodIndex = (moodIndex + 1) % moods.length;
  heroFigure.dataset.mood = moods[moodIndex][0];
  heroReaction.textContent = moods[moodIndex][1];
  heroFigure.animate(
    [{ transform: "scale(.9) rotate(-5deg)" }, { transform: "scale(1.06) rotate(5deg)" }, { transform: "scale(1) rotate(0)" }],
    { duration: 420, easing: "cubic-bezier(.2,.9,.3,1)" }
  );
});

heroArt?.addEventListener("pointermove", event => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const rect = heroArt.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width - .5;
  const y = (event.clientY - rect.top) / rect.height - .5;
  heroArt.style.setProperty("--tilt-x", `${x * 12}deg`);
  heroArt.style.setProperty("--tilt-y", `${y * -10}deg`);
});

heroArt?.addEventListener("pointerleave", () => {
  heroArt.style.setProperty("--tilt-x", "0deg");
  heroArt.style.setProperty("--tilt-y", "0deg");
});

document.querySelectorAll("[data-mixer-group]").forEach(group => {
  const key = group.dataset.mixerGroup;
  group.querySelectorAll("button").forEach(button => button.addEventListener("click", () => {
    group.querySelectorAll("button").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    mixerState[key] = button.dataset.value;
    if (button.dataset.color) mixerVisual.color = button.dataset.color;
    if (button.dataset.detail) mixerVisual.detail = button.dataset.detail;
    updateMixer();
  }));
});

function updateMixer() {
  if (!mixerFigure || !mixerResult) return;
  mixerFigure.dataset.color = mixerVisual.color;
  mixerFigure.dataset.detail = mixerVisual.detail;
  mixerFigure.dataset.hero = mixerState.hero;
  const text = `${capitalize(mixerState.color)} ${mixerState.hero} ${mixerState.detail}`;
  mixerResult.textContent = text;
  mixerFigure.animate([{ transform: "scale(.86) rotate(-4deg)" }, { transform: "scale(1.04) rotate(3deg)" }, { transform: "scale(1) rotate(0)" }], { duration: 360, easing: "ease-out" });
}

useMixerIdea?.addEventListener("click", () => {
  const descriptionRadio = document.querySelector('input[name="sourceType"][value="description"]');
  const descriptionInput = document.querySelector("#descriptionInput");
  if (!descriptionRadio || !descriptionInput) return;
  descriptionRadio.checked = true;
  descriptionRadio.dispatchEvent(new Event("change", { bubbles: true }));
  descriptionInput.value = `${capitalize(mixerState.color)} ${mixerState.hero} ${mixerState.detail}. Сделай его объёмным и выразительным.`;
  descriptionInput.dispatchEvent(new Event("input", { bubbles: true }));
  document.querySelector("#order")?.scrollIntoView({ behavior: "smooth", block: "start" });
  setTimeout(() => descriptionInput.focus({ preventScroll: true }), 550);
});

randomizeMixer?.addEventListener("click", () => {
  document.querySelectorAll("[data-mixer-group]").forEach(group => {
    const buttons = [...group.querySelectorAll("button")];
    const button = buttons[Math.floor(Math.random() * buttons.length)];
    button.click();
  });
  randomizeMixer.textContent = "Ещё случайнее";
});

document.querySelectorAll(".step-more").forEach(button => button.addEventListener("click", () => {
  const tip = button.nextElementSibling;
  const open = button.getAttribute("aria-expanded") === "true";
  button.setAttribute("aria-expanded", String(!open));
  button.textContent = open ? "Показать подсказку" : "Скрыть подсказку";
  if (tip) tip.hidden = open;
}));

document.querySelectorAll(".price").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".price").forEach(item => {
    item.classList.toggle("selected", item === button);
    item.setAttribute("aria-pressed", String(item === button));
  });
  if (priceChoice) priceChoice.textContent = `Выбрано: ${button.dataset.pack}`;
}));

usePriceChoice?.addEventListener("click", () => document.querySelector("#order")?.scrollIntoView({ behavior: "smooth", block: "start" }));

transformRange?.addEventListener("input", () => {
  const value = Number(transformRange.value);
  comparison?.style.setProperty("--split", `${value}%`);
  if (transformStatus) transformStatus.textContent = value < 35
    ? "Пока больше похоже на эскиз"
    : value < 70
      ? "Форма уже становится объёмной"
      : "Готово: почти настоящая 3D-фигурка";
});

let canvasUsed = false;
document.querySelector("#drawingCanvas")?.addEventListener("pointerup", () => { canvasUsed = true; updateOrderMeter(); });
document.querySelector("#orderForm")?.addEventListener("input", updateOrderMeter);
document.querySelector("#orderForm")?.addEventListener("change", updateOrderMeter);
updateOrderMeter();

function updateOrderMeter() {
  const source = document.querySelector('input[name="sourceType"]:checked')?.value;
  const hasIdea = source === "description"
    ? Boolean(document.querySelector("#descriptionInput")?.value.trim())
    : source === "drawing"
      ? canvasUsed
      : Boolean(document.querySelector("#imageInput")?.files?.length);
  const printChosen = Boolean(document.querySelector('input[name="printChoice"]:checked'));
  const value = 20 + (hasIdea ? 50 : 0) + (printChosen ? 30 : 0);
  if (orderMeterBar) orderMeterBar.style.width = `${value}%`;
  if (orderMeterValue) orderMeterValue.textContent = `${value}%`;
  if (orderMeterText) orderMeterText.textContent = hasIdea ? "Можно отправлять заказ" : source === "description" ? "Напиши идею фигурки" : source === "drawing" ? "Нарисуй фигурку" : "Добавь картинку";
  document.querySelector(".order-meter")?.classList.toggle("complete", value === 100);
}

document.addEventListener("pointerdown", event => {
  if (!event.target.closest("button,.button,.price")) return;
  const burst = document.createElement("span");
  burst.className = "click-burst";
  burst.textContent = "✦";
  burst.style.left = `${event.clientX}px`;
  burst.style.top = `${event.clientY}px`;
  document.body.append(burst);
  setTimeout(() => burst.remove(), 650);
});

if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add("revealed");
      observer.unobserve(entry.target);
    }
  }), { threshold: .12 });
  document.querySelectorAll(".idea-lab,.transform-lab,.steps,.pricing,.order-section").forEach(section => {
    section.classList.add("reveal-ready");
    observer.observe(section);
  });
}

function capitalize(value) {
  return value.charAt(0).toLocaleUpperCase("ru-RU") + value.slice(1);
}
