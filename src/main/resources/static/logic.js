document.addEventListener("DOMContentLoaded", () => {
    // 1. Excel Upload
    const excelFile = document.getElementById("excelFile");
    if (excelFile) excelFile.addEventListener("change", handleFileUpload);

    // 2. Database Page Filters
    const dateFilter = document.getElementById("dateFilter");
    if (dateFilter) dateFilter.addEventListener("change", applyFilters);

    const searchInput = document.getElementById("searchInput");
    if (searchInput) searchInput.addEventListener("input", applyFilters);

    // 3. Export Functionality
    const exportBtn = document.getElementById("exportBtn");
    if (exportBtn) exportBtn.addEventListener("click", openExportModal);

    const cancelExport = document.getElementById("cancelExport");
    if (cancelExport) {
        cancelExport.addEventListener("click", () => {
            document.getElementById("exportModal").classList.add("hidden");
        });
    }

    const downloadExport = document.getElementById("downloadExport");
    if (downloadExport) downloadExport.addEventListener("click", exportWithSelectedColumns);

    // 4. Imported Data Page Filters
    const importSearch = document.getElementById("importSearch");
    if (importSearch) importSearch.addEventListener("input", filterImported);

    // 5. Load Data if on Database Page
    if (document.getElementById("dbTableBody")) {
        loadDBFromBackend();
    }

    // 6. Dashboard Stats Loading
    if (document.getElementById("matchedCount")) {
        loadDashboardStats();
    }

    // 7. Export Matches Button (Imported Page)
    const exportImportBtn = document.getElementById("exportImportBtn");
    if (exportImportBtn) exportImportBtn.addEventListener("click", openImportExportModal);

    // 8. Auto-reset stats on Imported Page load (if table empty)
    // This ensures if user refreshes imported page (losing file), stats reset to 0
    if (importSearch && document.querySelector("#settlementTable tbody").children.length === 0) {
        updateDashboardStats();
    }
});

function toggleMenu() {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("overlay");
    if (sidebar) sidebar.classList.toggle("open");
    if (overlay) overlay.classList.toggle("show");
}

function closeMenu() {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("overlay");
    if (sidebar) sidebar.classList.remove("open");
    if (overlay) overlay.classList.remove("show");
}

function goTo(page) {
    window.location.href = page;
}

/* ==========================================================================
   FILE UPLOAD & PARSING
   ========================================================================== */

function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const fileNameDisplay = document.getElementById("uploadedFileName");
    if (fileNameDisplay) fileNameDisplay.innerText = file.name;

    const reader = new FileReader();

    reader.onload = function (e) {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet);

        loadSettlementTable(rows);

        // Show the DB table container
        const dbContainer = document.getElementById("dbTableContainer");
        if (dbContainer) {
            dbContainer.style.display = "block";
            // Check if DB is loaded, if not load it
            const dbBody = document.getElementById("dbTableBody");
            if (!dbBody || dbBody.children.length === 0) {
                loadDBFromBackend().then(() => matchRecords());
            } else {
                matchRecords();
            }
        } else {
            matchRecords();
        }
    };

    reader.readAsArrayBuffer(file);
}

function loadSettlementTable(data) {
    const tbody = document.querySelector("#settlementTable tbody");
    if (!tbody) return;

    tbody.innerHTML = "";

    data.forEach(row => {
        const tr = document.createElement("tr");
        // Safe access to properties
        const txnNo = row["Transaction no."] || "";
        const amount = row["Amount"] || "";
        const taxPct = row["Tax %"] || row["Tax%"] || "";
        const taxAmt = row["Tax amount"] || "";

        tr.innerHTML = `
            <td>${txnNo}</td>
            <td>${amount}</td>
            <td>${taxPct}</td>
            <td>${taxAmt}</td>
        `;
        tbody.appendChild(tr);
    });
}

function matchRecords() {
    const dbRows = document.querySelectorAll("#dbTable tbody tr");
    const settlementRows = document.querySelectorAll("#settlementTable tbody tr");

    if (dbRows.length === 0 || settlementRows.length === 0) return;

    // Clear old highlights
    document.querySelectorAll(".match-green").forEach(el => el.classList.remove("match-green"));

    // Index DB rows by Amount
    const dbMap = new Map();
    dbRows.forEach(row => {
        const amount = row.cells[1].innerText.trim(); // 2nd column is Amount
        const refNo = row.cells[3].innerText.trim(); // 4th column is Ref No
        // Simple key for now
        if (!dbMap.has(amount)) {
            dbMap.set(amount, []);
        }
        dbMap.get(amount).push(row);
    });

    settlementRows.forEach(sRow => {
        const sTxnNo = sRow.cells[0].innerText.trim();
        const sAmount = sRow.cells[1].innerText.trim();
        const sTaxAmt = sRow.cells[3].innerText.trim();

        if (dbMap.has(sAmount)) {
            // Check for potential matches in DB rows with same amount
            const candidates = dbMap.get(sAmount);
            candidates.forEach(dRow => {
                const dRefNo = dRow.cells[3].innerText.trim();
                const dTaxAmt = dRow.cells[5].innerText.trim(); // 6th col is Tax Amount

                // Loose match criteria: RefNo match OR Tax Amount match
                let isMatch = false;

                // If amounts match and tax amounts also match (precision logic?)
                if (sTaxAmt === dTaxAmt && sTaxAmt !== "") {
                    isMatch = true;
                }
                // Or if Ref No matches
                if (sTxnNo === dRefNo && sTxnNo !== "") {
                    isMatch = true;
                }

                if (isMatch) {
                    sRow.classList.add("match-green");
                    dRow.classList.add("match-green");
                }
            });
        }
    });

    updateDashboardStats(); // Optional if stats need update
}

