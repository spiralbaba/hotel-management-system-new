
const saveRoomButton = document.getElementById("saveRoomButton");
const cancelRoomButton = document.getElementById("cancelRoomButton");

const roomNumber = document.getElementById("roomNumber");
const roomPrice = document.getElementById("roomPrice");
const bedType = document.getElementById("bedType");

const addRoomMessage = document.getElementById("addRoomMessage");
const addRoomButton = document.getElementById("addRoomButton");
const addRoomForm = document.getElementById("addRoomForm");

const resetFilters = document.getElementById("resetFilters");
const roomsTableBody = document.getElementById("roomsTableBody");
const message = document.getElementById("message");
const roomCount = document.getElementById("roomCount");

const searchRoom = document.getElementById("searchRoom");
const availabilityFilter = document.getElementById("availabilityFilter");
const cleaningFilter = document.getElementById("cleaningFilter");
const bedTypeFilter = document.getElementById("bedTypeFilter");

const modifyRoomForm = document.getElementById("modifyRoomForm");
const modifyRoomId = document.getElementById("modifyRoomId");
const modifyRoomNumber = document.getElementById("modifyRoomNumber");
const modifyRoomPrice = document.getElementById("modifyRoomPrice");
const modifyBedType = document.getElementById("modifyBedType");
const modifyCleaningStatus = document.getElementById("modifyCleaningStatus");

const saveModifyRoomButton = document.getElementById("saveModifyRoomButton");
const deleteRoomButton = document.getElementById("deleteRoomButton");
const cancelModifyRoomButton = document.getElementById("cancelModifyRoomButton");
const modifyRoomMessage = document.getElementById("modifyRoomMessage");

let allRooms = [];
let currentUserRole = "";
let selectedRoomAvailability = "";

// MESSAGE HELPERS

function showMessage(element, text, type = "error") {
    element.textContent = text;
    element.className = type ? `room-form-message ${type}-message` : "room-form-message";
}

function showTableMessage(text, type = "") {
    message.textContent = text;
    message.className = `rooms-message ${type}`;
}

// USER ROLE

async function checkUserRole() {
    try {
        const response = await fetch("/api/auth/protected");

        if (!response.ok) {
            currentUserRole = "";
            return;
        }

        const data = await response.json();

        currentUserRole = data.user?.role || "";

        const isAdmin = currentUserRole === "ADMIN";

        addRoomButton.style.display = isAdmin ? "inline-block" : "none";

        if (!isAdmin) {
            addRoomForm.style.display = "none";
            modifyRoomForm.style.display = "none";
        }

        renderFilteredRooms();

    } catch (error) {
        console.error("Unable to verify user role:", error);
        currentUserRole = "";
        addRoomButton.style.display = "none";
        renderFilteredRooms();
    }
}

// ADD ROOM FORM

addRoomButton.addEventListener("click", () => {
    addRoomMessage.textContent = "";
    addRoomForm.style.display = "block";
    modifyRoomForm.style.display = "none";

    addRoomForm.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
});

function resetAddRoomForm() {
    roomNumber.value = "";
    roomPrice.value = "";
    bedType.value = "SINGLE";
    addRoomMessage.textContent = "";
}

cancelRoomButton.addEventListener("click", () => {
    addRoomForm.style.display = "none";
    resetAddRoomForm();
});

saveRoomButton.addEventListener("click", async () => {
    const roomNumberValue = roomNumber.value.trim();
    const roomPriceValue = roomPrice.value.trim();
    const bedTypeValue = bedType.value;

    if (!roomNumberValue || !roomPriceValue) {
        showMessage(addRoomMessage, "Please fill all room details.");
        return;
    }

    const parsedRoomNumber = Number(roomNumberValue);
    const parsedRoomPrice = Number(roomPriceValue);

    if (!Number.isInteger(parsedRoomNumber) || parsedRoomNumber <= 0) {
        showMessage(addRoomMessage, "Please enter a valid room number.");
        return;
    }

    if (!Number.isFinite(parsedRoomPrice) || parsedRoomPrice <= 0) {
        showMessage(addRoomMessage, "Room price must be greater than zero.");
        return;
    }

    saveRoomButton.disabled = true;

    try {
        const response = await fetch("/api/rooms", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                room_number: parsedRoomNumber,
                price: parsedRoomPrice,
                bed_type: bedTypeValue
            })
        });

        const data = await response.json();

        if (!response.ok) {
            showMessage(addRoomMessage, data.message || "Unable to add room.");
            return;
        }

        showMessage(addRoomMessage, "Room added successfully.", "success");

        resetAddRoomForm();
        addRoomForm.style.display = "none";

        await loadRooms();

    } catch (error) {
        console.error("Add room error:", error);
        showMessage(addRoomMessage, "Server error. Unable to add room.");
    } finally {
        saveRoomButton.disabled = false;
    }
});

