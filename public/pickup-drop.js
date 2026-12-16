
const customerType = document.getElementById("customerType");

const hotelCustomerSection =
    document.getElementById("hotelCustomerSection");

const guestSection =
    document.getElementById("guestSection");

const customerSelect =
    document.getElementById("customerSelect");

const driverSelect =
    document.getElementById("driverSelect");

const assignJourneyButton =
    document.getElementById("assignJourneyButton");

const formMessage =
    document.getElementById("formMessage");

const journeyMessage =
    document.getElementById("journeyMessage");

const journeysTableBody =
    document.getElementById("journeysTableBody");

const statusFilter =
    document.getElementById("statusFilter");

const serviceTypeFilter =
    document.getElementById("serviceTypeFilter");

const searchJourney =
    document.getElementById("searchJourney");

const journeyCount =
    document.getElementById("journeyCount");

let allJourneys = [];


// ========================================
// MESSAGE HELPER
// ========================================

function showMessage(element, message, type = "") {

    element.textContent = message;

    element.className =
        element === formMessage
            ? "pickup-message"
            : "journey-message";

    if (type) {
        element.classList.add(`${type}-message`);
    }

}


// ========================================
// CUSTOMER TYPE
// ========================================

customerType.addEventListener("change", () => {

    const isHotelCustomer = customerType.value === "HOTEL";

    hotelCustomerSection.style.display =
        isHotelCustomer ? "flex" : "none";

    guestSection.style.display =
        isHotelCustomer ? "none" : "grid";

    showMessage(formMessage, "");

});


// ========================================
// LOAD EXISTING CUSTOMERS
// ========================================

async function loadCustomers() {

    try {

        const response = await fetch("/api/customers");

        if (!response.ok) {
            throw new Error("Unable to load customers.");
        }

        const customers = await response.json();

        customerSelect.replaceChildren();

        const defaultOption = document.createElement("option");

        defaultOption.value = "";
        defaultOption.textContent = "Select Customer";

        customerSelect.appendChild(defaultOption);

        customers.forEach((customer) => {

            const option = document.createElement("option");

            option.value = customer.id;

            option.textContent =
                `${customer.name} - Room ${customer.room_number ?? "-"}`;

            customerSelect.appendChild(option);

        });

        if (customers.length === 0) {

            defaultOption.textContent = "No active customers available";

        }

    } catch (error) {

        console.error(error);

        showMessage(formMessage, error.message, "error");

    }

}


// ========================================
// LOAD AVAILABLE DRIVERS
// ========================================

async function loadAvailableDrivers() {

    try {

        const response = await fetch("/api/drivers");

        if (!response.ok) {
            throw new Error("Unable to load drivers.");
        }

        const drivers = await response.json();

        const availableDrivers = drivers.filter((driver) =>
            Number(driver.active) === 1 &&
            driver.availability === "AVAILABLE"
        );

        driverSelect.replaceChildren();

        const defaultOption = document.createElement("option");

        defaultOption.value = "";

        defaultOption.textContent =
            availableDrivers.length > 0
                ? "Select Driver"
                : "No available drivers";

        driverSelect.appendChild(defaultOption);

        availableDrivers.forEach((driver) => {

            const option = document.createElement("option");

            option.value = driver.id;

            option.textContent =
                `${driver.name} - ${driver.company} - ${driver.brand}`;

            driverSelect.appendChild(option);

        });

    } catch (error) {

        console.error(error);

        showMessage(formMessage, error.message, "error");

    }

}


// ========================================
// FORM VALIDATION
// ========================================

function validateJourneyForm() {

    const type = customerType.value;

    const driverId = driverSelect.value;

    const location =
        document.getElementById("pickupLocation").value.trim();

    const destination =
        document.getElementById("destination").value.trim();

    const serviceTime =
        document.getElementById("serviceTime").value;

    if (!driverId || !location || !destination || !serviceTime) {

        return "Please fill all required journey details.";

    }

    if (type === "HOTEL" && !customerSelect.value) {

        return "Please select a hotel customer.";

    }

    if (type === "GUEST") {

        const guestName =
            document.getElementById("guestName").value.trim();

        const guestPhone =
            document.getElementById("guestPhone").value.trim();

        if (!guestName || !guestPhone) {

            return "Please enter guest name and phone number.";

        }

    }

    return null;

}


// ========================================
// ASSIGN JOURNEY
// ========================================

