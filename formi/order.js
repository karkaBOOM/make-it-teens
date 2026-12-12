const DATA_URL = "https://teens.make-it.kz/api/data/u-kdcgdyns";
const FILES_URL = "https://teens.make-it.kz/api/files/u-kdcgdyns";

const statusBadge = document.querySelector("#customerStatusBadge");
const orderTitle = document.querySelector("#customerOrderTitle");
const orderLead = document.querySelector("#customerOrderLead");
const orderDetails = document.querySelector("#customerOrderDetails");
const linkBox = document.querySelector("#customerLinkBox");
const progress = document.querySelector("#customerProgress");
const updated = document.querySelector("#customerUpdated");
const refreshButton = document.querySelector("#refreshStatusButton");
const modelCard = document.querySelector("#customerModelCard");
const modelImage = document.querySelector("#customerModelImage");
const downloadLink = document.querySelector("#customerDownloadLink");
const downloadNote = document.querySelector("#customerDownloadNote");
const statusMessage = document.querySelector("#customerStatusMessage");
const copyLinkButton = document.querySelector("#copyCustomerLinkButton");
const savePanel = document.querySelector("#orderSave");
const saveLogin = document.querySelector("#orderSaveLogin");
const saveButton = document.querySelector("#orderSaveButton");
const savedLink = document.querySelector("#orderSavedLink");
const saveMessage = document.querySelector("#orderSaveMessage");
const summaryCard = document.querySelector("#customerSummary");
const summaryText = document.querySelector("#customerSummaryText");
const summaryMeta = document.querySelector("#customerSummaryMeta");
const previewCard = document.querySelector("#customerPreview");
const previewImage = document.querySelector("#customerPreviewImage");

const accessKey = new URLSearchParams(window.location.search).get("key") || "";
const statusCollection = window.FormiOrderStatus.collectionName(accessKey);
const recentOrder = window.FormiOrderInfo.readRecent().find(order => order.key === accessKey);
let previewSrc = window.FormiOrderInfo.previewSource(recentOrder?.preview);
let refreshTimer = null;
let currentOrder;
let accountOrder;

refreshButton.addEventListener("click", () => loadOrderStatus());
copyLinkButton.addEventListener("click", copyCustomerLink);
saveButton.addEventListener("click", saveOrder);

if (statusCollection) {
  loadOrderStatus();
  refreshTimer = setInterval(() => {
    if (!document.hidden) loadOrderStatus(true);
  }, 5000);
} else {
  showInvalidLink();
}

async function loadOrderStatus(silent = false) {
  if (!silent) {
    refreshButton.disabled = true;
    statusMessage.textContent = "Проверяем статус…";
  }
  try {
    const snapshot = await window.FormiOrderStatus.load(accessKey) ?? await seedOrderStatus();
    if (!snapshot.status) throw new Error("Заказ по этой ссылке пока не найден.");
    renderOrder(snapshot);
    statusMessage.textContent = "";
  } catch (error) {
    if (!silent) statusMessage.textContent = `${error.message} Попробуй ещё раз через минуту.`;
  } finally {
    refreshButton.disabled = false;
  }
}

