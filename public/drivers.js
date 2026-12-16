
const addDriverButton = document.getElementById("addDriverButton");
const addDriverForm = document.getElementById("addDriverForm");
const saveDriverButton = document.getElementById("saveDriverButton");
const cancelDriverButton = document.getElementById("cancelDriverButton");

const driverName = document.getElementById("driverName");
const driverAge = document.getElementById("driverAge");
const driverGender = document.getElementById("driverGender");
const driverCompany = document.getElementById("driverCompany");
const driverBrand = document.getElementById("driverBrand");
const driverLocation = document.getElementById("driverLocation");

const addDriverMessage = document.getElementById("addDriverMessage");

const driversTableBody = document.getElementById("driversTableBody");
const message = document.getElementById("message");
const driverCount = document.getElementById("driverCount");

const searchDriver = document.getElementById("searchDriver");
const availabilityFilter = document.getElementById("availabilityFilter");
const statusFilter = document.getElementById("statusFilter");
const resetFilters = document.getElementById("resetFilters");

const modifyDriverForm = document.getElementById("modifyDriverForm");
const modifyDriverId = document.getElementById("modifyDriverId");
const modifyDriverName = document.getElementById("modifyDriverName");
const modifyDriverAge = document.getElementById("modifyDriverAge");
const modifyDriverGender = document.getElementById("modifyDriverGender");
const modifyDriverCompany = document.getElementById("modifyDriverCompany");
const modifyDriverBrand = document.getElementById("modifyDriverBrand");
const modifyDriverLocation = document.getElementById("modifyDriverLocation");

const saveModifyDriverButton =
    document.getElementById("saveModifyDriverButton");

const deleteDriverButton =
    document.getElementById("deleteDriverButton");

const cancelModifyDriverButton =
    document.getElementById("cancelModifyDriverButton");

const modifyDriverMessage =
    document.getElementById("modifyDriverMessage");

let allDrivers = [];
let isAdmin = false;


// ========================================
// HELPER FUNCTIONS
// ========================================

function showMessage(element, text, type = "error") {

    element.textContent = text;
    element.className = "driver-form-message";

    if (text) {
        element.classList.add(`${type}-message`);
    }

}


function getDriverStatus(active) {
    return Number(active) === 1 ? "Active" : "Inactive";
}


function createCell(value) {

    const cell = document.createElement("td");
    cell.textContent = value ?? "-";

    return cell;

}


function createStatusBadge(value, type) {

    const badge = document.createElement("span");

    badge.className = `driver-status-badge ${type}-${String(value).toLowerCase()}`;
    badge.textContent = value;

    return badge;

}


function createActionButton(text, className, driverId) {

    const button = document.createElement("button");

    button.type = "button";
    button.textContent = text;
    button.className = className;
    button.dataset.id = driverId;

    return button;

}


function setButtonLoading(button, loading, originalText) {

    button.disabled = loading;
    button.textContent = loading ? "Please wait..." : originalText;

}


function validateDriver(data, ageValue, messageElement) {

    if (
        !data.name ||
        !ageValue ||
        !data.gender ||
        !data.company ||
        !data.brand
    ) {
        showMessage(
            messageElement,
            "Please fill all required driver details."
        );

        return false;
    }

    const age = Number(ageValue);

    if (!Number.isInteger(age) || age < 18 || age > 100) {
        showMessage(
            messageElement,
            "Driver age must be a whole number between 18 and 100."
        );

        return false;
    }

    return true;

}



function getDriverFormData(prefix = "") {

    const idPrefix = prefix ? `${prefix}Driver` : "driver";

    return {
        name: document.getElementById(`${idPrefix}Name`).value.trim(),
        age: Number(document.getElementById(`${idPrefix}Age`).value),
        gender: document.getElementById(`${idPrefix}Gender`).value,
        company: document.getElementById(`${idPrefix}Company`).value.trim(),
        brand: document.getElementById(`${idPrefix}Brand`).value.trim(),
        location: document.getElementById(`${idPrefix}Location`).value.trim()
    };

}



// ========================================
// CHECK USER ROLE
// ========================================

async function checkUserRole() {

    try {

        const response = await fetch("/api/auth/protected");

        if (!response.ok) {
            window.location.href = "/login.html";
            return false;
        }

        const data = await response.json();

        isAdmin = data.user.role === "ADMIN";

        addDriverButton.style.display =
            isAdmin ? "inline-block" : "none";

        document.getElementById("actionsHeader").style.display =
            isAdmin ? "table-cell" : "none";

        return true;

    } catch (error) {

        console.error(error);
        message.textContent = "Unable to verify user.";

        return false;

    }

}