assignJourneyButton.addEventListener("click", async () => {

    showMessage(formMessage, "");

    const validationError = validateJourneyForm();

    if (validationError) {

        showMessage(formMessage, validationError, "error");

        return;

    }

    const type = customerType.value;

    const journeyData = {

        driver_id: Number(driverSelect.value),

        service_type:
            document.getElementById("serviceType").value,

        location:
            document.getElementById("pickupLocation").value.trim(),

        destination:
            document.getElementById("destination").value.trim(),

        service_time:
            document.getElementById("serviceTime").value

    };


    if (type === "HOTEL") {

        journeyData.customer_id =
            Number(customerSelect.value);

    } else {

        journeyData.customer_name =
            document.getElementById("guestName").value.trim();

        journeyData.guest_phone =
            document.getElementById("guestPhone").value.trim();

    }


    assignJourneyButton.disabled = true;

    assignJourneyButton.textContent = "Assigning...";

    try {

        const response = await fetch("/api/pickups", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify(journeyData)

        });

        const data = await response.json();

        if (!response.ok) {

            showMessage(
                formMessage,
                data.message || "Unable to assign journey.",
                "error"
            );

            return;

        }

        resetJourneyForm();

        await Promise.all([
            loadAvailableDrivers(),
            loadJourneys()
        ]);

        showMessage(
            formMessage,
            `Journey #${data.journeyId} assigned successfully.`,
            "success"
        );

    } catch (error) {

        console.error(error);

        showMessage(
            formMessage,
            "Server error while assigning journey.",
            "error"
        );

    } finally {

        assignJourneyButton.disabled = false;

        assignJourneyButton.textContent = "Assign Journey";

    }

});


// ========================================
// RESET JOURNEY FORM
// ========================================

function resetJourneyForm() {

    customerType.value = "HOTEL";

    hotelCustomerSection.style.display = "flex";
    guestSection.style.display = "none";

    customerSelect.value = "";

    document.getElementById("guestName").value = "";
    document.getElementById("guestPhone").value = "";

    document.getElementById("serviceType").value = "PICKUP";

    document.getElementById("pickupLocation").value = "";
    document.getElementById("destination").value = "";
    document.getElementById("serviceTime").value = "";

    driverSelect.value = "";

}


// ========================================
// CREATE TABLE CELL
// ========================================

function createCell(value) {

    const cell = document.createElement("td");

    cell.textContent = value ?? "-";

    return cell;

}


// ========================================
// CREATE STATUS BADGE
// ========================================

function createStatusBadge(status) {

    const badge = document.createElement("span");

    badge.className =
        `journey-status-badge journey-${status.toLowerCase()}`;

    badge.textContent = status.replace("_", " ");

    return badge;

}


// ========================================
// CREATE SERVICE BADGE
// ========================================

function createServiceBadge(serviceType) {

    const badge = document.createElement("span");

    badge.className =
        `journey-service-badge service-${serviceType.toLowerCase()}`;

    badge.textContent = serviceType;

    return badge;

}


// ========================================
// CREATE ACTION BUTTON
// ========================================

function createActionButton(label, id, action, className) {

    const button = document.createElement("button");

    button.type = "button";

    button.textContent = label;

    button.dataset.id = id;

    button.dataset.action = action;

    button.className = className;

    return button;

}


// ========================================
// LOAD JOURNEYS
// ========================================

async function loadJourneys() {

    journeysTableBody.replaceChildren();

    try {

        const response = await fetch("/api/pickups");

        if (!response.ok) {
            throw new Error("Unable to load journeys.");
        }

        allJourneys = await response.json();

        applyJourneyFilter();

    } catch (error) {

        console.error(error);

        allJourneys = [];

        applyJourneyFilter();

        showMessage(journeyMessage, error.message, "error");

    }

}


// ========================================
// DISPLAY JOURNEYS
// ========================================

