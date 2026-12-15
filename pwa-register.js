/* Đăng ký PWA, tự động/thủ công kiểm tra cập nhật và hiển thị thông báo cập nhật. */
(() => {
  if (!("serviceWorker" in navigator)) {
    const status = document.getElementById("pwa-check-status");
    const btn = document.getElementById("pwa-check-update");
    if (btn) btn.hidden = true;
    if (status) status.textContent = "";
    return;
  }

  const $ = (id) => document.getElementById(id);
  const toast = $("pwa-update-toast");
  const toastDesc = $("pwa-update-desc");
  const applyButton = $("pwa-update-now");
  const laterButton = $("pwa-update-later");
  const checkButton = $("pwa-check-update");
  const statusEl = $("pwa-check-status");
  const versionEl = $("app-version");

  const CHECK_BUTTON_LABEL = checkButton ? checkButton.textContent : "";
  const MIN_AUTO_CHECK_GAP = 60 * 1000;       // tránh kiểm tra tự động dồn dập
  const INSTALL_TIMEOUT = 30 * 1000;          // thời gian chờ tải xong bản mới

  let registration = null;
  let waitingWorker = null;
  let hadController = !!navigator.serviceWorker.controller;
  let refreshing = false;
  let checking = false;
  let lastCheck = 0;
  let statusTimer = null;

  /* ---------- tiện ích ---------- */

  // Hỏi một service worker xem nó đang là phiên bản nào.
  function askVersion(worker) {
    return new Promise((resolve) => {
      if (!worker) return resolve(null);
      let done = false;
      const finish = (v) => { if (!done) { done = true; resolve(v); } };
      try {
        const channel = new MessageChannel();
        channel.port1.onmessage = (e) => finish(e.data && e.data.version || null);
        worker.postMessage({ type: "GET_VERSION" }, [channel.port2]);
      } catch (_) { finish(null); }
      setTimeout(() => finish(null), 2000);
    });
  }

  function setStatus(message, kind, autoClearMs) {
    if (!statusEl) return;
    window.clearTimeout(statusTimer);
    statusEl.textContent = message || "";
    statusEl.dataset.kind = kind || "";
    if (message && autoClearMs) {
      statusTimer = window.setTimeout(() => { statusEl.textContent = ""; statusEl.dataset.kind = ""; }, autoClearMs);
    }
  }

  function setBusy(busy) {
    checking = busy;
    if (!checkButton) return;
    checkButton.disabled = busy;
    checkButton.textContent = busy ? "Đang kiểm tra…" : CHECK_BUTTON_LABEL;
  }

  async function refreshVersionLabel() {
    if (!versionEl) return;
    const controller = navigator.serviceWorker.controller;
    const version = await askVersion(controller);
    if (version) versionEl.textContent = version;
  }

  /* ---------- thông báo cập nhật ---------- */

  async function showUpdate(worker) {
    waitingWorker = worker;
    if (applyButton) {
      applyButton.disabled = false;
      applyButton.textContent = "Cập nhật ngay";
    }
    const newVersion = await askVersion(worker);
    if (toastDesc) {
      toastDesc.textContent = newVersion
        ? "Phiên bản " + newVersion + " đã được tải về. Cập nhật để sử dụng bản mới nhất."
        : "Bản cập nhật đã được tải về. Cập nhật để sử dụng phiên bản mới nhất.";
    }
    if (toast) toast.hidden = false;
    return newVersion;
  }

  function hideUpdate() {
    if (toast) toast.hidden = true;
  }

  if (laterButton) laterButton.addEventListener("click", hideUpdate);

  if (applyButton) applyButton.addEventListener("click", () => {
    if (!waitingWorker) return;
    applyButton.disabled = true;
    applyButton.textContent = "Đang cập nhật…";
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
    // Dự phòng: nếu worker mới không kích hoạt được thì cho bấm lại.
    window.setTimeout(() => {
      if (!refreshing) {
        applyButton.disabled = false;
        applyButton.textContent = "Cập nhật ngay";
      }
    }, 8000);
  });

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // Lần cài đặt đầu tiên (chưa có controller trước đó): không cần tải lại trang.
    if (!hadController) { hadController = true; refreshVersionLabel(); return; }
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  /* ---------- kiểm tra cập nhật ---------- */

  // Chờ worker mới tải xong. Trả về "installed" | "redundant" | "timeout".
  function waitForInstall(worker) {
    return new Promise((resolve) => {
      if (worker.state === "installed" || worker.state === "activated") return resolve("installed");
      if (worker.state === "redundant") return resolve("redundant");
      const timer = window.setTimeout(() => { cleanup(); resolve("timeout"); }, INSTALL_TIMEOUT);
      const onChange = () => {
        if (worker.state === "installed" || worker.state === "activated") { cleanup(); resolve("installed"); }
        else if (worker.state === "redundant") { cleanup(); resolve("redundant"); }
      };
      const cleanup = () => { window.clearTimeout(timer); worker.removeEventListener("statechange", onChange); };
      worker.addEventListener("statechange", onChange);
    });
  }

  /**
   * manual = true: người dùng bấm nút -> luôn hiển thị kết quả.
   * manual = false: kiểm tra nền -> chỉ hiện thông báo khi thực sự có bản mới.
   */
  async function checkForUpdate(manual) {
    if (!registration || checking) return;
    if (!navigator.onLine) {
      if (manual) setStatus("Không có kết nối mạng. Hãy kết nối Internet rồi thử lại.", "warn", 6000);
      return;
    }
    if (!manual && Date.now() - lastCheck < MIN_AUTO_CHECK_GAP) return;
    lastCheck = Date.now();
    setBusy(true);
    if (manual) setStatus("Đang kiểm tra bản cập nhật…", "info");

    try {
      // Bản mới đã được tải sẵn từ trước (ví dụ người dùng từng bấm "Để sau").
      if (registration.waiting && navigator.serviceWorker.controller) {
        const v = await showUpdate(registration.waiting);
        if (manual) setStatus(v ? "Có phiên bản mới " + v + "." : "Có phiên bản mới.", "ok", 8000);
        return;
      }

      await registration.update();

      const worker = registration.installing || registration.waiting;
      if (worker && navigator.serviceWorker.controller) {
        if (manual) setStatus("Đã phát hiện bản mới, đang tải về…", "info");
        const result = await waitForInstall(worker);
        if (result === "installed") {
          const v = await showUpdate(registration.waiting || worker);
          if (manual) setStatus(v ? "Có phiên bản mới " + v + "." : "Có phiên bản mới.", "ok", 8000);
        } else if (manual) {
          setStatus("Không tải được bản cập nhật. Vui lòng thử lại sau.", "error", 8000);
        }
      } else if (manual) {
        const current = await askVersion(navigator.serviceWorker.controller);
        setStatus(
          current ? "Bạn đang dùng phiên bản mới nhất (" + current + ")." : "Bạn đang dùng phiên bản mới nhất.",
          "ok", 8000
        );
      }
    } catch (error) {
      console.warn("Kiểm tra cập nhật thất bại:", error);
      if (manual) setStatus("Không kiểm tra được bản cập nhật. Vui lòng thử lại sau.", "error", 8000);
    } finally {
      setBusy(false);
    }
  }

  if (checkButton) checkButton.addEventListener("click", () => checkForUpdate(true));

  /* ---------- khởi tạo ---------- */

  async function init() {
    try {
      registration = await navigator.serviceWorker.register("./sw.js", {
        scope: "./",
        updateViaCache: "none"
      });
    } catch (error) {
      console.warn("Không thể khởi tạo chế độ PWA:", error);
      if (checkButton) checkButton.hidden = true;
      return;
    }

    refreshVersionLabel();

    // Bản mới do chính trình duyệt phát hiện (kể cả khi không do mình gọi update()).
    registration.addEventListener("updatefound", () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener("statechange", () => {
        if (installing.state === "installed" && navigator.serviceWorker.controller) {
          showUpdate(registration.waiting || installing);
        }
      });
    });

    // Đã có bản chờ kích hoạt từ trước.
    if (registration.waiting && navigator.serviceWorker.controller) showUpdate(registration.waiting);

    checkForUpdate(false);
    window.addEventListener("online", () => checkForUpdate(false));

    // Ứng dụng PWA thường được "mở lại" từ nền mà KHÔNG tải lại trang,
    // nên phải kiểm tra khi quay lại màn hình.
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") checkForUpdate(false);
    });
    window.addEventListener("focus", () => checkForUpdate(false));
    window.addEventListener("pageshow", (e) => { if (e.persisted) checkForUpdate(false); });

    // Dự phòng khi ứng dụng mở liên tục nhiều giờ: 2 giờ/lần, chỉ khi đang hiển thị
    // và người dùng không bật chế độ tiết kiệm dữ liệu.
    window.setInterval(() => {
      const conn = navigator.connection;
      if (document.visibilityState !== "visible") return;
      if (conn && conn.saveData) return;
      checkForUpdate(false);
    }, 2 * 60 * 60 * 1000);
  }

  if (document.readyState === "complete") init();
  else window.addEventListener("load", init);
})();