// ========================================
// ADD DRIVER
// ========================================

addDriverButton.addEventListener("click", () => {

    addDriverForm.style.display = "block";
    modifyDriverForm.style.display = "none";

    showMessage(addDriverMessage, "");

    addDriverForm.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

});


function resetAddForm() {

    driverName.value = "";
    driverAge.value = "";
    driverGender.value = "";
    driverCompany.value = "";
    driverBrand.value = "";
    driverLocation.value = "";

    showMessage(addDriverMessage, "");

    addDriverForm.style.display = "none";

}


cancelDriverButton.addEventListener("click", resetAddForm);


saveDriverButton.addEventListener("click", async () => {

    const driverData = getDriverFormData();

    if (!validateDriver(driverData, driverAge.value, addDriverMessage)) {
        return;
    }

    setButtonLoading(saveDriverButton, true, "Save Driver");

    try {

        const response = await fetch("/api/drivers", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(driverData)
        });

        const data = await response.json();

        if (!response.ok) {
            showMessage(
                addDriverMessage,
                data.message || "Unable to add driver."
            );
            return;
        }

        resetAddForm();

        await loadDrivers();

        showMessage(message, "Driver added successfully.", "success");

    } catch (error) {

        console.error(error);

        showMessage(addDriverMessage, "Server error. Please try again.");

    } finally {

        setButtonLoading(saveDriverButton, false, "Save Driver");

    }

});


// ========================================
// LOAD DRIVERS
// ========================================

async function loadDrivers() {

    try {

        const response = await fetch("/api/drivers");

        if (!response.ok) {
            message.textContent = "Unable to load drivers.";
            return;
        }

        allDrivers = await response.json();

        applyFilters();

    } catch (error) {

        console.error(error);

        message.textContent = "Server error while loading drivers.";

    }

}


// ========================================
// DISPLAY DRIVERS
// ========================================

function displayDrivers(drivers) {

    driversTableBody.replaceChildren();

    driverCount.textContent =
        `${drivers.length} ${drivers.length === 1 ? "Driver" : "Drivers"}`;

    if (drivers.length === 0) {

        message.textContent = "No drivers found.";
        return;

    }

    message.textContent = "";

    drivers.forEach((driver) => {

        const row = document.createElement("tr");

        row.append(
            createCell(driver.id),
            createCell(driver.name),
            createCell(driver.age),
            createCell(driver.gender),
            createCell(driver.company),
            createCell(driver.brand)
        );

        const availabilityCell = document.createElement("td");

        availabilityCell.appendChild(
            createStatusBadge(
                driver.availability || "UNKNOWN",
                "availability"
            )
        );

        row.appendChild(availabilityCell);

        row.appendChild(createCell(driver.location || "-"));

        const statusCell = document.createElement("td");

        statusCell.appendChild(
            createStatusBadge(
                getDriverStatus(driver.active),
                "driver"
            )
        );

        row.appendChild(statusCell);

        if (isAdmin) {

            const actionCell = document.createElement("td");
            actionCell.className = "driver-action-cell";

            const modifyButton = createActionButton(
                "Modify",
                "modifyDriverButton",
                driver.id
            );

            const statusButton = createActionButton(
                Number(driver.active) === 1 ? "Deactivate" : "Activate",
                Number(driver.active) === 1
                    ? "deactivateDriverButton"
                    : "activateDriverButton",
                driver.id
            );

            statusButton.dataset.active = driver.active;

            actionCell.append(modifyButton, statusButton);

            row.appendChild(actionCell);

        }

        driversTableBody.appendChild(row);

    });

}


// ========================================
// MODIFY DRIVER - OPEN FORM
// ========================================

driversTableBody.addEventListener("click", (event) => {

    const button = event.target.closest(".modifyDriverButton");

    if (!button) {
        return;
    }

    const driver = allDrivers.find(
        (item) => String(item.id) === button.dataset.id
    );

    if (!driver) {
        return;
    }

    modifyDriverId.value = driver.id;
    modifyDriverName.value = driver.name || "";
    modifyDriverAge.value = driver.age || "";
    modifyDriverGender.value = driver.gender || "";
    modifyDriverCompany.value = driver.company || "";
    modifyDriverBrand.value = driver.brand || "";
    modifyDriverLocation.value = driver.location || "";

    showMessage(modifyDriverMessage, "");

    modifyDriverForm.style.display = "block";
    addDriverForm.style.display = "none";

    modifyDriverForm.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

});


// ========================================
// UPDATE DRIVER
// ========================================

