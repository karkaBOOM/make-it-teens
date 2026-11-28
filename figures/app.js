const ORDERS_URL = "https://teens.make-it.kz/api/data/u-kdcgdyns/_orders";
const DATA_URL = "https://teens.make-it.kz/api/data/u-kdcgdyns";
const FILES_URL = "https://teens.make-it.kz/api/files/u-kdcgdyns";
const PREVIEW_URL = "https://teens.make-it.kz/api/preview/u-kdcgdyns";

const form = document.querySelector("#orderForm");
const sourceInputs = [...document.querySelectorAll('input[name="sourceType"]')];
const printInputs = [...document.querySelectorAll('input[name="printChoice"]')];
const contactFields = document.querySelector("#printContactFields");
const contactName = document.querySelector("#printContactName");
const contactPhone = document.querySelector("#printContactPhone");
const contactEmail = document.querySelector("#printContactEmail");
const fileBlock = document.querySelector("#fileBlock");
const descriptionBlock = document.querySelector("#descriptionBlock");
const drawingBlock = document.querySelector("#drawingBlock");
const imageInput = document.querySelector("#imageInput");
const imagePreview = document.querySelector("#imagePreview");
const dropzone = document.querySelector("#dropzone");
const descriptionInput = document.querySelector("#descriptionInput");
const descriptionCount = document.querySelector("#descriptionCount");
const noteInput = document.querySelector("#noteInput");
const submitButton = document.querySelector("#submitButton");
const formStatus = document.querySelector("#formStatus");
const clientPreviewCard = document.querySelector("#clientPreviewCard");
const clientPreviewImage = document.querySelector("#clientPreviewImage");
const drawingCanvas = document.querySelector("#drawingCanvas");
const drawingContext = drawingCanvas.getContext("2d");
const brushSize = document.querySelector("#brushSize");
const eraserButton = document.querySelector("#eraserButton");
const clearDrawingButton = document.querySelector("#clearDrawingButton");
const colorButtons = [...document.querySelectorAll(".color-dot")];
const orderSection = document.querySelector("#order");
const orderResult = document.querySelector("#orderResult");
const resultTitle = document.querySelector("#resultTitle");
const resultOrderNumber = document.querySelector("#resultOrderNumber");
const resultSourceImageBox = document.querySelector("#resultSourceImageBox");
const resultSourceImage = document.querySelector("#resultSourceImage");
const resultSourceType = document.querySelector("#resultSourceType");
const resultPrintChoice = document.querySelector("#resultPrintChoice");
const resultDescriptionRow = document.querySelector("#resultDescriptionRow");
const resultDescription = document.querySelector("#resultDescription");
const resultOrderNoteRow = document.querySelector("#resultOrderNoteRow");
const resultOrderNote = document.querySelector("#resultOrderNote");
const resultProgress = document.querySelector("#resultProgress");
const resultPreviewBlock = document.querySelector("#resultPreviewBlock");
const resultPreviewImage = document.querySelector("#resultPreviewImage");
const resultNote = document.querySelector("#resultNote");
const resultAccountNote = document.querySelector("#resultAccountNote");
const createAnotherButton = document.querySelector("#createAnotherButton");
const resultOrderLink = document.querySelector("#resultOrderLink");
const copyOrderLinkButton = document.querySelector("#copyOrderLinkButton");
const lastOrderLink = document.querySelector("#lastOrderLink");
let drawing = false;
let drawingTouched = false;
let drawingColor = "#17172b";
let erasing = false;
let activeResultImageUrl = "";

sourceInputs.forEach(input => input.addEventListener("change", updateSourceFields));
printInputs.forEach(input => input.addEventListener("change", updateContactFields));
updateContactFields();
imageInput.addEventListener("change", showPreview);
descriptionInput.addEventListener("input", () => { descriptionCount.textContent = descriptionInput.value.length; });
form.addEventListener("submit", submitOrder);
createAnotherButton.addEventListener("click", startAnotherOrder);
copyOrderLinkButton.addEventListener("click", copyCurrentOrderLink);
setupDrawing();
restoreLastOrderLink();