// LOAD ROOMS

async function loadRooms() {
    try {
        showTableMessage("Loading rooms...");

        const response = await fetch("/api/rooms");

        if (!response.ok) {
            showTableMessage("Unable to load rooms.", "error-message");
            return;
        }

        allRooms = await response.json();

        renderFilteredRooms();

    } catch (error) {
        console.error("Load rooms error:", error);
        showTableMessage("Server error. Unable to load rooms.", "error-message");
    }
}

// FILTER ROOMS

function getFilteredRooms() {

    const roomNumberValue = searchRoom.value.trim();
    const availabilityValue = availabilityFilter.value;
    const cleaningValue = cleaningFilter.value;
    const bedTypeValue = bedTypeFilter.value;

    return allRooms.filter((room) => {

        const roomMatches =
            roomNumberValue === "" ||
            String(room.room_number).includes(roomNumberValue);

        const availabilityMatches =
            availabilityValue === "ALL" ||
            room.availability === availabilityValue;

        const cleaningMatches =
            cleaningValue === "ALL" ||
            room.cleaning_status === cleaningValue;

        const bedTypeMatches =
            bedTypeValue === "ALL" ||
            room.bed_type === bedTypeValue;

        return (
            roomMatches &&
            availabilityMatches &&
            cleaningMatches &&
            bedTypeMatches
        );
    });
}

function renderFilteredRooms() {
    displayRooms(getFilteredRooms());
}

searchRoom.addEventListener("input", renderFilteredRooms);
availabilityFilter.addEventListener("change", renderFilteredRooms);
cleaningFilter.addEventListener("change", renderFilteredRooms);
bedTypeFilter.addEventListener("change", renderFilteredRooms);

resetFilters.addEventListener("click", () => {

    searchRoom.value = "";
    availabilityFilter.value = "ALL";
    cleaningFilter.value = "ALL";
    bedTypeFilter.value = "ALL";

    renderFilteredRooms();
});

// DISPLAY ROOMS

function createCell(value) {
    const cell = document.createElement("td");
    cell.textContent = value ?? "";
    return cell;
}

function createStatusBadge(value, type) {
    const badge = document.createElement("span");

    badge.className = `room-status-badge ${type}-${String(value).toLowerCase()}`;
    badge.textContent = value;

    return badge;
}

function createActionButton(text, className, roomId) {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = text;
    button.className = className;
    button.dataset.id = roomId;

    return button;
}

function displayRooms(rooms) {
    roomsTableBody.replaceChildren();

    roomCount.textContent = `${rooms.length} room${rooms.length === 1 ? "" : "s"}`;

    if (rooms.length === 0) {
        showTableMessage(
            allRooms.length === 0
                ? "No rooms have been added yet."
                : "No rooms match the selected filters."
        );
        return;
    }

    showTableMessage("");

    rooms.forEach((room) => {
        const row = document.createElement("tr");

        row.appendChild(createCell(room.room_number));

        const availabilityCell = document.createElement("td");
        availabilityCell.appendChild(
            createStatusBadge(room.availability, "availability")
        );
        row.appendChild(availabilityCell);

        const cleaningCell = document.createElement("td");
        cleaningCell.appendChild(
            createStatusBadge(room.cleaning_status, "cleaning")
        );
        row.appendChild(cleaningCell);

        row.appendChild(
            createCell(`₹${Number(room.price).toLocaleString("en-IN")}`)
        );

        row.appendChild(createCell(room.bed_type));

        const actionCell = document.createElement("td");
        actionCell.className = "room-action-cell";

        if (currentUserRole === "ADMIN") {
            actionCell.appendChild(
                createActionButton("Modify", "modifyRoomButton", room.id)
            );
        }

        if (
            room.cleaning_status === "DIRTY" &&
            ["ADMIN", "STAFF"].includes(currentUserRole)
        ) {
            actionCell.appendChild(
                createActionButton("Mark Clean", "markCleanButton", room.id)
            );
        }

        if (!actionCell.hasChildNodes()) {
            actionCell.textContent = "—";
        }

        row.appendChild(actionCell);
        roomsTableBody.appendChild(row);
    });
}

// MARK ROOM CLEAN