function displayJourneys(journeys) {

    journeysTableBody.replaceChildren();

    journeyCount.textContent =
        `${journeys.length} ${journeys.length === 1 ? "journey" : "journeys"}`;

    if (journeys.length === 0) {

        const row = document.createElement("tr");

        const cell = document.createElement("td");

        cell.colSpan = 10;

        cell.className = "journey-empty-message";

        cell.textContent = "No journeys found.";

        row.appendChild(cell);

        journeysTableBody.appendChild(row);

        return;

    }

    journeys.forEach((journey) => {

        const row = document.createElement("tr");

        row.appendChild(createCell(journey.id));

        row.appendChild(createCell(journey.customer_name));

        row.appendChild(createCell(journey.guest_phone));

        row.appendChild(createCell(journey.driver_name));

        const serviceCell = document.createElement("td");

        serviceCell.appendChild(
            createServiceBadge(journey.service_type)
        );

        row.appendChild(serviceCell);

        row.appendChild(createCell(journey.location));

        row.appendChild(createCell(journey.destination));

        const journeyDate = journey.service_time
            ? new Date(journey.service_time).toLocaleString()
            : "-";

        row.appendChild(createCell(journeyDate));

        const statusCell = document.createElement("td");

        statusCell.appendChild(
            createStatusBadge(journey.status)
        );

        row.appendChild(statusCell);


        // ACTIONS

        const actionCell = document.createElement("td");

        actionCell.className = "journey-action-cell";

        if (journey.status === "ASSIGNED") {

            actionCell.appendChild(
                createActionButton(
                    "Start",
                    journey.id,
                    "start",
                    "journey-start-button"
                )
            );

            actionCell.appendChild(
                createActionButton(
                    "Cancel",
                    journey.id,
                    "cancel",
                    "journey-cancel-button"
                )
            );

        } else if (journey.status === "IN_PROGRESS") {

            actionCell.appendChild(
                createActionButton(
                    "Complete",
                    journey.id,
                    "complete",
                    "journey-complete-button"
                )
            );

        } else {

            actionCell.textContent = "-";

        }

        row.appendChild(actionCell);

        journeysTableBody.appendChild(row);

    });

}


// ========================================
// FILTER JOURNEYS
// ========================================

function applyJourneyFilter() {

    const selectedStatus = statusFilter.value;

    const selectedService = serviceTypeFilter.value;

    const searchValue =
        searchJourney.value.trim().toLowerCase();

    const filteredJourneys = allJourneys.filter((journey) => {

        const statusMatches =
            selectedStatus === "ALL" ||
            journey.status === selectedStatus;

        const serviceMatches =
            selectedService === "ALL" ||
            journey.service_type === selectedService;

        const searchableValues = [

            journey.id,
            journey.customer_name,
            journey.guest_phone,
            journey.driver_name,
            journey.location,
            journey.destination

        ];

        const searchMatches =
            searchValue === "" ||
            searchableValues.some((value) =>
                String(value ?? "")
                    .toLowerCase()
                    .includes(searchValue)
            );

        return statusMatches && serviceMatches && searchMatches;

    });

    displayJourneys(filteredJourneys);

    showMessage(journeyMessage, "");

}


statusFilter.addEventListener("change", applyJourneyFilter);

serviceTypeFilter.addEventListener("change", applyJourneyFilter);

searchJourney.addEventListener("input", applyJourneyFilter);


// ========================================
// RESET JOURNEY FILTERS
// ========================================

document.getElementById("resetJourneyFilters")
    .addEventListener("click", () => {

        searchJourney.value = "";

        statusFilter.value = "ALL";

        serviceTypeFilter.value = "ALL";

        applyJourneyFilter();

    });


// ========================================
// JOURNEY ACTIONS
// ========================================

journeysTableBody.addEventListener("click", async (event) => {

    const button = event.target.closest("button[data-action]");

    if (!button || button.disabled) {
        return;
    }

    const id = button.dataset.id;

    const action = button.dataset.action;

    if (action === "cancel") {

        const confirmed = confirm(
            "Are you sure you want to cancel this assigned journey?"
        );

        if (!confirmed) {
            return;
        }

    }

    const originalText = button.textContent;

    button.disabled = true;

    button.textContent = "Please wait...";

    try {

        const response = await fetch(
            `/api/pickups/${id}/${action}`,
            {
                method: "PATCH"
            }
        );

        const data = await response.json();

        if (!response.ok) {

            showMessage(
                journeyMessage,
                data.message || "Unable to update journey.",
                "error"
            );

            return;

        }

        await Promise.all([
            loadJourneys(),
            loadAvailableDrivers()
        ]);

        showMessage(
            journeyMessage,
            data.message || "Journey updated successfully.",
            "success"
        );

    } catch (error) {

        console.error(error);

        showMessage(
            journeyMessage,
            "Server error while updating journey.",
            "error"
        );

    } finally {

        button.disabled = false;

        button.textContent = originalText;

    }

});


// ========================================
// REFRESH RECORDS
// ========================================

document.getElementById("refreshButton")
    .addEventListener("click", async () => {

        const refreshButton =
            document.getElementById("refreshButton");

        refreshButton.disabled = true;

        refreshButton.textContent = "Refreshing...";

        await Promise.all([
            loadJourneys(),
            loadAvailableDrivers()
        ]);

        refreshButton.disabled = false;

        refreshButton.textContent = "Refresh Records";

    });


// ========================================
// INITIALIZE
// ========================================

async function initializePickupPage() {

    await Promise.all([
        loadCustomers(),
        loadAvailableDrivers(),
        loadJourneys()
    ]);

}

initializePickupPage();