function updateSourceFields() {
  const sourceType = selected("sourceType");
  const isDescription = sourceType === "description";
  const isDrawing = sourceType === "drawing";
  fileBlock.hidden = sourceType !== "photo";
  descriptionBlock.hidden = !isDescription;
  drawingBlock.hidden = !isDrawing;
  setStatus("");
}

function updateContactFields() {
  const needsContact = selected("printChoice") === "order";
  contactFields.hidden = !needsContact;
  contactFields.disabled = !needsContact;
}

function readPrintContact() {
  const name = contactName.value.trim();
  const phone = contactPhone.value.trim();
  const email = contactEmail.value.trim();
  if (!/^[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*$/u.test(name) || name.length > 40) {
    setStatus("Укажи имя, без фамилии.", "error");
    contactName.focus();
    return null;
  }
  const digits = phone.replace(/\D/g, "");
  if (!/^\+?[\d(). -]+$/.test(phone) || digits.length < 7 || digits.length > 15 || phone.length > 32) {
    setStatus("Проверь номер телефона: в нём должно быть от 7 до 15 цифр.", "error");
    contactPhone.focus();
    return null;
  }
  if (!email || email.length > 254 || !contactEmail.validity.valid) {
    setStatus("Укажи действующий адрес электронной почты.", "error");
    contactEmail.focus();
    return null;
  }
  return { name, phone, email };
}

function hasContactText(text) {
  return /[^\s@]+@[^\s@]+\.[^\s@]+|\d(?:[ .()\u00a0-]*\d){6}/.test(text);
}

function setupDrawing() {
  clearDrawing();
  drawingCanvas.addEventListener("pointerdown", startDrawing);
  drawingCanvas.addEventListener("pointermove", drawLine);
  drawingCanvas.addEventListener("pointerup", stopDrawing);
  drawingCanvas.addEventListener("pointercancel", stopDrawing);
  drawingCanvas.addEventListener("pointerleave", stopDrawing);
  colorButtons.forEach(button => button.addEventListener("click", () => {
    drawingColor = button.dataset.color;
    erasing = false;
    eraserButton.classList.remove("active");
    colorButtons.forEach(item => item.classList.toggle("active", item === button));
  }));
  eraserButton.addEventListener("click", () => {
    erasing = !erasing;
    eraserButton.classList.toggle("active", erasing);
  });
  clearDrawingButton.addEventListener("click", clearDrawing);
}

function canvasPoint(event) {
  const rect = drawingCanvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * drawingCanvas.width / rect.width, y: (event.clientY - rect.top) * drawingCanvas.height / rect.height };
}

function startDrawing(event) {
  event.preventDefault();
  drawing = true;
  drawingTouched = true;
  drawingCanvas.setPointerCapture(event.pointerId);
  const point = canvasPoint(event);
  drawingContext.beginPath();
  drawingContext.moveTo(point.x, point.y);
  drawingContext.lineTo(point.x + .1, point.y + .1);
  paintStroke();
}

function drawLine(event) {
  if (!drawing) return;
  event.preventDefault();
  const point = canvasPoint(event);
  drawingContext.lineTo(point.x, point.y);
  paintStroke();
}

function paintStroke() {
  drawingContext.strokeStyle = erasing ? "#ffffff" : drawingColor;
  drawingContext.lineWidth = Number(brushSize.value);
  drawingContext.lineCap = "round";
  drawingContext.lineJoin = "round";
  drawingContext.stroke();
}

function stopDrawing(event) {
  if (!drawing) return;
  drawing = false;
  drawingContext.closePath();
  if (event?.pointerId !== undefined && drawingCanvas.hasPointerCapture(event.pointerId)) drawingCanvas.releasePointerCapture(event.pointerId);
}

