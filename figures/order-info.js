(function () {
  const storageKey = "formi-customer-orders-u-kdcgdyns-v1";
  const sourceNames = { photo: "По фото", drawing: "По рисунку", description: "По описанию" };

  function readRecent() {
    try {
      const orders = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return Array.isArray(orders) ? orders.filter(order => /^[a-f0-9]{48}$/.test(order?.key || "")) : [];
    } catch { return []; }
  }

  function previewSource(value) {
    if (typeof value !== "string") return "";
    if (value.length <= 180000 && /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(value)) return value;
    if (!value || value.length > 1000) return "";
    try {
      const url = new URL(value, "https://teens.make-it.kz");
      return url.origin === "https://teens.make-it.kz" ? url.href : "";
    } catch { return ""; }
  }

  window.FormiOrderInfo = { storageKey, readRecent, sourceNames, previewSource };
})();