async function seedOrderStatus() {
  const snapshot = { status: "accepted", orderNumber: "—", printChoice: "self", createdAt: new Date().toISOString() };
  const response = await fetch(`${DATA_URL}/${encodeURIComponent(statusCollection)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(snapshot)
  });
  const data = await readJson(response);
  if (!response.ok || !data.ok) throw new Error("Не получилось восстановить страницу заказа.");
  return snapshot;
}

function renderOrder(order) {
  currentOrder = order;
  if (savePanel.hidden) showSaveOption();
  const status = order.status;
  const label = window.FormiOrderStatus.labels[status];
  if (statusBadge.textContent !== label) statusBadge.textContent = label;
  const number = String(order.orderNumber || "—").slice(0, 16);
  orderTitle.textContent = number === "—" ? "Заказ" : `Заказ № ${number}`;
  orderLead.hidden = status !== "failed";
  orderLead.textContent = orderLead.hidden ? "" : "Владелец сможет запустить создание ещё раз.";
  renderProgress(status, order.printChoice === "self");

  const renderUrl = safeSharedFileUrl(order.renderShare);
  const stlUrl = safeSharedFileUrl(order.stlShare);
  const ready = status === "ready" && Boolean(stlUrl);
  modelCard.hidden = !ready;
  if (renderUrl) {
    modelImage.src = renderUrl;
    modelImage.hidden = false;
  } else {
    modelImage.hidden = true;
    modelImage.removeAttribute("src");
  }
  if (ready) configureDownload(stlUrl, order);
  renderSummary();
  renderPreview();
  updated.hidden = !order.createdAt;
  updated.textContent = order.createdAt ? `Обновлено: ${formatDate(order.createdAt)}` : "";
  if (ready && refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

function renderSummary() {
  const summary = accountOrder?.summary || recentOrder?.summary;
  const source = accountOrder?.sourceType || recentOrder?.sourceType;
  const printChoice = currentOrder.printChoice;
  const print = printChoice === "self" ? "Самостоятельная печать" : printChoice === "order" ? "Печать у Formi" : "";
  const sourceName = Object.hasOwn(window.FormiOrderInfo.sourceNames, source) ? window.FormiOrderInfo.sourceNames[source] : "";
  summaryText.textContent = summary || (sourceName ? `Фигурка ${sourceName.toLowerCase()}` : "Описание этого заказа здесь недоступно.");
  summaryMeta.textContent = print;
  summaryMeta.hidden = !print;
  summaryCard.hidden = false;
}

function renderPreview() {
  previewCard.hidden = !previewSrc || (!modelCard.hidden && !modelImage.hidden);
  if (previewSrc && previewImage.getAttribute("src") !== previewSrc) previewImage.src = previewSrc;
}

async function showSaveOption() {
  savePanel.hidden = false;
  if (!window.FormiAuth.currentUser()) {
    const url = orderLoginUrl();
    url.searchParams.set("action", "save");
    saveLogin.href = url.href;
    saveLogin.hidden = false;
    return;
  }
  saveMessage.textContent = "Проверяем, сохранён ли заказ…";
  try {
    const orders = await window.FormiAuth.getOrders();
    accountOrder = orders.find(order => order.key === accessKey);
    if (accountOrder) {
      renderSummary();
      showSavedOrder();
      await loadAccountPreview();
      return;
    }
  } catch { /* Можно попробовать сохранить заказ даже после сбоя проверки. */ }
  saveMessage.textContent = "";
  saveButton.hidden = false;
}

async function loadAccountPreview() {
  renderPreview();
  try {
    const stored = await window.FormiAuth.getOrderPreview(accessKey);
    if (stored) {
      previewSrc = stored;
      renderPreview();
    } else if (previewSrc) {
      await window.FormiAuth.saveOrderPreview(accessKey, previewSrc);
    }
  } catch { /* Локальное превью остаётся видимым. */ }
}

async function saveOrder() {
  if (saveButton.disabled || !currentOrder) return;
  saveButton.disabled = true;
  saveMessage.classList.remove("error");
  saveMessage.textContent = "Сохраняем заказ…";
  try {
    const order = {
      key: accessKey,
      orderNumber: currentOrder.orderNumber,
      createdAt: currentOrder.orderCreatedAt || currentOrder.createdAt,
      summary: recentOrder?.summary,
      sourceType: recentOrder?.sourceType
    };
    const saved = await window.FormiAuth.addOrder(order);
    if (!saved) throw new Error("Заказ не сохранился.");
    accountOrder = order;
    showSavedOrder();
    savedLink.focus();
    await loadAccountPreview();
  } catch {
    saveMessage.classList.add("error");
    saveMessage.textContent = "Не удалось сохранить заказ. Попробуй ещё раз.";
    saveButton.textContent = "Повторить";
  } finally {
    saveButton.disabled = false;
  }
}

function showSavedOrder() {
  saveButton.hidden = true;
  saveMessage.textContent = "Заказ в списке «Мои заказы».";
  savedLink.hidden = false;
}

function orderLoginUrl() {
  const url = new URL("auth.html", window.location.href);
  url.searchParams.set("return", `${window.location.pathname}${window.location.search}`);
  return url;
}

function configureDownload(stlUrl, order) {
  const user = window.FormiAuth?.currentUser();
  if (user) {
    downloadLink.href = stlUrl;
    downloadLink.setAttribute("download", `formi-${String(order.orderNumber || "model").replace(/[^a-zA-Z0-9_-]/g, "") || "model"}.stl`);
    downloadLink.textContent = "Скачать STL";
    downloadLink.classList.remove("locked");
    downloadNote.textContent = `Скачивание доступно: ${user}`;
    return;
  }

  downloadLink.href = orderLoginUrl().href;
  downloadLink.removeAttribute("download");
  downloadLink.textContent = "Войти и скачать STL";
  downloadLink.classList.add("locked");
  downloadNote.textContent = "Чтобы скачать модель, сначала войди или создай аккаунт.";
}

function renderProgress(status, selfPrint) {
  const current = status === "accepted" ? 1 : status === "processing" ? 2 : status === "ready" || status === "printing" ? 3 : 2;
  const steps = [
    ["Заказ принят", "Идея сохранена на сервере"],
    ["Создание 3D", status === "failed" ? "Владелец запустит генерацию повторно" : "Обычно это занимает несколько минут"],
    [selfPrint ? "Скачать STL" : "Передача на печать", selfPrint ? "Файл появится на этой странице" : "Модель отправится на печать"]
  ];
  progress.replaceChildren(...steps.map(([title, text], index) => {
    const stepNumber = index + 1;
    const item = document.createElement("li");
    item.className = stepNumber < current ? "done" : stepNumber === current ? "current" : "";
    const marker = document.createElement("span");
    marker.textContent = stepNumber < current ? "✓" : String(stepNumber);
    const copy = document.createElement("div");
    const heading = document.createElement("b");
    heading.textContent = title;
    const note = document.createElement("small");
    note.textContent = text;
    copy.append(heading, note);
    item.append(marker, copy);
    return item;
  }));
}

function safeSharedFileUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(String(value), "https://teens.make-it.kz");
    const prefix = new URL(FILES_URL).pathname + "/";
    if (url.protocol !== "https:" || url.hostname !== "teens.make-it.kz" || !url.pathname.startsWith(prefix) || !url.searchParams.get("share")) return "";
    return url.href;
  } catch { return ""; }
}

function showInvalidLink() {
  orderTitle.textContent = "Заказ не найден";
  statusBadge.hidden = true;
  orderLead.hidden = false;
  orderLead.textContent = "Открой полную ссылку, которую сайт показал после отправки заказа.";
  orderDetails.hidden = true;
  linkBox.hidden = true;
}

async function copyCustomerLink() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    copyLinkButton.textContent = "Ссылка скопирована ✓";
    setTimeout(() => { copyLinkButton.textContent = "Скопировать ссылку"; }, 1800);
  } catch {
    window.prompt("Скопируй ссылку заказа:", window.location.href);
  }
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

async function readJson(response) {
  try { return await response.json(); }
  catch { return {}; }
}