function clearDrawing() {
  drawingContext.fillStyle = "#ffffff";
  drawingContext.fillRect(0, 0, drawingCanvas.width, drawingCanvas.height);
  drawingTouched = false;
}

function showPreview() {
  const file = imageInput.files[0];
  if (!file) return clearPreview();
  if (!file.type.startsWith("image/")) {
    imageInput.value = "";
    clearPreview();
    return setStatus("Нужна картинка, а не видео или другой файл.", "error");
  }
  imagePreview.src = URL.createObjectURL(file);
  dropzone.classList.add("has-preview");
  setStatus("");
}

function clearPreview() {
  if (imagePreview.src) URL.revokeObjectURL(imagePreview.src);
  imagePreview.removeAttribute("src");
  dropzone.classList.remove("has-preview");
}

async function submitOrder(event) {
  event.preventDefault();
  const sourceType = selected("sourceType");
  const printChoice = selected("printChoice");
  const description = descriptionInput.value.trim();
  const note = noteInput.value.trim();
  const originalFile = imageInput.files[0];
  const account = window.FormiAuth.currentUser();

  if (sourceType === "description" && !description) return setStatus("Опиши фигурку, которую хочешь создать.", "error");
  if (sourceType === "photo" && !originalFile) return setStatus("Добавь картинку для заказа.", "error");
  if (sourceType === "drawing" && !drawingTouched) return setStatus("Сначала нарисуй свою фигурку.", "error");
  if (originalFile && !originalFile.type.startsWith("image/")) return setStatus("Можно отправить только картинку.", "error");
  if (hasContactText(description) || hasContactText(note)) {
    return setStatus("Убери телефон и почту из описания и пожеланий.", "error");
  }
  const contact = printChoice === "order" ? readPrintContact() : null;
  if (printChoice === "order" && !contact) return;

  submitButton.disabled = true;
  submitButton.textContent = "Отправляю…";
  setStatus("Сохраняю картинку и заказ…");
  clientPreviewCard.hidden = true;

  try {
    const accessKey = createAccessKey();
    const statusCollection = orderStatusCollection(accessKey);
    const imageBlob = sourceType === "description"
      ? await descriptionCard(description)
      : sourceType === "drawing"
        ? await drawingBlob()
        : await resizeImage(originalFile, 1200, .75);
    const imageId = await uploadImage(imageBlob, sourceType === "description" ? "description.jpg" : sourceType === "drawing" ? "drawing.jpg" : "reference.jpg");
    const imageData = imageId ? "" : await compactImageData(imageBlob);
    let previewId = "";
    let previewImage = "";
    if (imageId) {
      setStatus("AI дорисовывает будущую фигурку…");
      try {
        const previewResponse = await fetch(PREVIEW_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            instruction: window.PREVIEW_INSTRUCTION,
            text: [description, note].filter(Boolean).join(". ") || "Фигурка по картинке покупателя",
            image: imageId
          })
        });
        const previewData = await readJson(previewResponse);
        const skipped = previewData.error === "skip" || previewData.result?.error === "skip";
        if (previewResponse.ok && previewData.ok && !skipped) {
          previewId = previewData.id || "";
          previewImage = previewData.image || "";
        }
      } catch { /* Заказ можно отправить, даже когда превью недоступно. */ }
    }
    setStatus("Сохраняю заказ…");
    const response = await fetch(ORDERS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sourceType,
        description,
        printChoice,
        ...(contact && { contact }),
        note,
        imageId,
        imageData,
        previewId,
        statusCollection,
        createdAt: new Date().toISOString()
      })
    });
    const data = await readJson(response);
    if (!response.ok || !data.ok) throw serverError(response.status, data);
    const orderNumber = String(data.id || "").slice(-8).toUpperCase();
    const orderLink = customerOrderUrl(accessKey);
    const customerOrder = {
      key: accessKey,
      orderNumber,
      createdAt: new Date().toISOString(),
      sourceType,
      summary: description || note
    };
    customerOrder.preview = await recentOrderPreview(previewImage);
    rememberCustomerOrder(customerOrder);
    const accountSave = saveNewOrderToAccount(customerOrder, account);
    let statusSaved = true;
    try {
      await postCustomerStatus(statusCollection, {
        status: "accepted",
        orderNumber: orderNumber || "СОХРАНЁН",
        printChoice,
        createdAt: customerOrder.createdAt
      });
    } catch {
      statusSaved = false;
    }
    showOrderResult({
      orderNumber,
      sourceType,
      printChoice,
      description,
      note,
      imageBlob,
      previewImage,
      orderLink,
      statusSaved,
      accountSave: await accountSave
    });
    form.reset();
    updateSourceFields();
    updateContactFields();
    clearPreview();
    clearDrawing();
    descriptionCount.textContent = "0";
    setStatus("");
  } catch (error) {
    setStatus(friendlyError(error), "error");
  } finally {
    submitButton.disabled = false;
    submitButton.innerHTML = "Отправить заказ <span>→</span>";
  }
}