function updateDashboardStats() {
    // calculate stats based on .match-green rows in Settlement Table
    const matches = document.querySelectorAll("#settlementTable tbody tr.match-green");

    let count = matches.length;
    let totalAmt = 0;
    let totalTaxAmt = 0;
    let totalTaxPct = 0;

    matches.forEach(row => {
        // Col 1: Amount, Col 2: Tax %, Col 3: Tax Amt (indexes 1, 2, 3)
        const amt = parseFloat(row.cells[1].innerText) || 0;
        const taxPct = parseFloat(row.cells[2].innerText) || 0;
        const taxAmt = parseFloat(row.cells[3].innerText) || 0;

        totalAmt += amt;
        totalTaxPct += taxPct;
        totalTaxAmt += taxAmt;
    });

    // Calculate Unmatched Amount
    // We iterate ALL rows to find full total, then subtract matched.
    let fullTotalAmt = 0;

    const allRows = document.querySelectorAll("#settlementTable tbody tr");
    if (allRows.length > 0) {
        allRows.forEach(row => {
            fullTotalAmt += parseFloat(row.cells[1].innerText) || 0;
        });
    }

    const unmatched = fullTotalAmt - totalAmt; // Total (All) - Matched (Green)

    const stats = {
        count: count,
        txnMatchCount: count,
        amount: totalAmt.toFixed(2),
        unmatchedAmount: unmatched.toFixed(2),
        taxPercent: totalTaxPct.toFixed(2),
        taxAmount: totalTaxAmt.toFixed(2)
    };

    sessionStorage.setItem("dashboardStats", JSON.stringify(stats));
    console.log("Stats saved:", stats);
}

function loadDashboardStats() {
    const statsStr = sessionStorage.getItem("dashboardStats");
    if (!statsStr) return;

    const stats = JSON.parse(statsStr);

    setText("matchedCount", stats.count);
    setText("txnMatchCount", stats.txnMatchCount);
    setText("amountMatchCount", stats.amount);
    setText("unmatchedAmount", stats.unmatchedAmount);
    setText("taxPercentMatchCount", stats.taxPercent);
    setText("taxAmountMatchCount", stats.taxAmount);
}

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.innerText = val;
}

/* ==========================================================================
   BACKEND LOADING & DB TABLE
   ========================================================================== */

function loadDBFromBackend() {
    return fetch('/api/transactions')
        .then(response => {
            if (!response.ok) throw new Error("Network response was not ok");
            return response.json();
        })
        .then(data => {
            renderDBTable(data);
            populateDateDropdownFromData(data);
        })
        .catch(error => console.error("Error loading DB:", error));
}