roomsTableBody.addEventListener("click", async (event) => {
    const button = event.target.closest(".markCleanButton");

    if (!button || !roomsTableBody.contains(button)) {
        return;
    }

    const roomId = button.dataset.id;

    const confirmCleaning = confirm("Has this room been cleaned?");

    if (!confirmCleaning) {
        return;
    }

    button.disabled = true;

    try {
        const response = await fetch(`/api/rooms/${roomId}/clean`, {
            method: "PATCH"
        });

        const data = await response.json();

        if (!response.ok) {
            alert(data.message || "Unable to update cleaning status.");
            return;
        }

        await loadRooms();
        alert("Room marked as clean successfully.");

    } catch (error) {
        console.error("Mark clean error:", error);
        alert("Server error. Unable to update room.");
    } finally {
        button.disabled = false;
    }
});

// OPEN MODIFY FORM

roomsTableBody.addEventListener("click", (event) => {
    const button = event.target.closest(".modifyRoomButton");

    if (!button || !roomsTableBody.contains(button)) {
        return;
    }

    if (currentUserRole !== "ADMIN") {
        return;
    }

    const room = allRooms.find((item) => String(item.id) === button.dataset.id);

    if (!room) {
        return;
    }

    modifyRoomId.value = room.id;
    modifyRoomNumber.value = room.room_number;
    modifyRoomPrice.value = room.price;
    modifyBedType.value = room.bed_type;
    modifyCleaningStatus.value = room.cleaning_status;

    selectedRoomAvailability = room.availability;

    modifyRoomMessage.textContent = "";

    addRoomForm.style.display = "none";
    modifyRoomForm.style.display = "block";

    modifyRoomForm.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
});

// MODIFY ROOM

cancelModifyRoomButton.addEventListener("click", () => {
    modifyRoomForm.style.display = "none";
    modifyRoomMessage.textContent = "";
});

saveModifyRoomButton.addEventListener("click", async () => {
    if (currentUserRole !== "ADMIN") {
        return;
    }

    const id = modifyRoomId.value;
    const roomNumberValue = modifyRoomNumber.value.trim();
    const roomPriceValue = modifyRoomPrice.value.trim();

    if (!roomNumberValue || !roomPriceValue) {
        showMessage(modifyRoomMessage, "Please fill all room details.");
        return;
    }

    const parsedRoomNumber = Number(roomNumberValue);
    const parsedRoomPrice = Number(roomPriceValue);

    if (!Number.isInteger(parsedRoomNumber) || parsedRoomNumber <= 0) {
        showMessage(modifyRoomMessage, "Please enter a valid room number.");
        return;
    }

    if (!Number.isFinite(parsedRoomPrice) || parsedRoomPrice <= 0) {
        showMessage(modifyRoomMessage, "Room price must be greater than zero.");
        return;
    }

    saveModifyRoomButton.disabled = true;

    try {
        const response = await fetch(`/api/rooms/${id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                room_number: parsedRoomNumber,
                price: parsedRoomPrice,
                bed_type: modifyBedType.value,
                cleaning_status: modifyCleaningStatus.value
            })
        });

        const data = await response.json();

        if (!response.ok) {
            showMessage(modifyRoomMessage, data.message || "Unable to update room.");
            return;
        }

        modifyRoomForm.style.display = "none";
        await loadRooms();

    } catch (error) {
        console.error("Modify room error:", error);
        showMessage(modifyRoomMessage, "Server error. Unable to update room.");
    } finally {
        saveModifyRoomButton.disabled = false;
    }
});

// DELETE ROOM

deleteRoomButton.addEventListener("click", async () => {
    if (currentUserRole !== "ADMIN") {
        return;
    }

    if (selectedRoomAvailability === "OCCUPIED") {
        alert("Cannot delete an occupied room.");
        return;
    }

    const confirmDelete = confirm(
        "Are you sure you want to delete this room?"
    );

    if (!confirmDelete) {
        return;
    }

    const roomId = modifyRoomId.value;

    deleteRoomButton.disabled = true;

    try {
        const response = await fetch(`/api/rooms/${roomId}`, {
            method: "DELETE"
        });

        const data = await response.json();

        if (!response.ok) {
            showMessage(modifyRoomMessage, data.message || "Unable to delete room.");
            return;
        }

        modifyRoomForm.style.display = "none";
        await loadRooms();

    } catch (error) {
        console.error("Delete room error:", error);
        showMessage(modifyRoomMessage, "Server error. Unable to delete room.");
    } finally {
        deleteRoomButton.disabled = false;
    }
});

// INITIALIZE

async function initializeRoomsPage() {
    await checkUserRole();
    await loadRooms();
}

initializeRoomsPage();
