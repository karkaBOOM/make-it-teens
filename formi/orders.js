const ORDERS_URL = "https://teens.make-it.kz/api/data/u-kdcgdyns/_orders";
const DATA_URL = "https://teens.make-it.kz/api/data/u-kdcgdyns";
const FILES_URL = "https://teens.make-it.kz/api/files/u-kdcgdyns";
const PREVIEW_URL = "https://teens.make-it.kz/api/preview/u-kdcgdyns";
const MODEL_URL = "https://teens.make-it.kz/api/model3d/u-kdcgdyns";
const STORAGE_KEY = "formi-owner-code-u-kdcgdyns";
const MODEL_STATE_KEY = "formi-model-jobs-u-kdcgdyns-ai-finish-v2";
const PRINT_STATE_KEY = "formi-print-states-u-kdcgdyns-v1";

const loginPanel = document.querySelector("#loginPanel");
const ordersPanel = document.querySelector("#ordersPanel");
const loginForm = document.querySelector("#loginForm");
const ownerCodeInput = document.querySelector("#ownerCode");
const loginStatus = document.querySelector("#loginStatus");
const ordersStatus = document.querySelector("#ordersStatus");
const ordersList = document.querySelector("#ordersList");
const ordersCount = document.querySelector("#ordersCount");
const emptyState = document.querySelector("#emptyState");
const logoutButton = document.querySelector("#logoutButton");
const refreshButton = document.querySelector("#refreshButton");
const filterButtons = [...document.querySelectorAll("[data-filter]")];
let refreshTimer = null;
let loadingOrders = false;
let activeFilter = "all";
const activeModelChecks = new Set();
const activeRecoveryChecks = new Set();

loginForm.addEventListener("submit", event => { event.preventDefault(); openOrders(ownerCodeInput.value.trim()); });
logoutButton.addEventListener("click", logout);
refreshButton.addEventListener("click", () => loadOrders(localStorage.getItem(STORAGE_KEY) || ""));
filterButtons.forEach(button => button.addEventListener("click", () => {
  activeFilter = button.dataset.filter || "all";
  filterButtons.forEach(item => item.classList.toggle("active", item === button));
  applyOrderFilter();
}));

const savedCode = localStorage.getItem(STORAGE_KEY);
if (savedCode) openOrders(savedCode);

async function openOrders(code) {
  if (!code) return setLoginStatus("Введи код владельца.", "error");
  setLoginStatus("Проверяю код…");
  const ok = await loadOrders(code, true);
  if (!ok) return;
  localStorage.setItem(STORAGE_KEY, code);
  ownerCodeInput.value = "";
  loginPanel.hidden = true;
  ordersPanel.hidden = false;
  logoutButton.hidden = false;
  startAutoRefresh(code);
}

async function loadOrders(code, fromLogin = false) {
  if (loadingOrders) return true;
  loadingOrders = true;
  try {
    if (!code) throw new Error("Введи код владельца.");
    const response = await fetch(ORDERS_URL, { headers: ownerHeaders(code) });
    const data = await readJson(response);
    if (response.status === 403) throw new Error("Код не тот — проверь его у наставника.");
    if (!response.ok || !data.ok) throw new Error("Не получилось загрузить заказы. Проверь связь и попробуй снова.");
    const items = Array.isArray(data.items) ? [...data.items].reverse() : [];
    renderOrders(items, code);
    setLoginStatus(""); setOrdersStatus("");
    return true;
  } catch (error) {
    const message = /failed to fetch|networkerror|load failed/i.test(String(error?.message || ""))
      ? "Не получилось связаться с сервером. Проверь интернет и попробуй снова."
      : error.message;
    if (fromLogin) setLoginStatus(message, "error"); else setOrdersStatus(message, "error");
    return false;
  } finally {
    loadingOrders = false;
  }
}

function startAutoRefresh(code) {
  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = setInterval(() => {
    if (!document.hidden) loadOrders(code);
  }, 5000);
}

function renderOrders(items, code) {
  ordersList.replaceChildren();
  ordersCount.textContent = `${items.length} ${wordForm(items.length, ["заказ", "заказа", "заказов"])}`;
  emptyState.hidden = items.length !== 0;
  items.forEach(item => ordersList.append(createOrderCard(item, code)));
  applyOrderFilter();
}