function showOrderResult(order) {
  if (activeResultImageUrl) URL.revokeObjectURL(activeResultImageUrl);
  const hasSourceImage = order.sourceType !== "description" && Boolean(order.imageBlob);
  activeResultImageUrl = hasSourceImage ? URL.createObjectURL(order.imageBlob) : "";
  resultSourceImageBox.hidden = !hasSourceImage;
  if (hasSourceImage) resultSourceImage.src = activeResultImageUrl;
  else resultSourceImage.removeAttribute("src");
  resultOrderNumber.hidden = !order.orderNumber;
  resultOrderNumber.textContent = order.orderNumber ? `№ ${order.orderNumber}` : "";
  resultSourceType.textContent = ({ photo: "Фото", description: "Описание", drawing: "Рисунок" })[order.sourceType] || "Идея";
  resultPrintChoice.textContent = order.printChoice === "self" ? "Печатаю самостоятельно" : "Заказать печать у нас";
  resultDescriptionRow.hidden = !order.description;
  resultDescription.textContent = order.description || "";
  resultOrderNoteRow.hidden = !order.note || order.note === order.description;
  resultOrderNote.textContent = resultOrderNoteRow.hidden ? "" : order.note;
  resultOrderLink.href = order.orderLink;
  resultOrderLink.dataset.orderUrl = order.orderLink;

  const previewSrc = safePreviewSource(order.previewImage);
  resultPreviewBlock.hidden = !previewSrc;
  if (previewSrc) resultPreviewImage.src = previewSrc;
  else resultPreviewImage.removeAttribute("src");

  resultNote.hidden = order.statusSaved;
  resultNote.textContent = order.statusSaved ? "" : "Статус пока недоступен. Скопируй ссылку и открой её через минуту.";
  resultAccountNote.hidden = order.accountSave === null;
  resultAccountNote.classList.toggle("success", order.accountSave === true);
  resultAccountNote.classList.toggle("error", order.accountSave === false || order.accountSave === "preview-local");
  resultAccountNote.textContent = order.accountSave === true
    ? "Заказ появился в разделе «Мои заказы»."
    : order.accountSave === "preview-local"
      ? "Заказ добавлен. Превью пока доступно в этом браузере."
      : order.accountSave === false
      ? "Не удалось добавить заказ в аккаунт. Открой его и нажми «Добавить в мои заказы»."
      : "";
  renderProgress(order.printChoice === "self");

  orderSection.hidden = true;
  orderResult.hidden = false;
  resultTitle.focus({ preventScroll: true });
  orderResult.scrollIntoView({ behavior: "smooth", block: "start" });
}

function createAccessKey() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
}

