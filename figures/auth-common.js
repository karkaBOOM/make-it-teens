(function () {
  const DATA_URL = "https://teens.make-it.kz/api/data/u-kdcgdyns";
  const SESSION_KEY = "formi-user-session-u-kdcgdyns-v1";
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  function normalizeLogin(value) {
    return String(value || "").trim().toLocaleLowerCase("ru-RU");
  }

  function validateLogin(value) {
    const login = normalizeLogin(value);
    if (!/^[\p{L}\p{N}_-]{3,24}$/u.test(login)) {
      throw new Error("Ник: от 3 до 24 букв или цифр, можно _ и -." );
    }
    return login;
  }

  function validatePassword(value) {
    const password = String(value || "");
    if (password.length < 8) throw new Error("В пароле нужно минимум 8 символов.");
    return password;
  }

  async function collectionForLogin(login) {
    const digest = await crypto.subtle.digest("SHA-256", encoder.encode(login));
    return `a${bytesToHex(new Uint8Array(digest)).slice(0, 24)}`;
  }

  async function deriveKey(password, salt) {
    const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" },
      material,
      { name: "AES-GCM", length: 256 },
      true,
      ["encrypt", "decrypt"]
    );
  }

  async function encryptVault(key, vault) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(JSON.stringify(vault)));
    return { iv: bytesToBase64(iv), data: bytesToBase64(new Uint8Array(encrypted)) };
  }

  async function decryptVault(key, record) {
    try {
      const plain = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: base64ToBytes(record.iv) },
        key,
        base64ToBytes(record.data)
      );
      const value = JSON.parse(decoder.decode(plain));
      if (!value || !Array.isArray(value.orders)) throw new Error();
      return value;
    } catch {
      throw new Error("Ник или пароль не подошёл.");
    }
  }

  async function loadRecords(collection) {
    const response = await fetch(`${DATA_URL}/${encodeURIComponent(collection)}`);
    const data = await readJson(response);
    if (response.status === 404) return [];
    if (!response.ok || !data.ok) throw new Error("Не получилось связаться с аккаунтом.");
    return (Array.isArray(data.items) ? data.items : [])
      .map(item => item?.value && typeof item.value === "object" ? item.value : item)
      .filter(item => item && item.iv && item.data && item.salt);
  }

  async function saveRecord(session, vault) {
    const encrypted = await encryptVault(session.key, vault);
    const response = await fetch(`${DATA_URL}/${encodeURIComponent(session.collection)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: 1, salt: session.salt, ...encrypted, updatedAt: new Date().toISOString() })
    });
    const data = await readJson(response);
    if (!response.ok || !data.ok) throw new Error("Не получилось сохранить аккаунт.");
  }

  async function createAccount(loginValue, passwordValue, firstNameValue) {
    const login = validateLogin(loginValue);
    const password = validatePassword(passwordValue);
    const firstName = String(firstNameValue ?? "").trim();
    if (firstNameValue !== undefined && !/^[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*$/u.test(firstName)) {
      throw new Error("Укажи только имя, без фамилии и контактов.");
    }
    if (firstName.length > 40) throw new Error("В имени может быть до 40 символов.");
    const collection = await collectionForLogin(login);
    if ((await loadRecords(collection)).length) throw new Error("Такой ник уже занят.");
    const saltBytes = crypto.getRandomValues(new Uint8Array(16));
    const key = await deriveKey(password, saltBytes);
    const session = { login, collection, salt: bytesToBase64(saltBytes), key };
    await saveRecord(session, { login, ...(firstName && { firstName }), orders: [], createdAt: new Date().toISOString() });
    await saveSession(session);
    return login;
  }

  async function login(loginValue, passwordValue) {
    const loginName = validateLogin(loginValue);
    const password = validatePassword(passwordValue);
    const collection = await collectionForLogin(loginName);
    const records = await loadRecords(collection);
    if (!records.length) throw new Error("Ник или пароль не подошёл.");
    const latest = records[records.length - 1];
    const key = await deriveKey(password, base64ToBytes(latest.salt));
    await decryptVault(key, latest);
    await saveSession({ login: loginName, collection, salt: latest.salt, key });
    return loginName;
  }

  async function saveSession(session) {
    const rawKey = await crypto.subtle.exportKey("raw", session.key);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      login: session.login,
      collection: session.collection,
      salt: session.salt,
      key: bytesToBase64(new Uint8Array(rawKey))
    }));
  }

  async function readSession() {
    try {
      const value = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
      if (!value?.login || !/^a[a-f0-9]{24}$/.test(value.collection) || !value.key || !value.salt) return null;
      const key = await crypto.subtle.importKey("raw", base64ToBytes(value.key), { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
      return { ...value, key };
    } catch { return null; }
  }

  async function readVault(session) {
    const records = await loadRecords(session.collection);
    if (!records.length) throw new Error("Аккаунт пока не найден.");
    return decryptVault(session.key, records[records.length - 1]);
  }

  async function addOrders(orders) {
    const session = await readSession();
    if (!session) return false;
    const vault = await readVault(session);
    const clean = (Array.isArray(orders) ? orders : [])
      .filter(order => /^[a-f0-9]{48}$/.test(String(order?.key || "")))
      .map(order => {
        const previous = vault.orders.find(item => item.key === order.key);
        const summary = String(order.summary || previous?.summary || "").trim().slice(0, 700);
        const sourceType = order.sourceType || previous?.sourceType;
        return {
          key: String(order.key),
          orderNumber: String(order.orderNumber || "—").slice(0, 16),
          createdAt: order.createdAt || new Date().toISOString(),
          ...(summary && { summary }),
          ...(["photo", "drawing", "description"].includes(sourceType) && { sourceType })
        };
      });
    const merged = [...clean, ...vault.orders].filter((order, index, all) => all.findIndex(item => item.key === order.key) === index).slice(0, 50);
    if (JSON.stringify(merged) !== JSON.stringify(vault.orders)) {
      vault.orders = merged;
      await saveRecord(session, vault);
    }
    return true;
  }

  async function addOrder(order) {
    return addOrders([order]);
  }

  async function getOrders() {
    const session = await readSession();
    if (!session) return [];
    return (await readVault(session)).orders;
  }

  async function orderPreviewSession(orderKey) {
    if (!/^[a-f0-9]{48}$/.test(orderKey)) return null;
    const session = await readSession();
    if (!session) return null;
    const identity = encoder.encode(`preview:${session.collection}:${orderKey}`);
    const digest = await crypto.subtle.digest("SHA-256", identity);
    const collection = `p${bytesToHex(new Uint8Array(digest)).slice(0, 24)}`;
    return { ...session, collection };
  }

  async function getOrderPreview(orderKey) {
    const session = await orderPreviewSession(orderKey);
    if (!session) return "";
    const records = await loadRecords(session.collection);
    if (!records.length) return "";
    const value = await decryptVault(session.key, records[records.length - 1]);
    return window.FormiOrderInfo.previewSource(value.preview);
  }

  async function saveOrderPreview(orderKey, value) {
    const preview = window.FormiOrderInfo.previewSource(value);
    if (!preview) return false;
    const session = await orderPreviewSession(orderKey);
    if (!session) return false;
    const records = await loadRecords(session.collection);
    if (records.length) {
      const latest = await decryptVault(session.key, records[records.length - 1]);
      if (latest.preview === preview) return true;
    }
    await saveRecord(session, { orders: [], preview });
    return true;
  }

  function currentUser() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null")?.login || ""; }
    catch { return ""; }
  }

  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  function bytesToHex(bytes) {
    return [...bytes].map(value => value.toString(16).padStart(2, "0")).join("");
  }

  function bytesToBase64(bytes) {
    let value = "";
    bytes.forEach(byte => { value += String.fromCharCode(byte); });
    return btoa(value);
  }

  function base64ToBytes(value) {
    return Uint8Array.from(atob(value), char => char.charCodeAt(0));
  }

  async function readJson(response) {
    try { return await response.json(); }
    catch { return {}; }
  }

  window.FormiAuth = { createAccount, login, logout, currentUser, getOrders, addOrder, addOrders, getOrderPreview, saveOrderPreview };
})();