function createOrderCard(item, code) {
  const value = item.value && typeof item.value === "object" ? item.value : item;
  const id = String(item.id || value.id || "");
  const card = element("article", "order-card");
  card.dataset.printChoice = value.printChoice === "self" ? "self" : "order";
  card.dataset.orderId = id;
  const imageBox = element("div", "order-image", "Загружаю картинку…");
  const info = element("div", "order-info");
  const top = element("div", "order-topline");
  top.append(element("span", "order-number", `№ ${id.slice(-8).toUpperCase() || "—"}`));
  top.append(element("time", "order-date", formatDate(value.createdAt)));
  const sourceTag = element("span", "order-tag", sourceLabel(value.sourceType));
  const printTag = element("span", `order-tag ${value.printChoice === "self" ? "print-self" : "print-order"}`, value.printChoice === "self" ? "Сам печатает" : "Печатаем мы");
  const statusBadge = element("span", "order-status", orderStatusText(id));
  statusBadge.dataset.orderStatus = id;
  info.append(top, sourceTag, printTag, statusBadge);
  info.append(detail("Печать", value.printChoice === "self" ? "Самостоятельно" : "Заказать печать"));
  if (value.description) info.append(detail("Описание", value.description));
  if (value.note) info.append(detail("Важно", value.note));
  if (value.printChoice === "order" && value.contact) {
    const contact = element("section", "owner-order-contact");
    contact.append(element("h3", "", "Контакты для печати"));
    for (const [key, label] of [["name", "Имя"], ["phone", "Телефон"], ["email", "Почта"]]) {
      const text = value.contact[key];
      if (typeof text === "string" && text.trim()) contact.append(detail(label, text));
    }
    if (contact.childElementCount > 1) info.append(contact);
  }
  info.append(createModelPanel(id, value, code));
  if (value.printChoice !== "self") info.append(createPrintAction(id, value));
  card.append(imageBox, info);
  if (value.imageData && String(value.imageData).startsWith("data:image/")) {
    const image = document.createElement("img");
    image.alt = "Картинка заказа";
    image.src = value.imageData;
    imageBox.replaceChildren(image);
  } else if (value.imageId) loadPrivateImage(imageBox, value.imageId, code);
  else imageBox.textContent = "Картинка не прикреплена";
  return card;
}

function applyOrderFilter() {
  const cards = [...ordersList.querySelectorAll(".order-card")];
  let visible = 0;
  cards.forEach(card => {
    const show = activeFilter === "all" || card.dataset.printChoice === activeFilter;
    card.hidden = !show;
    if (show) visible += 1;
  });
  if (cards.length) emptyState.hidden = visible !== 0;
}

function orderStatusText(orderId) {
  if (readPrintStates()[orderId]) return "Передано на печать";
  const state = readModelStates()[orderId];
  if (state?.stl || state?.status === "done" || state?.status === "ready" || state?.status === "completed") return "3D-модель готова";
  if (state?.job) return state.status === "queued" ? "В очереди на 3D" : "Готовим 3D-модель";
  return "Заказ принят";
}

function updateOrderStatusBadge(orderId) {
  const badge = [...document.querySelectorAll("[data-order-status]")].find(node => node.dataset.orderStatus === orderId);
  if (badge) badge.textContent = orderStatusText(orderId);
}

function createPrintAction(orderId, order) {
  const done = Boolean(readPrintStates()[orderId]);
  const button = element("button", `print-action${done ? " done" : ""}`, done ? "✓ Передано на печать" : "Передать на печать");
  button.type = "button";
  button.disabled = done;
  button.addEventListener("click", () => {
    const states = readPrintStates();
    states[orderId] = true;
    localStorage.setItem(PRINT_STATE_KEY, JSON.stringify(states));
    button.textContent = "✓ Передано на печать";
    button.classList.add("done");
    button.disabled = true;
    updateOrderStatusBadge(orderId);
    postCustomerStatus(orderId, order, "printing").catch(() => {
      setOrdersStatus("Отметка сохранена в этом браузере, но клиентская страница пока не обновилась.", "error");
    });
  });
  return button;
}

