(function () {
  const DATA_URL = "https://teens.make-it.kz/api/data/u-kdcgdyns";
  const labels = {
    accepted: "Заказ принят",
    processing: "Создаём 3D-модель",
    ready: "3D-модель готова",
    failed: "Нужно повторить генерацию",
    printing: "Передано на печать"
  };

  function collectionName(key) {
    return /^[a-f0-9]{48}$/.test(key) ? `o${key.slice(0, 24)}` : "";
  }

  async function load(key, signal) {
    const collection = collectionName(key);
    if (!collection) throw new Error("Ссылка на заказ не подходит.");
    const response = await fetch(`${DATA_URL}/${collection}`, { signal });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error("Не получилось проверить заказ.");
    const data = await response.json();
    if (!data.ok) throw new Error("Не получилось проверить заказ.");
    const events = (Array.isArray(data.items) ? data.items : [])
      .map(item => item?.value && typeof item.value === "object" ? item.value : item)
      .filter(value => value && typeof value === "object")
      .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
    const snapshot = Object.assign({}, ...events);
    if (!Object.hasOwn(labels, snapshot.status)) delete snapshot.status;
    return { ...snapshot, orderCreatedAt: events.find(event => event.createdAt)?.createdAt };
  }

  window.FormiOrderStatus = { collectionName, load, labels };
})();
