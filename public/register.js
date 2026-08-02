/**
 * 骑手注册页逻辑
 */

const form = document.getElementById("register-form");
const nicknameInput = document.getElementById("nickname");
const errorEl = document.getElementById("register-error");

async function init() {
  await I18n.load();
  I18n.apply();
  I18n.bindLangButtons(async () => {
    I18n.apply();
  });

  const me = await fetch("/api/me").then((r) => r.json());
  if (me.loggedIn) {
    window.location.href = "/chat";
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorEl.hidden = true;

  const nickname = nicknameInput.value.trim();
  try {
    const response = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nickname }),
    });
    const data = await response.json();
    if (!response.ok) {
      errorEl.textContent = data.error || I18n.t("register.error.failed");
      errorEl.hidden = false;
      return;
    }
    window.location.href = "/chat";
  } catch (err) {
    console.error("注册失败:", err);
    errorEl.textContent = I18n.t("register.error.failed");
    errorEl.hidden = false;
  }
});

init();