function createModelPanel(orderId, order, code) {
  const panel = element("div", "model-panel");
  panel.dataset.modelOrder = orderId;
  const imageId = order.imageId;
  if (!imageId) {
    panel.append(element("p", "model-status", "Для этого заказа нет картинки из нового хранилища."));
    return panel;
  }

  const state = readModelStates()[orderId];
  if (state?.stl || state?.render) {
    if (validStatusCollection(order.statusCollection) && state.stl && !state.stlShare) {
      panel.append(element("p", "model-status", "Создаю ссылку для клиента…"));
      publishModelForCustomer(orderId, order, code)
        .then(result => showModelResult(panel, result, code, orderId, order))
        .catch(error => {
          setOrdersStatus(`3D готова, но ссылка клиенту не создалась: ${error.message}`, "error");
          showModelResult(panel, state, code, orderId, order);
        });
    } else showModelResult(panel, state, code, orderId, order);
    return panel;
  }
  if (state?.job) {
    panel.append(element("p", "model-status", modelStatusText(state.status)));
    watchModelJob(orderId, state.job, code, order);
    return panel;
  }

  if (validStatusCollection(order.statusCollection)) {
    panel.append(element("p", "model-status", "Проверяю сохранённую 3D-модель…"));
    recoverModelState(orderId, order, code);
    return panel;
  }

  renderModelStart(panel, orderId, order, code);
  return panel;
}

function renderModelStart(panel, orderId, order, code) {
  const button = element("button", "model-button", "Создать 3D-модель");
  button.type = "button";
  button.addEventListener("click", () => startModel(orderId, order, code, button));
  panel.replaceChildren(button, element("small", "model-cost", "3D создаётся платно — запуск подтверждается отдельно"));
}

async function recoverModelState(orderId, order, code) {
  const collection = statusCollectionName(order?.statusCollection);
  if (!collection || activeRecoveryChecks.has(orderId)) return;
  activeRecoveryChecks.add(orderId);
  try {
    const response = await fetch(`${DATA_URL}/${encodeURIComponent(collection)}`);
    const data = await readJson(response);
    if (!response.ok || !data.ok) throw new Error("Статус 3D пока не найден.");
    const snapshot = mergeCustomerStatusEvents(Array.isArray(data.items) ? data.items : []);
    const panel = findModelPanel(orderId);
    if (!panel) return;

    if (snapshot.stlShare) {
      saveModelState(orderId, {
        job: snapshot.modelJob || "",
        status: "ready",
        stl: snapshot.stlShare,
        render: snapshot.renderShare || "",
        stlShare: shareTokenFromUrl(snapshot.stlShare),
        renderShare: shareTokenFromUrl(snapshot.renderShare)
      });
      updateOrderStatusBadge(orderId);
      await showModelResult(panel, readModelStates()[orderId], code, orderId, order);
      return;
    }

    if (snapshot.modelJob) {
      saveModelState(orderId, { job: snapshot.modelJob, status: snapshot.status || "processing" });
      panel.replaceChildren(element("p", "model-status", modelStatusText(snapshot.status)));
      watchModelJob(orderId, snapshot.modelJob, code, order);
      return;
    }

    renderModelStart(panel, orderId, order, code);
  } catch {
    const panel = findModelPanel(orderId);
    if (panel) renderModelStart(panel, orderId, order, code);
  } finally {
    activeRecoveryChecks.delete(orderId);
  }
}

function mergeCustomerStatusEvents(items) {
  const events = items
    .map(item => item?.value && typeof item.value === "object" ? item.value : item)
    .filter(value => value && typeof value === "object")
    .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
  return Object.assign({}, ...events);
}

function shareTokenFromUrl(value) {
  try { return new URL(String(value || "")).searchParams.get("share") || ""; }
  catch { return ""; }
}

