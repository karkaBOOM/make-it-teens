(function () {
  const counterId = 115035805;
  const scriptUrl = `https://mc.yandex.ru/metrika/tag.js?id=${counterId}`;
  if (Array.from(document.scripts).some((script) => script.src === scriptUrl)) return;

  window.ym = window.ym || function () {
    (window.ym.a = window.ym.a || []).push(arguments);
  };
  window.ym.l = Date.now();

  const tag = document.createElement("script");
  tag.async = true;
  tag.src = scriptUrl;
  document.head.append(tag);

  const referrer = document.referrer ? new URL(document.referrer) : null;
  window.ym(counterId, "init", {
    ssr: true,
    url: location.origin + location.pathname,
    referrer: referrer ? referrer.origin + referrer.pathname : "",
    accurateTrackBounce: true,
    webvisor: false,
    clickmap: false,
    trackLinks: false,
  });
})();
