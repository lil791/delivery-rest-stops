/**
 * 前端共享 i18n 工具（默认中文，Cookie 持久化）
 */
window.I18n = (() => {
  let translations = {};
  let currentLocale = "zh";

  function t(key, ...args) {
    let text = translations[key] || key;
    args.forEach((arg) => {
      text = text.replace("%s", String(arg));
    });
    return text;
  }

  function apply(root = document) {
    document.documentElement.lang = currentLocale;
    const titleEl = root.querySelector("title[data-i18n]");
    if (titleEl) {
      document.title = t(titleEl.dataset.i18n);
    }

    root.querySelectorAll("[data-i18n]").forEach((el) => {
      if (el.tagName === "TITLE") return;
      el.textContent = t(el.dataset.i18n);
    });

    root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      el.placeholder = t(el.dataset.i18nPlaceholder);
    });

    root.querySelectorAll("[data-i18n-attr]").forEach((el) => {
      el.dataset.i18nAttr.split(";").forEach((pair) => {
        const [attr, key] = pair.split(":");
        if (attr && key) {
          el.setAttribute(attr.trim(), t(key.trim()));
        }
      });
    });

    const zhBtn = root.getElementById?.("lang-zh") || document.getElementById("lang-zh");
    const enBtn = root.getElementById?.("lang-en") || document.getElementById("lang-en");
    if (zhBtn && enBtn) {
      zhBtn.classList.toggle("active", currentLocale === "zh");
      enBtn.classList.toggle("active", currentLocale === "en");
      zhBtn.setAttribute("aria-pressed", currentLocale === "zh" ? "true" : "false");
      enBtn.setAttribute("aria-pressed", currentLocale === "en" ? "true" : "false");
    }
  }

  async function load() {
    const response = await fetch("/api/locale");
    if (!response.ok) throw new Error("加载语言包失败");
    const data = await response.json();
    currentLocale = data.locale;
    translations = data.translations || {};
    return data;
  }

  async function switchLocale(lang) {
    const response = await fetch(`/api/locale/${lang}`, { method: "POST" });
    if (!response.ok) throw new Error("切换语言失败");
    const data = await response.json();
    currentLocale = data.locale;
    translations = data.translations || {};
    apply();
    return data;
  }

  function bindLangButtons(onSwitch) {
    const zhBtn = document.getElementById("lang-zh");
    const enBtn = document.getElementById("lang-en");
    if (!zhBtn || !enBtn) return;

    zhBtn.addEventListener("click", async () => {
      if (currentLocale !== "zh") {
        await switchLocale("zh");
        if (onSwitch) await onSwitch("zh");
      }
    });
    enBtn.addEventListener("click", async () => {
      if (currentLocale !== "en") {
        await switchLocale("en");
        if (onSwitch) await onSwitch("en");
      }
    });
  }

  return {
    get locale() {
      return currentLocale;
    },
    get translations() {
      return translations;
    },
    t,
    apply,
    load,
    switchLocale,
    bindLangButtons,
  };
})();