async function startModel(orderId, order, code, button) {
  const confirmed = window.confirm("Создание 3D-модели стоит денег. Запустить генерацию?");
  if (!confirmed) return;
  button.disabled = true;
  button.textContent = order.sourceType === "drawing" ? "AI дорисовывает фигурку…" : "Запускаю 3D…";
  try {
    let modelImageId = order.previewId || order.imageId;
    let aiPreview = order.previewImage || "";
    if (order.sourceType === "drawing" && !order.previewId) {
      const previewResponse = await fetch(PREVIEW_URL, {
        method: "POST",
        headers: { ...ownerHeaders(code), "Content-Type": "application/json" },
        body: JSON.stringify({
          instruction: window.PREVIEW_INSTRUCTION,
          text: String(order.description || order.note || "Фигурка по рисунку покупателя"),
          image: order.imageId
        })
      });
      const previewData = await readJson(previewResponse);
      if (previewData.error === "skip" || previewData.result?.error === "skip") throw new Error("AI не смог дорисовать этот рисунок. Попробуй изменить линии и запустить снова.");
      if (!previewResponse.ok || !previewData.ok || !previewData.id) throw new Error("Не получилось дорисовать фигурку. Попробуй ещё раз.");
      modelImageId = previewData.id;
      aiPreview = previewData.image || "";
      button.textContent = "Создаю 3D из готовой фигурки…";
    }
    const response = await fetch(MODEL_URL, {
      method: "POST",
      headers: { ...ownerHeaders(code), "Content-Type": "application/json" },
      body: JSON.stringify({ image: modelImageId })
    });
    const data = await readJson(response);
    if (response.status === 403) throw new Error("Код владельца не подошёл.");
    if (response.status === 429) throw new Error("Слишком много запусков. Подожди минуту.");
    if (!response.ok || !data.ok || !data.job) throw new Error("Не получилось запустить 3D. Попробуй ещё раз.");
    saveModelState(orderId, { job: data.job, status: "queued", preview: aiPreview, previewId: modelImageId });
    updateOrderStatusBadge(orderId);
    postCustomerStatus(orderId, order, "processing", { modelJob: data.job }).catch(() => {
      setOrdersStatus("3D запущена, но клиентская страница пока не обновилась.", "error");
    });
    const panel = findModelPanel(orderId);
    if (panel) panel.replaceChildren(element("p", "model-status", "3D поставлена в очередь…"));
    watchModelJob(orderId, data.job, code, order);
  } catch (error) {
    button.disabled = false;
    button.textContent = "Создать 3D-модель";
    setOrdersStatus(error.message, "error");
  }
}

function watchModelJob(orderId, job, code, order) {
  const checkKey = `${orderId}:${job}`;
  if (activeModelChecks.has(checkKey)) return;
  activeModelChecks.add(checkKey);

  const check = async () => {
    try {
      const response = await fetch(`${MODEL_URL}/${encodeURIComponent(job)}`, { headers: ownerHeaders(code) });
      const data = await readJson(response);
      if (response.status === 403) throw new Error("Код владельца не подошёл.");
      if (!response.ok) throw new Error("Не получилось проверить 3D-модель.");
      const status = String(data.status || "processing");
      saveModelState(orderId, { job, status, stl: data.stl || "", render: data.render || "" });
      updateOrderStatusBadge(orderId);
      const panel = findModelPanel(orderId);

      if (data.stl) {
        activeModelChecks.delete(checkKey);
        let resultState = readModelStates()[orderId] || { stl: data.stl || "", render: data.render || "" };
        try {
          resultState = await publishModelForCustomer(orderId, order, code);
        } catch (error) {
          setOrdersStatus(`3D готова, но ссылка клиенту не создалась: ${error.message}`, "error");
        }
        if (panel) showModelResult(panel, resultState, code, orderId, order);
        return;
      }
      if (status === "failed" || status === "error") {
        activeModelChecks.delete(checkKey);
        clearModelState(orderId);
        postCustomerStatus(orderId, order, "failed").catch(() => {});
        await loadOrders(code);
        return;
      }
      if (panel) panel.replaceChildren(element("p", "model-status", modelStatusText(status)));
      setTimeout(check, 5000);
    } catch (error) {
      activeModelChecks.delete(checkKey);
      const panel = findModelPanel(orderId);
      if (panel) {
        const retry = element("button", "model-button", "Проверить снова");
        retry.type = "button";
        retry.addEventListener("click", () => {
          panel.replaceChildren(element("p", "model-status", "Проверяю 3D-модель…"));
          watchModelJob(orderId, job, code, order);
        });
        panel.replaceChildren(element("p", "model-status error", error.message), retry);
      }
    }
  };
  check();
}

