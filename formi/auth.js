const authForms = document.querySelector("#authForms");
const authIntro = document.querySelector("#authIntro");
const accountPanel = document.querySelector("#accountPanel");
const loginForm = document.querySelector("#loginForm");
const registerForm = document.querySelector("#registerForm");
const printName = document.querySelector("#printName");
const printNameLabel = document.querySelector("#printNameLabel");
const registerButton = registerForm.querySelector("button[type=submit]");
const showLogin = document.querySelector("#showLogin");
const showRegister = document.querySelector("#showRegister");
const loginMessage = document.querySelector("#loginMessage");
const registerMessage = document.querySelector("#registerMessage");
const accountMessage = document.querySelector("#accountMessage");
const accountName = document.querySelector("#accountName");
const accountOrders = document.querySelector("#accountOrders");
const accountEmpty = document.querySelector("#accountEmpty");
const logoutButton = document.querySelector("#logoutButton");
const returnUrl = safeReturnUrl();
let accountRequest;

if (returnUrl) {
  authIntro.textContent = new URLSearchParams(window.location.search).get("action") === "save"
    ? "После входа ты вернёшься к заказу и сможешь добавить его в свой список."
    : "Войди или создай аккаунт, чтобы вернуться к заказу и скачать модель.";
}

loginForm.addEventListener("submit", handleLogin);
registerForm.addEventListener("submit", handleRegister);
showLogin.addEventListener("click", () => switchForm(false, true));
showRegister.addEventListener("click", () => switchForm(true, true));
logoutButton.addEventListener("click", () => {
  accountRequest?.abort();
  window.FormiGame?.stop();
  window.FormiAuth.logout();
  accountPanel.hidden = true;
  authForms.hidden = false;
  authIntro.hidden = false;
  accountOrders.replaceChildren();
  loginForm.reset();
  registerForm.reset();
  setMessage(loginMessage, "");
  setMessage(registerMessage, "");
  switchForm(false, true);
});

if (window.FormiAuth.currentUser()) {
  if (returnUrl) window.location.replace(returnUrl);
  else showAccount();
} else if (returnUrl) {
  showPrintName();
}

async function showPrintName() {
  registerButton.disabled = true;
  try {
    const key = new URL(returnUrl).searchParams.get("key");
    const order = await window.FormiOrderStatus.load(key, AbortSignal.timeout(5000));
    if (order?.printChoice !== "order") return;
    printNameLabel.hidden = false;
    printName.hidden = false;
    printName.required = true;
  } catch { /* Если статус сейчас недоступен, обычная регистрация продолжает работать. */ }
  finally { registerButton.disabled = false; }
}

async function handleLogin(event) {
  event.preventDefault();
  setMessage(loginMessage, "Входим…");
  setFormDisabled(loginForm, true);
  try {
    await window.FormiAuth.login(loginForm.elements.username.value, loginForm.elements.password.value);
    loginForm.reset();
    if (returnUrl) return window.location.replace(returnUrl);
    await showAccount();
  } catch (error) {
    setMessage(loginMessage, error.message, "error");
  } finally {
    setFormDisabled(loginForm, false);
  }
}

async function handleRegister(event) {
  event.preventDefault();
  const password = registerForm.elements["new-password"].value;
  if (password !== registerForm.elements["new-password-again"].value) {
    setMessage(registerMessage, "Пароли не совпадают.", "error");
    return;
  }
  setMessage(registerMessage, "Создаём аккаунт…");
  setFormDisabled(registerForm, true);
  try {
    await window.FormiAuth.createAccount(registerForm.elements.username.value, password, printName.hidden ? undefined : printName.value);
    registerForm.reset();
    if (returnUrl) return window.location.replace(returnUrl);
    await showAccount();
  } catch (error) {
    setMessage(registerMessage, error.message, "error");
  } finally {
    setFormDisabled(registerForm, false);
  }
}

function safeReturnUrl() {
  const value = new URLSearchParams(window.location.search).get("return");
  if (!value) return "";
  try {
    const url = new URL(value, window.location.href);
    const sameOrigin = url.origin === window.location.origin;
    const isOrderPage = url.pathname === new URL("order.html", window.location.href).pathname;
    const validKey = /^[a-f0-9]{48}$/.test(url.searchParams.get("key") || "");
    return sameOrigin && isOrderPage && validKey ? url.href : "";
  } catch { return ""; }
}

function switchForm(register, focus) {
  loginForm.hidden = register;
  registerForm.hidden = !register;
  showLogin.setAttribute("aria-pressed", String(!register));
  showRegister.setAttribute("aria-pressed", String(register));
  if (focus) (register ? registerForm : loginForm).elements.username.focus();
}

async function showAccount() {
  accountRequest?.abort();
  accountRequest = new AbortController();
  const { signal } = accountRequest;
  authForms.hidden = true;
  authIntro.hidden = true;
  accountPanel.hidden = false;
  accountName.textContent = window.FormiAuth.currentUser();
  accountOrders.replaceChildren();
  accountEmpty.hidden = true;
  setMessage(accountMessage, "Загружаем заказы…");
  try {
    const orders = await window.FormiAuth.getOrders();
    if (signal.aborted) return;
    accountEmpty.hidden = orders.length !== 0;
    const snapshots = orders.map(order => window.FormiOrderStatus.load(order.key, signal).catch(() => null));
    accountOrders.replaceChildren(...orders.map((order, index) => createOrderCard(order, snapshots[index], signal)));
    window.FormiGame?.start(snapshots);
    setMessage(accountMessage, "");
  } catch (error) {
    if (!signal.aborted) setMessage(accountMessage, error.message, "error");
  }
}

function createOrderCard(order, snapshot, signal) {
  const card = document.createElement("a");
  card.className = "account-order-card";
  const url = new URL("order.html", window.location.href);
  url.searchParams.set("key", order.key);
  card.href = url.href;
  const number = document.createElement("b");
  number.textContent = `Заказ № ${order.orderNumber || "—"}`;
  const date = document.createElement("span");
  const value = new Date(order.createdAt || "");
  date.textContent = Number.isNaN(value.getTime()) ? "Открыть заказ" : value.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
  const status = document.createElement("span");
  status.className = "account-order-status";
  status.textContent = "Проверяем статус…";
  snapshot.then(result => {
    if (signal.aborted) return;
    status.textContent = window.FormiOrderStatus.labels[result?.status] || "Статус пока недоступен";
    status.dataset.status = result?.status || "";
    if (result?.orderNumber && result.orderNumber !== "—") number.textContent = `Заказ № ${result.orderNumber}`;
  });
  card.append(number);
  const details = order.summary || window.FormiOrderInfo.sourceNames[order.sourceType];
  if (typeof details === "string" && details) {
    const summary = document.createElement("span");
    summary.className = "account-order-summary";
    summary.textContent = details;
    card.append(summary);
  }
  card.append(date, status);
  return card;
}

function setFormDisabled(form, disabled) {
  [...form.elements].forEach(element => { element.disabled = disabled; });
  showLogin.disabled = disabled;
  showRegister.disabled = disabled;
}

function setMessage(node, message, type = "") {
  node.textContent = message;
  node.className = `form-status ${type}`;
}
