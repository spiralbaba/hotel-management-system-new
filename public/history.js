
const historyTableBody = document.getElementById("historyTableBody");
const historyMessage = document.getElementById("historyMessage");

const historySearch = document.getElementById("historySearch");
const historyFrom = document.getElementById("historyFrom");
const historyTo = document.getElementById("historyTo");

const searchHistoryButton = document.getElementById("searchHistoryButton");
const resetHistoryButton = document.getElementById("resetHistoryButton");

const previousPageButton = document.getElementById("previousPageButton");
const nextPageButton = document.getElementById("nextPageButton");
const pageInfo = document.getElementById("pageInfo");

let currentPage = 1;
const pageLimit = 10;
let totalPages = 0;


// FORMAT DATE

function formatDate(dateValue) {

    if (!dateValue) return "-";

    const date = new Date(dateValue);

    if (isNaN(date.getTime())) return "-";

    return date.toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    });
}


// FORMAT AMOUNT

function formatAmount(amount) {

    return Number(amount || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}


// CREATE TABLE CELL

function createHistoryCell(value) {

    const cell = document.createElement("td");

    cell.textContent =
        value === null || value === undefined || value === ""
            ? "-"
            : value;

    return cell;
}


// SHOW MESSAGE

function showHistoryMessage(message, type = "info") {

    historyMessage.textContent = message;

    historyMessage.className = `history-message ${type}`;
}


// UPDATE PAGINATION

function updatePagination(pagination) {

    currentPage = pagination.currentPage;
    totalPages = pagination.totalPages;

    if (totalPages === 0) {
        pageInfo.textContent = "Page 0 of 0";
    } else {
        pageInfo.textContent =
            `Page ${currentPage} of ${totalPages} (${pagination.totalRecords} records)`;
    }

    previousPageButton.disabled =
        currentPage <= 1 || totalPages === 0;

    nextPageButton.disabled =
        currentPage >= totalPages || totalPages === 0;
}


// VALIDATE FILTERS

function validateHistoryFilters() {

    const from = historyFrom.value;
    const to = historyTo.value;

    if (from && to && from > to) {

        showHistoryMessage(
            "Checkout From date cannot be later than Checkout To date.",
            "error"
        );

        return false;
    }

    return true;
}


// FETCH CUSTOMER HISTORY

async function fetchCustomerHistory() {

    if (!validateHistoryFilters()) {
        return;
    }

    showHistoryMessage("Loading customer history...", "info");

    historyTableBody.replaceChildren();

    searchHistoryButton.disabled = true;
    resetHistoryButton.disabled = true;

    previousPageButton.disabled = true;
    nextPageButton.disabled = true;

    const params = new URLSearchParams();

    const search = historySearch.value.trim();
    const from = historyFrom.value;
    const to = historyTo.value;

    if (search) params.append("search", search);
    if (from) params.append("from", from);
    if (to) params.append("to", to);

    params.append("page", currentPage);
    params.append("limit", pageLimit);

    try {

        const response = await fetch(
            `/api/customers/history?${params.toString()}`
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.message || "Failed to fetch customer history."
            );
        }

        const history = result.data || [];
        const pagination = result.pagination;

        if (!pagination) {
            throw new Error("Invalid history response from server.");
        }

        updatePagination(pagination);

        if (history.length === 0) {

            showHistoryMessage(
                "No customer history found for the selected filters.",
                "empty"
            );

            return;
        }

        history.forEach(customer => {

            const totalAmount = Number(customer.total_amount || 0);
            const amountPaid = Number(customer.amount_paid || 0);
            const refundAmount = Number(customer.refund_amount || 0);

            // Actual rent charged is the settled amount.
            const settledAmount = totalAmount;

            const row = document.createElement("tr");

            const values = [
                customer.name,
                `${customer.document_type || "-"} - ${customer.document_number || "-"}`,
                customer.room_number,
                formatDate(customer.check_in_time),
                formatDate(customer.check_out_time),
                formatAmount(customer.room_price),
                customer.billable_days,
                formatAmount(totalAmount),
                formatAmount(amountPaid),
                formatAmount(refundAmount),
                formatAmount(settledAmount)
            ];

            values.forEach(value => {
                row.appendChild(createHistoryCell(value));
            });

            // Append each record only once.
            historyTableBody.appendChild(row);
        });

        showHistoryMessage("", "");

    } catch (error) {

        console.error("Customer history error:", error);

        showHistoryMessage(
            error.message || "Unable to load customer history.",
            "error"
        );

        pageInfo.textContent = "Page 0 of 0";
        totalPages = 0;

    } finally {

        searchHistoryButton.disabled = false;
        resetHistoryButton.disabled = false;

        if (totalPages === 0) {
            previousPageButton.disabled = true;
            nextPageButton.disabled = true;
        } else {
            previousPageButton.disabled = currentPage <= 1;
            nextPageButton.disabled = currentPage >= totalPages;
        }
    }
}


// SEARCH BUTTON

searchHistoryButton.addEventListener("click", () => {

    currentPage = 1;
    fetchCustomerHistory();
});


// RESET FILTERS

resetHistoryButton.addEventListener("click", () => {

    historySearch.value = "";
    historyFrom.value = "";
    historyTo.value = "";

    currentPage = 1;

    fetchCustomerHistory();
});


// PREVIOUS PAGE

previousPageButton.addEventListener("click", () => {

    if (currentPage > 1) {
        currentPage--;
        fetchCustomerHistory();
    }
});


// NEXT PAGE

nextPageButton.addEventListener("click", () => {

    if (currentPage < totalPages) {
        currentPage++;
        fetchCustomerHistory();
    }
});


// SEARCH ON ENTER

historySearch.addEventListener("keydown", event => {

    if (event.key === "Enter") {
        currentPage = 1;
        fetchCustomerHistory();
    }
});


// LOAD HISTORY WHEN PAGE OPENS

fetchCustomerHistory();