async function showModelResult(panel, state, code, orderId, order) {
  panel.replaceChildren(element("p", "model-ready", "3D-модель готова"), element("p", "model-status", "Загружаю превью и файл…"));
  const renderUrl = safeServerUrl(state.render);
  const stlUrl = safeServerUrl(state.stl);
  let loaded = false;

  try {
    if (renderUrl) {
      const renderBlob = await fetchProtectedAsset(renderUrl, code);
      const preview = document.createElement("img");
      preview.className = "model-preview";
      preview.alt = "Превью готовой 3D-модели";
      preview.src = URL.createObjectURL(renderBlob);
      panel.append(preview);
      loaded = true;
    }
    if (stlUrl) {
      const stlBlob = await fetchProtectedAsset(stlUrl, code);
      const link = element("a", "model-download", "Скачать STL для печати");
      link.href = URL.createObjectURL(stlBlob);
      link.download = `formi-${orderId || "model"}.stl`;
      panel.append(link);
      loaded = true;
    }
    const shareBox = createShareBox(state, code, orderId, order);
    if (shareBox) panel.append(shareBox);
    const loading = panel.querySelector(".model-status");
    if (loading) loading.remove();
    if (!loaded) panel.append(element("p", "model-status", "Файлы ещё готовятся — подожди несколько секунд."));
  } catch {
    const loading = panel.querySelector(".model-status");
    if (loading) loading.textContent = "Не получилось получить файлы. Обнови страницу и попробуй снова.";
  }
}

function createShareBox(state, code, orderId, order) {
  const files = [
    { key: "stlShare", value: state.stl, label: "STL-файл" },
    { key: "renderShare", value: state.render, label: "Картинка модели" }
  ].filter(file => fileIdFromValue(file.value));
  if (!files.length) return null;
  const box = element("div", "share-box");
  box.append(element("b", "share-title", "Передать клиенту"), element("p", "share-hint", "Ссылка откроется без кода владельца и работает 30 дней."));
  files.forEach(file => box.append(createShareRow(file, state[file.key] || "", code, orderId, order)));
  return box;
}

function createShareRow(file, shareToken, code, orderId, order) {
  const row = element("div", "share-row");
  const label = element("span", "share-file-label", file.label);
  const actions = element("div", "share-actions");
  row.append(label, actions);
  if (shareToken) renderActiveShare(actions, file, shareToken, code, orderId, order);
  else {
    const createButton = element("button", "share-button", "Создать ссылку");
    createButton.type = "button";
    createButton.addEventListener("click", async () => {
      createButton.disabled = true;
      createButton.textContent = "Создаю…";
      try {
        const token = await setFileShare(file.value, true, code);
        saveModelState(orderId, { [file.key]: token });
        actions.replaceChildren();
        renderActiveShare(actions, file, token, code, orderId, order);
        syncReadyStatus(orderId, order).catch(() => {
          setOrdersStatus("Ссылка создана, но клиентская страница пока не обновилась.", "error");
        });
      } catch (error) {
        createButton.disabled = false;
        createButton.textContent = "Создать ссылку";
        setOrdersStatus(error.message, "error");
      }
    });
    actions.append(createButton);
  }
  return row;
}