function customerOrderUrl(accessKey) {
  const url = new URL("order.html", window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("key", accessKey);
  return url.href;
}

function rememberCustomerOrder(order) {
  const recent = window.FormiOrderInfo.readRecent().filter(item => item.key !== order.key);
  try {
    localStorage.setItem(window.FormiOrderInfo.storageKey, JSON.stringify([order, ...recent].slice(0, 10)));
  } catch { /* Ссылка всё равно доступна на экране подтверждения. */ }
  lastOrderLink.href = customerOrderUrl(order.key);
  lastOrderLink.hidden = false;
}

async function recentOrderPreview(value) {
  const image = safePreviewSource(value);
  const safe = window.FormiOrderInfo.previewSource(image);
  if (safe || !/^data:image\/(jpeg|png|webp);base64,/i.test(image)) return safe;
  try {
    const thumbnail = await compactImageData(await (await fetch(image)).blob());
    return window.FormiOrderInfo.previewSource(thumbnail);
  } catch { return ""; }
}

async function saveNewOrderToAccount(order, account) {
  if (!account) return null;
  if (window.FormiAuth.currentUser() !== account) return false;
  try {
    if (!await window.FormiAuth.addOrder(order)) return false;
  } catch {
    return false;
  }
  if (!order.preview) return true;
  try {
    if (await window.FormiAuth.saveOrderPreview(order.key, order.preview)) return true;
  } catch { /* Превью остаётся доступным из сохранённых данных браузера. */ }
  return "preview-local";
}

function restoreLastOrderLink() {
  const latest = window.FormiOrderInfo.readRecent()[0];
  lastOrderLink.hidden = !latest;
  if (latest) lastOrderLink.href = customerOrderUrl(latest.key);
}

async function copyCurrentOrderLink() {
  const value = resultOrderLink.dataset.orderUrl || resultOrderLink.href;
  try {
    await navigator.clipboard.writeText(value);
    copyOrderLinkButton.textContent = "Ссылка скопирована ✓";
    setTimeout(() => { copyOrderLinkButton.textContent = "Скопировать ссылку"; }, 1800);
  } catch {
    window.prompt("Скопируй ссылку заказа:", value);
  }
}

async function postCustomerStatus(collection, value) {
  if (!/^o[a-f0-9]{24}$/.test(collection)) throw new Error("Не получилось создать ссылку заказа.");
  const response = await fetch(`${DATA_URL}/${encodeURIComponent(collection)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value)
  });
  const data = await readJson(response);
  if (!response.ok || !data.ok) throw serverError(response.status, data);
  return data.id;
}

function orderStatusCollection(accessKey) {
  return `o${String(accessKey || "").slice(0, 24)}`;
}

function renderProgress(selfPrint) {
  const steps = [
    ["Подготовка модели", "Владелец подготовит 3D-файл."],
    selfPrint
      ? ["Скачивание STL", "Файл появится на странице заказа."]
      : ["Передача на печать", "Владелец отправит готовую модель на печать."]
  ];
  resultProgress.replaceChildren(...steps.map(([title, text], index) => {
    const item = document.createElement("li");
    const number = document.createElement("span");
    number.textContent = String(index + 1);
    const copy = document.createElement("div");
    const heading = document.createElement("b");
    heading.textContent = title;
    const note = document.createElement("small");
    note.textContent = text;
    copy.append(heading, note);
    item.append(number, copy);
    return item;
  }));
}

function startAnotherOrder() {
  if (activeResultImageUrl) URL.revokeObjectURL(activeResultImageUrl);
  activeResultImageUrl = "";
  resultSourceImage.removeAttribute("src");
  resultPreviewImage.removeAttribute("src");
  orderResult.hidden = true;
  orderSection.hidden = false;
  clientPreviewCard.hidden = true;
  orderSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function showClientPreview(value) {
  const src = safePreviewSource(value);
  if (!src) {
    clientPreviewCard.hidden = true;
    return false;
  }
  clientPreviewImage.src = src;
  clientPreviewCard.hidden = false;
  return true;
}

function safePreviewSource(value) {
  if (!value) return "";
  const raw = typeof value === "object" ? String(value.url || value.image || "") : String(value);
  if (raw.startsWith("data:image/")) return raw;
  try {
    const url = new URL(raw, "https://teens.make-it.kz");
    return url.protocol === "https:" && url.hostname === "teens.make-it.kz" ? url.href : "";
  } catch { return ""; }
}

function drawingBlob() {
  return new Promise((resolve, reject) => drawingCanvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Не получилось сохранить рисунок.")), "image/jpeg", .82));
}

function friendlyError(error) {
  const message = String(error?.message || "");
  if (!message || /failed to fetch|networkerror|load failed/i.test(message)) return "Не получилось связаться с сервером. Проверь интернет и попробуй ещё раз — твой заказ не потерялся.";
  return message;
}

async function uploadImage(blob, filename) {
  const response = await fetch(FILES_URL, {
    method: "POST",
    headers: { "Content-Type": blob.type || "image/jpeg" },
    body: blob
  });
  const data = await readJson(response);
  if (response.status === 403 && data.error === "feature-off") return "";
  if (!response.ok || !data.ok || !data.id) throw serverError(response.status, data);
  return data.id;
}

function compactImageData(blob) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(blob);
    image.onload = () => {
      const maxSide = 420;
      const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", .48));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Не получилось уменьшить картинку."));
    };
    image.src = url;
  });
}

function resizeImage(file, maxSide, quality = .82) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Не получилось подготовить картинку.")), "image/jpeg", quality);
    };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Картинка не открылась. Выбери другую.")); };
    image.src = url;
  });
}

function descriptionCard(text) {
  return new Promise(resolve => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200; canvas.height = 900;
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createLinearGradient(0, 0, 1200, 900);
    gradient.addColorStop(0, "#6750f3"); gradient.addColorStop(1, "#ff6f91");
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1200, 900);
    ctx.fillStyle = "rgba(255,255,255,.14)"; ctx.beginPath(); ctx.arc(1000, 160, 270, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "900 34px system-ui"; ctx.fillText("ИДЕЯ ДЛЯ 3D-ФИГУРКИ", 80, 105);
    ctx.font = "700 54px system-ui"; wrapText(ctx, text, 80, 230, 1040, 76, 7);
    canvas.toBlob(resolve, "image/jpeg", .86);
  });
}

function wrapText(ctx, text, x, y, width, lineHeight, maxLines) {
  const words = text.split(/\s+/); let line = ""; let row = 0;
  for (const word of words) {
    const test = `${line}${word} `;
    if (ctx.measureText(test).width > width && line) {
      ctx.fillText(line, x, y + row * lineHeight); row += 1; line = `${word} `;
      if (row >= maxLines) return;
    } else line = test;
  }
  if (row < maxLines) ctx.fillText(line, x, y + row * lineHeight);
}

function selected(name) { return document.querySelector(`input[name="${name}"]:checked`)?.value || ""; }
function setStatus(message, type = "") { formStatus.textContent = message; formStatus.className = `form-status ${type}`; }
async function readJson(response) { try { return await response.json(); } catch { return {}; } }
function serverError(status, data = {}) {
  const messages = {
    404: "Хранилище не найдено — проверь код у наставника.",
    413: "Картинка слишком большая. Выбери другую.",
    415: "Нужна картинка в формате JPG, PNG или WEBP.",
    422: data.error === "unsafe-image" ? "AI не принимает фото людей и оружие. Пришли питомца, обычную игрушку, безопасный предмет или рисунок." : "Картинка не прошла проверку. Выбери другую.",
    429: "Слишком много отправок. Подожди минуту и попробуй снова.",
    451: "Хранилище отклонило данные заказа. Введённое осталось в форме.",
    409: "В хранилище закончилось место. Напиши наставнику make it."
  };
  return new Error(messages[status] || "Не получилось отправить заказ. Проверь связь и попробуй ещё раз — введённое сохранилось.");
}