function renderDBTable(data) {
    const tbody = document.getElementById("dbTableBody");
    if (!tbody) return;

    tbody.innerHTML = "";

    data.forEach(txn => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${txn.transactionDate || ""}</td>
            <td>${txn.amount || ""}</td>
            <td>${txn.invoiceNo || ""}</td>
            <td>${txn.transactionRefNo || ""}</td>
            <td>${txn.taxPercent || ""}</td>
            <td>${txn.taxAmount || ""}</td>
            <td>${txn.total || ""}</td>
        `;
        tbody.appendChild(tr);
    });
}

/* ==========================================================================
   DROPDOWN & FILTERING
   ========================================================================== */

function populateDateDropdownFromData(data) {
    const select = document.getElementById("dateFilter");
    if (!select) return;

    select.innerHTML = '<option value="ALL">All Dates</option>';
    const uniqueDates = new Set();

    data.forEach(txn => {
        if (txn.transactionDate) uniqueDates.add(txn.transactionDate);
    });

    uniqueDates.forEach(date => {
        const option = document.createElement("option");
        option.value = date;
        option.innerText = date;
        select.appendChild(option);
    });
}

function applyFilters() {
    const dateFilter = document.getElementById("dateFilter");
    const searchInput = document.getElementById("searchInput");

    if (!dateFilter || !searchInput) return;

    const selectedDate = dateFilter.value;
    const searchText = searchInput.value.toLowerCase();

    document.querySelectorAll("#dbTable tbody tr").forEach(row => {
        const rowDate = row.cells[0].innerText;
        const rowText = row.innerText.toLowerCase();

        const matchesDate = (selectedDate === "ALL" || rowDate === selectedDate);
        const matchesSearch = (searchText === "" || rowText.includes(searchText));

        row.style.display = (matchesDate && matchesSearch) ? "" : "none";
    });

    matchRecords();
}

function filterImported() {
    const searchInput = document.getElementById("importSearch");
    if (!searchInput) return;

    const searchText = searchInput.value.toLowerCase();

    document.querySelectorAll("#settlementTable tbody tr").forEach(row => {
        const rowText = row.innerText.toLowerCase();
        const show = (searchText === "" || rowText.includes(searchText));
        row.style.display = show ? "" : "none";
    });
}

/* ==========================================================================
   EXPORT FUNCTIONALITY
   ========================================================================== */

/* ==========================================================================
   EXPORT LOGIC (Unified)
   ========================================================================== */

let currentExportContext = ""; // 'db' or 'import'

function openExportModal() {
    setupExportModal("db");
}

function openImportExportModal() {
    setupExportModal("import");
}

function setupExportModal(context) {
    currentExportContext = context;
    const modal = document.getElementById("exportModal");
    const checkboxContainer = document.getElementById("columnCheckboxes");

    if (!modal) {
        console.error("Export modal not found in DOM.");
        return;
    }

    if (!checkboxContainer) {
        console.error("Checkbox container not found in DOM.");
        return;
    }

    checkboxContainer.innerHTML = "";

    let headersSelector = "";
    if (context === "db") headersSelector = "#dbTable thead th";
    else headersSelector = "#settlementTable thead th";

    const headers = document.querySelectorAll(headersSelector);
    if (headers.length === 0) {
        console.warn("No headers found for selector:", headersSelector);
        return;
    }

    headers.forEach((th, index) => {
        const label = document.createElement("label");
        label.style.display = "flex";
        label.style.alignItems = "center";
        label.style.gap = "10px";
        label.style.fontSize = "16px";
        label.style.cursor = "pointer";

        label.innerHTML = `<input type="checkbox" value="${index}" checked style="width: 18px; height: 18px;"> ${th.innerText}`;
        checkboxContainer.appendChild(label);
    });

    // Handle cancel button (ensure only one listener if possible, strictly we add duplicates here but it just hides modal so valid)
    const cancelBtn = document.getElementById("cancelExport");
    if (cancelBtn) {
        // Clone to remove old listeners
        const newCancel = cancelBtn.cloneNode(true);
        cancelBtn.parentNode.replaceChild(newCancel, cancelBtn);
        newCancel.addEventListener("click", () => {
            document.getElementById("exportModal").classList.add("hidden");
        });
    }

    // Handle download button
    const dlBtn = document.getElementById("downloadExport");
    if (dlBtn) {
        const newDl = dlBtn.cloneNode(true);
        dlBtn.parentNode.replaceChild(newDl, dlBtn);
        newDl.addEventListener("click", exportWithSelectedColumns);
    }

    modal.classList.remove("hidden");
}

function exportWithSelectedColumns() {
    const checkboxContainer = document.getElementById("columnCheckboxes");
    if (!checkboxContainer) return;

    const selectedIndexes = Array.from(
        checkboxContainer.querySelectorAll("input:checked")
    ).map(cb => Number(cb.value));

    if (selectedIndexes.length === 0) {
        alert("Please select at least one column");
        return;
    }

    const rows = [];
    let tableId = "";
    let fileName = "";
    let rowSelector = "";

    if (currentExportContext === "db") {
        tableId = "#dbTable";
        fileName = "Database_Export.xlsx";
        // Export visible DB rows
        rowSelector = "#dbTable tbody tr";
    } else {
        tableId = "#settlementTable";
        fileName = "Matched_Export.xlsx";
        // Export ONLY matched rows for Import context
        rowSelector = "#settlementTable tbody tr.match-green";
    }

    // Headers
    const headers = [];
    document.querySelectorAll(`${tableId} thead th`).forEach((th, i) => {
        if (selectedIndexes.includes(i)) headers.push(th.innerText);
    });
    rows.push(headers);

    // Data rows
    const dataRows = document.querySelectorAll(rowSelector);

    if (currentExportContext === "import" && dataRows.length === 0) {
        alert("No matches found to export.");
        return;
    }

    dataRows.forEach(tr => {
        // Skip hidden rows if filters applied (for DB)
        if (tr.style.display === "none") return;

        const row = [];
        tr.querySelectorAll("td").forEach((td, i) => {
            if (selectedIndexes.includes(i)) row.push(td.innerText);
        });
        rows.push(row);
    });

    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Export");
    XLSX.writeFile(workbook, fileName);

    document.getElementById("exportModal").classList.add("hidden");
}