function renderActiveShare(actions, file, token, code, orderId, order) {
  const publicUrl = sharedFileUrl(file.value, token);
  const openLink = element("a", "share-open", "Открыть");
  openLink.href = publicUrl;
  openLink.target = "_blank";
  openLink.rel = "noopener";
  const copyButton = element("button", "share-button", "Копировать");
  copyButton.type = "button";
  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      copyButton.textContent = "Скопировано ✓";
      setTimeout(() => { copyButton.textContent = "Копировать"; }, 1800);
    } catch {
      window.prompt("Скопируй ссылку:", publicUrl);
    }
  });
  const closeButton = element("button", "share-close", "Закрыть ссылку");
  closeButton.type = "button";
  closeButton.addEventListener("click", async () => {
    closeButton.disabled = true;
    try {
      await setFileShare(file.value, false, code);
      saveModelState(orderId, { [file.key]: "" });
      actions.closest(".share-row").replaceWith(createShareRow(file, "", code, orderId, order));
      setOrdersStatus("Ссылка закрыта.", "success");
      syncReadyStatus(orderId, order).catch(() => {
        setOrdersStatus("Ссылка закрыта, но клиентская страница пока не обновилась.", "error");
      });
    } catch (error) {
      closeButton.disabled = false;
      setOrdersStatus(error.message, "error");
    }
  });
  actions.append(openLink, copyButton, closeButton);
}

async function setFileShare(value, enabled, code) {
  const id = fileIdFromValue(value);
  if (!id) throw new Error("Не получилось найти файл модели.");
  const response = await fetch(`${FILES_URL}/${encodeURIComponent(id)}`, {
    method: "POST",
    headers: { ...ownerHeaders(code), "Content-Type": "application/json" },
    body: JSON.stringify({ share: enabled })
  });
  const data = await readJson(response);
  if (response.status === 403) throw new Error("Код владельца не подошёл.");
  if (!response.ok || !data.ok) throw new Error(enabled ? "Не получилось создать ссылку." : "Не получилось закрыть ссылку.");
  if (enabled && !data.share) throw new Error("Сервер не вернул ссылку. Попробуй ещё раз.");
  return enabled ? String(data.share) : "";
}

function sharedFileUrl(value, token) {
  const id = fileIdFromValue(value);
  return id && token ? `${FILES_URL}/${encodeURIComponent(id)}?share=${encodeURIComponent(token)}` : "";
}

function fileIdFromValue(value) {
  try {
    const raw = typeof value === "object" && value ? String(value.id || value.url || "") : String(value || "");
    if (!raw) return "";
    if (!raw.includes("/") && !raw.includes(":")) return raw;
    const url = new URL(raw, "https://teens.make-it.kz");
    if (url.protocol !== "https:" || url.hostname !== "teens.make-it.kz") return "";
    const parts = url.pathname.split("/").filter(Boolean);
    const filesIndex = parts.indexOf("files");
    if (filesIndex < 0 || !parts[filesIndex + 2]) return "";
    return parts[filesIndex + 2];
  } catch { return ""; }
}

async function publishModelForCustomer(orderId, order, code) {
  let state = readModelStates()[orderId] || {};
  if (!validStatusCollection(order?.statusCollection)) return state;
  if (state.stl && !state.stlShare) {
    saveModelState(orderId, { stlShare: await setFileShare(state.stl, true, code) });
    state = readModelStates()[orderId] || state;
  }
  if (state.render && !state.renderShare) {
    saveModelState(orderId, { renderShare: await setFileShare(state.render, true, code) });
    state = readModelStates()[orderId] || state;
  }
  await syncReadyStatus(orderId, order);
  return state;
}

async function syncReadyStatus(orderId, order) {
  if (!validStatusCollection(order?.statusCollection)) return;
  const state = readModelStates()[orderId] || {};
  const stlShare = sharedFileUrl(state.stl, state.stlShare);
  const renderShare = sharedFileUrl(state.render, state.renderShare);
  await postCustomerStatus(orderId, order, stlShare ? "ready" : "processing", {
    modelJob: state.job || "",
    stlShare,
    renderShare
  });
}