saveModifyDriverButton.addEventListener("click", async () => {

    const id = modifyDriverId.value;
    const driverData = getDriverFormData("modify");

    if (!validateDriver(
        driverData,
        modifyDriverAge.value,
        modifyDriverMessage
    )) {
        return;
    }

    setButtonLoading(saveModifyDriverButton, true, "Update Driver");

    try {

        const response = await fetch(`/api/drivers/${id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(driverData)
        });

        const data = await response.json();

        if (!response.ok) {
            showMessage(
                modifyDriverMessage,
                data.message || "Unable to update driver."
            );
            return;
        }

        modifyDriverForm.style.display = "none";

        await loadDrivers();

        showMessage(message, "Driver updated successfully.", "success");

    } catch (error) {

        console.error(error);

        showMessage(modifyDriverMessage, "Server error. Please try again.");

    } finally {

        setButtonLoading(saveModifyDriverButton, false, "Update Driver");

    }

});


// ========================================
// ACTIVATE / DEACTIVATE DRIVER
// ========================================

driversTableBody.addEventListener("click", async (event) => {

    const button = event.target.closest(
        ".activateDriverButton, .deactivateDriverButton"
    );

    if (!button) {
        return;
    }

    const id = button.dataset.id;
    const currentlyActive = Number(button.dataset.active) === 1;
    const newStatus = !currentlyActive;

    const action = newStatus ? "activate" : "deactivate";

    if (!confirm(`Are you sure you want to ${action} this driver?`)) {
        return;
    }

    const originalText = button.textContent;

    setButtonLoading(button, true, originalText);

    try {

        const response = await fetch(`/api/drivers/${id}/status`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                active: newStatus
            })
        });

        const data = await response.json();

        if (!response.ok) {
            showMessage(message, data.message || "Unable to update driver status.");
            return;
        }

        await loadDrivers();

        showMessage(
            message,
            data.message || `Driver ${action}d successfully.`,
            "success"
        );

    } catch (error) {

        console.error(error);

        showMessage(message, "Server error while updating driver status.");

    } finally {

        if (button.isConnected) {
            setButtonLoading(button, false, originalText);
        }

    }

});


// ========================================
// DELETE DRIVER
// ========================================

deleteDriverButton.addEventListener("click", async () => {

    const id = modifyDriverId.value;

    if (!confirm("Are you sure you want to permanently delete this driver?")) {
        return;
    }

    setButtonLoading(deleteDriverButton, true, "Delete Driver");

    try {

        const response = await fetch(`/api/drivers/${id}`, {
            method: "DELETE"
        });

        const data = await response.json();

        if (!response.ok) {
            showMessage(
                modifyDriverMessage,
                data.message || "Unable to delete driver."
            );
            return;
        }

        modifyDriverForm.style.display = "none";

        await loadDrivers();

        showMessage(message, "Driver deleted successfully.", "success");

    } catch (error) {

        console.error(error);

        showMessage(modifyDriverMessage, "Server error. Please try again.");

    } finally {

        setButtonLoading(deleteDriverButton, false, "Delete Driver");

    }

});


cancelModifyDriverButton.addEventListener("click", () => {

    modifyDriverForm.style.display = "none";

    showMessage(modifyDriverMessage, "");

});


// ========================================
// SEARCH AND FILTER
// ========================================

function applyFilters() {

    const searchValue = searchDriver.value.toLowerCase().trim();
    const availability = availabilityFilter.value;
    const status = statusFilter.value;

    const filteredDrivers = allDrivers.filter((driver) => {

        const searchMatches = [
            driver.name,
            driver.company,
            driver.brand
        ].some((value) =>
            String(value || "").toLowerCase().includes(searchValue)
        );

        const availabilityMatches =
            availability === "ALL" ||
            driver.availability === availability;

        const statusMatches =
            status === "ALL" ||
            String(Number(driver.active)) === status;

        return (
            searchMatches &&
            availabilityMatches &&
            statusMatches
        );

    });

    displayDrivers(filteredDrivers);

}


searchDriver.addEventListener("input", applyFilters);
availabilityFilter.addEventListener("change", applyFilters);
statusFilter.addEventListener("change", applyFilters);


resetFilters.addEventListener("click", () => {

    searchDriver.value = "";
    availabilityFilter.value = "ALL";
    statusFilter.value = "ALL";

    applyFilters();

});


// ========================================
// INITIALIZE
// ========================================

async function initializeDriversPage() {

    const authorized = await checkUserRole();

    if (!authorized) {
        return;
    }

    await loadDrivers();

}

initializeDriversPage();
