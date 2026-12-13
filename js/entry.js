// =========================================================
// Visitor Entry Validation & Pass Generation
// =========================================================

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("visitorForm");
  if (!form) return;

  const nameInput = document.getElementById("visitorName");
  const phoneInput = document.getElementById("visitorPhone");
  const emailInput = document.getElementById("visitorEmail");
  const hostInput = document.getElementById("visitorHost");
  const purposeInput = document.getElementById("visitorPurpose");

  const banner = document.getElementById("entrySuccessBanner");
  const passCard = document.getElementById("passCard");
  const passStatusPill = document.getElementById("passStatusPill");
  const passIdEl = document.getElementById("passId");
  const passNameEl = document.getElementById("passName");
  const passPhoneEl = document.getElementById("passPhone");
  const passHostEl = document.getElementById("passHost");
  const passPurposeEl = document.getElementById("passPurpose");
  const passTimeEl = document.getElementById("passTime");
  const printBtn = document.getElementById("printPassBtn");
  const resetBtn = document.getElementById("resetEntryBtn");
  let hasIssuedPass = false;

  // Pre-fill host name if navigated from a host card on Logs page
  const prefillHost = new URLSearchParams(window.location.search).get("host");
  if (prefillHost && hostInput) {
    hostInput.value = prefillHost;
  }

  function setError(input, errorId, message) {
    const errEl = document.getElementById(errorId);
    if (errEl) errEl.textContent = message;
    input.setAttribute("aria-invalid", message ? "true" : "false");
  }

  function validateForm() {
    let valid = true;

    const name = nameInput.value.trim();
    if (name.length < 2) {
      setError(nameInput, "errName", "Please enter the visitor's full name (at least 2 letters).");
      valid = false;
    } else {
      setError(nameInput, "errName", "");
    }

    const phone = phoneInput.value.replace(/\D/g, "");
    if (!/^\d{10}$/.test(phone)) {
      setError(phoneInput, "errPhone", "Enter a valid 10-digit mobile number.");
      valid = false;
    } else {
      setError(phoneInput, "errPhone", "");
    }

    const email = emailInput.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError(emailInput, "errEmail", "Enter a valid email address.");
      valid = false;
    } else {
      setError(emailInput, "errEmail", "");
    }

    const host = hostInput.value.trim();
    if (host.length < 2) {
      setError(hostInput, "errHost", "Please type the host's name (at least 2 letters).");
      valid = false;
    } else {
      setError(hostInput, "errHost", "");
    }

    if (!purposeInput.value) {
      setError(purposeInput, "errPurpose", "Please choose the purpose of visit.");
      valid = false;
    } else {
      setError(purposeInput, "errPurpose", "");
    }

    return valid;
  }

  // Clear field errors live as the user edits
  [
    [nameInput, "errName"],
    [phoneInput, "errPhone"],
    [emailInput, "errEmail"],
    [hostInput, "errHost"],
    [purposeInput, "errPurpose"]
  ].forEach(([input, errId]) => {
    input.addEventListener("input", () => setError(input, errId, ""));
    input.addEventListener("change", () => setError(input, errId, ""));
  });

  function renderPass(visitor) {
    passIdEl.textContent = `PASS ID · ${visitor.id}`;
    passNameEl.textContent = visitor.name;
    passPhoneEl.textContent = visitor.phone;
    passHostEl.textContent = visitor.host;
    passPurposeEl.textContent = visitor.purpose;
    passTimeEl.textContent = visitor.checkInTime;
    passStatusPill.textContent = "CHECKED IN";
    passStatusPill.classList.add("active");

    passCard.classList.remove("issued");
    void passCard.offsetWidth; // Restart pop animation cleanly
    passCard.classList.add("issued");
    hasIssuedPass = true;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validateForm()) {
      if (typeof window.playRockerSound === "function") {
        window.playRockerSound();
      }
      return;
    }

    const now = new Date();
    const randomDigits = String(Math.floor(1000 + Math.random() * 9000));
    const visitor = {
      id: `AMI-${now.getFullYear()}-${randomDigits}`,
      name: nameInput.value.trim(),
      phone: phoneInput.value.replace(/\D/g, ""),
      email: emailInput.value.trim(),
      host: hostInput.value.trim(),
      purpose: purposeInput.value,
      checkInTime: now.toLocaleString([], {
        dateStyle: "medium",
        timeStyle: "short"
      }),
      checkOutTime: null,
      status: "Checked In"
    };

    const existing = typeof getVisitors === "function" ? getVisitors() : [];
    existing.unshift(visitor);
    localStorage.setItem("gatepass_visitors", JSON.stringify(existing));

    if (typeof updateHeaderCount === "function") {
      updateHeaderCount();
    }

    if (typeof window.playPlushSound === "function") {
      window.playPlushSound();
    }

    renderPass(visitor);
    banner.classList.remove("warn");
    banner.textContent = `Pass ${visitor.id} issued for ${visitor.name}!`;
    banner.classList.add("show");
  });

  printBtn?.addEventListener("click", () => {
    if (!hasIssuedPass) {
      if (typeof window.playRockerSound === "function") {
        window.playRockerSound();
      }
      banner.classList.add("warn");
      banner.textContent = "Please register a visitor first before printing a pass.";
      banner.classList.add("show");
      return;
    }

    if (typeof window.playPlushSound === "function") {
      window.playPlushSound();
    }
    window.print();
  });

  resetBtn?.addEventListener("click", () => {
    form.reset();
    hasIssuedPass = false;
    banner.classList.remove("show", "warn");
    passIdEl.textContent = "PASS ID · AMI-2026-0000";
    passNameEl.textContent = "Guest Name";
    passHostEl.textContent = "—";
    passPurposeEl.textContent = "—";
    passPhoneEl.textContent = "—";
    passTimeEl.textContent = "—";
    passStatusPill.textContent = "PREVIEW";
    passStatusPill.classList.remove("active");
    [
      [nameInput, "errName"],
      [phoneInput, "errPhone"],
      [emailInput, "errEmail"],
      [hostInput, "errHost"],
      [purposeInput, "errPurpose"]
    ].forEach(([input, errId]) => setError(input, errId, ""));
  });
});