async function postCustomerStatus(orderId, order, status, extra = {}) {
  const collection = statusCollectionName(order?.statusCollection);
  if (!collection) return;
  const response = await fetch(`${DATA_URL}/${encodeURIComponent(collection)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      status,
      orderNumber: String(orderId || "").slice(-8).toUpperCase(),
      printChoice: order?.printChoice === "self" ? "self" : "order",
      createdAt: new Date().toISOString(),
      ...extra
    })
  });
  const data = await readJson(response);
  if (!response.ok || !data.ok) throw new Error("Статус заказа не сохранился.");
}

function validStatusCollection(value) {
  return Boolean(statusCollectionName(value));
}

function statusCollectionName(value) {
  const raw = String(value || "");
  if (/^o[a-f0-9]{24}$/.test(raw)) return raw;
  const old = /^order-([a-f0-9]{48})$/.exec(raw);
  return old ? `o${old[1].slice(0, 24)}` : "";
}

async function fetchProtectedAsset(url, code) {
  const response = await fetch(url, { headers: ownerHeaders(code) });
  if (response.status === 403) throw new Error("Код владельца не подошёл.");
  if (!response.ok) throw new Error("Файл 3D не загрузился.");
  return response.blob();
}

function modelStatusText(status) {
  if (status === "queued") return "3D поставлена в очередь…";
  return "3D-модель создаётся…";
}

function findModelPanel(orderId) {
  return [...ordersList.querySelectorAll("[data-model-order]")].find(node => node.dataset.modelOrder === orderId) || null;
}

function readModelStates() {
  try { return JSON.parse(localStorage.getItem(MODEL_STATE_KEY) || "{}"); }
  catch { return {}; }
}

function saveModelState(orderId, state) {
  const states = readModelStates();
  states[orderId] = { ...(states[orderId] || {}), ...state };
  localStorage.setItem(MODEL_STATE_KEY, JSON.stringify(states));
}

function clearModelState(orderId) {
  const states = readModelStates();
  delete states[orderId];
  localStorage.setItem(MODEL_STATE_KEY, JSON.stringify(states));
}

function readPrintStates() {
  try { return JSON.parse(localStorage.getItem(PRINT_STATE_KEY) || "{}"); }
  catch { return {}; }
}

function safeServerUrl(value) {
  if (!value) return "";
  try {
    const raw = typeof value === "object" ? String(value.url || value.id || "") : String(value);
    if (!raw) return "";
    if (!raw.includes("/") && !raw.includes(":")) return `${FILES_URL}/${encodeURIComponent(raw)}`;
    const url = new URL(raw, "https://teens.make-it.kz");
    return url.protocol === "https:" && url.hostname === "teens.make-it.kz" ? url.href : "";
  } catch { return ""; }
}

async function loadPrivateImage(box, imageId, code) {
  try {
    const response = await fetch(`${FILES_URL}/${encodeURIComponent(imageId)}`, { headers: ownerHeaders(code) });
    if (response.status === 404) return void (box.textContent = "Картинка удалена: сервер хранит их 30 дней");
    if (response.status === 403) return void (box.textContent = "Код не тот");
    if (!response.ok) throw new Error();
    const image = document.createElement("img");
    image.alt = "Картинка заказа";
    image.src = URL.createObjectURL(await response.blob());
    box.replaceChildren(image);
  } catch { box.textContent = "Картинка сейчас не загрузилась"; }
}

function logout() {
  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = null;
  localStorage.removeItem(STORAGE_KEY);
  ordersList.replaceChildren();
  ordersPanel.hidden = true;
  loginPanel.hidden = false;
  logoutButton.hidden = true;
  setLoginStatus("");
}

function ownerHeaders(code) { return { "X-Owner": code }; }
function element(tag, className, text) { const node = document.createElement(tag); node.className = className; if (text !== undefined) node.textContent = text; return node; }
function detail(label, value) { const box = element("div", "order-detail"); box.append(element("small", "", label), element("p", "", String(value))); return box; }
function sourceLabel(value) { return ({ photo: "По фото", drawing: "По рисунку", description: "По описанию" })[value] || "Заказ"; }
function formatDate(value) { const date = new Date(value); return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("ru-RU", { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" }); }
function wordForm(number, forms) { const n = Math.abs(number) % 100, n1 = n % 10; if (n > 10 && n < 20) return forms[2]; if (n1 > 1 && n1 < 5) return forms[1]; if (n1 === 1) return forms[0]; return forms[2]; }
function setLoginStatus(message, type = "") { loginStatus.textContent = message; loginStatus.className = `form-status ${type}`; }
function setOrdersStatus(message, type = "") { ordersStatus.textContent = message; ordersStatus.className = `form-status ${type}`; }
async function readJson(response) { try { return await response.json(); } catch { return {}; } }
