// =========================================================
// Live Visitor Logs (Search, Filter & Check-Out)
// =========================================================

(function () {
  document.addEventListener("DOMContentLoaded", () => {
    const logsBody = document.getElementById("logsTableBody");
    const emptyState = document.getElementById("logsEmptyState");
    const searchInput = document.getElementById("logSearch");
    const filterButtons = Array.from(document.querySelectorAll(".filter-pill"));
    const countLabel = document.getElementById("logsCountLabel");

    if (!logsBody) return;

    let currentFilter = "All";

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function checkOutVisitor(passId) {
      const visitors = typeof getVisitors === "function" ? getVisitors() : [];
      const now = new Date().toLocaleString([], {
        dateStyle: "medium",
        timeStyle: "short"
      });

      const updated = visitors.map((v) =>
        v.id === passId ? { ...v, status: "Checked Out", checkOutTime: now } : v
      );

      localStorage.setItem("gatepass_visitors", JSON.stringify(updated));
      if (typeof updateHeaderCount === "function") updateHeaderCount();
      if (typeof window.playPlushSound === "function") window.playPlushSound();
      renderLogs();
    }

    function renderLogs() {
      const visitors = typeof getVisitors === "function" ? getVisitors() : [];
      const query = (searchInput?.value || "").trim().toLowerCase();

      const filtered = visitors.filter((v) => {
        const matchesStatus = currentFilter === "All" || v.status === currentFilter;
        const matchesQuery =
          !query ||
          v.name.toLowerCase().includes(query) ||
          v.id.toLowerCase().includes(query) ||
          v.host.toLowerCase().includes(query) ||
          v.phone.toLowerCase().includes(query);
        return matchesStatus && matchesQuery;
      });

      if (countLabel) {
        countLabel.textContent = `${filtered.length} record${filtered.length === 1 ? "" : "s"}`;
      }

      if (!filtered.length) {
        logsBody.innerHTML = "";
        if (emptyState) emptyState.style.display = "block";
        return;
      }

      if (emptyState) emptyState.style.display = "none";

      logsBody.innerHTML = filtered
        .map((v) => {
          const isIn = v.status === "Checked In";
          return `
            <tr>
              <td data-label="Pass ID" class="mono">${escapeHtml(v.id)}</td>
              <td data-label="Visitor">
                <strong>${escapeHtml(v.name)}</strong>
                <div class="log-sub">${escapeHtml(v.email || "")}</div>
              </td>
              <td data-label="Phone" class="mono">${escapeHtml(v.phone)}</td>
              <td data-label="Host">${escapeHtml(v.host)}</td>
              <td data-label="Purpose">${escapeHtml(v.purpose)}</td>
              <td data-label="Time">
                <div>In: ${escapeHtml(v.checkInTime)}</div>
                ${v.checkOutTime ? `<div class="log-sub">Out: ${escapeHtml(v.checkOutTime)}</div>` : ""}
              </td>
              <td data-label="Status">
                <span class="status-badge ${isIn ? "in" : "out"}">
                  ${escapeHtml(v.status)}
                </span>
              </td>
              <td data-label="Action">
                ${
                  isIn
                    ? `<button type="button" class="btn btn-dark btn-sm checkout-btn" data-id="${escapeHtml(v.id)}">Check Out</button>`
                    : `<span class="mono log-done">Completed</span>`
                }
              </td>
            </tr>
          `;
        })
        .join("");
    }

    logsBody.addEventListener("click", (e) => {
      const btn = e.target.closest(".checkout-btn");
      if (!btn) return;
      checkOutVisitor(btn.dataset.id);
    });

    searchInput?.addEventListener("input", renderLogs);

    filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        currentFilter = btn.dataset.filter || "All";
        filterButtons.forEach((b) => b.classList.toggle("active", b === btn));
        renderLogs();
      });
    });

    renderLogs();
  });
})();
