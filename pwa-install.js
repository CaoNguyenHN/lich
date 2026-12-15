/* Nút "Cài đặt ứng dụng":
 * - Chrome/Edge/Samsung Internet (Android, Windows, macOS, ChromeOS): dùng hộp thoại cài đặt của trình duyệt.
 * - iPhone/iPad: iOS không cho cài bằng nút, nên hiện hộp hướng dẫn từng bước.
 * - Trình duyệt nhúng (Zalo, Facebook, ...): hướng dẫn mở bằng trình duyệt chính trước.
 * - Đã cài rồi (đang chạy dạng ứng dụng): ẩn nút.
 */
(() => {
  const $ = (id) => document.getElementById(id);
  const box = $("pwa-install-box");
  const button = $("pwa-install");
  const dialog = $("pwa-install-dialog");
  const closeButton = $("pwa-install-close");
  const iosSteps = $("pwa-install-ios");
  const inappNote = $("pwa-install-inapp");
  const installedNote = $("pwa-install-done");
  if (!box || !button || !dialog) return;

  const ua = navigator.userAgent || "";
  // iPadOS 13+ báo là "Macintosh" nhưng có màn hình cảm ứng.
  const isIOS = /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isInApp = /FBAN|FBAV|FB_IAB|Instagram|Zalo|Line\/|Messenger|MicroMessenger|TikTok|Snapchat/i.test(ua);

  function isStandalone() {
    return navigator.standalone === true ||
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: window-controls-overlay)").matches ||
      window.matchMedia("(display-mode: minimal-ui)").matches;
  }

  let deferredPrompt = null;
  let lastFocus = null;

  function refresh() {
    box.hidden = isStandalone() || !(deferredPrompt || isIOS || isInApp);
  }

  /* ---------- hộp hướng dẫn ---------- */
  function openDialog(mode) {
    iosSteps.hidden = mode !== "ios" && !(isIOS && mode === "inapp-ios");
    inappNote.hidden = mode !== "inapp" && mode !== "inapp-ios";
    installedNote.hidden = mode !== "done";
    lastFocus = document.activeElement;
    dialog.hidden = false;
    document.body.classList.add("pwa-modal-open");
    closeButton.focus();
  }

  function closeDialog() {
    dialog.hidden = true;
    document.body.classList.remove("pwa-modal-open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  closeButton.addEventListener("click", closeDialog);
  dialog.addEventListener("click", (e) => { if (e.target === dialog) closeDialog(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !dialog.hidden) closeDialog(); });

  /* ---------- nút cài đặt ---------- */
  button.addEventListener("click", async () => {
    if (deferredPrompt) {
      const promptEvent = deferredPrompt;
      deferredPrompt = null;          // mỗi sự kiện chỉ dùng được một lần
      refresh();
      try {
        await promptEvent.prompt();
        await promptEvent.userChoice;
      } catch (_) { /* người dùng đóng hộp thoại */ }
      return;
    }
    if (isInApp) openDialog(isIOS ? "inapp-ios" : "inapp");
    else if (isIOS) openDialog("ios");
  });

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();               // giữ lại để gọi khi người dùng bấm nút
    deferredPrompt = e;
    refresh();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    refresh();
    openDialog("done");
  });

  ["standalone", "window-controls-overlay", "minimal-ui"].forEach((mode) => {
    const mq = window.matchMedia("(display-mode: " + mode + ")");
    if (mq.addEventListener) mq.addEventListener("change", refresh);
  });

  refresh();
})();
