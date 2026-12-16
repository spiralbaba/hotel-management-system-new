
const addDepartmentButton =
    document.getElementById("addDepartmentButton");

const addDepartmentForm =
    document.getElementById("addDepartmentForm");

const departmentForm =
    document.getElementById("departmentForm");

const departmentsTableBody =
    document.getElementById("departmentsTableBody");

const departmentSearch =
    document.getElementById("departmentSearch");

const departmentListMessage =
    document.getElementById("departmentListMessage");

const addDepartmentMessage =
    document.getElementById("addDepartmentMessage");

const editDepartmentForm =
    document.getElementById("editDepartmentForm");

const updateDepartmentForm =
    document.getElementById("updateDepartmentForm");

const editDepartmentMessage =
    document.getElementById("editDepartmentMessage");

const pageMessage =
    document.getElementById("pageMessage");

const departmentCount =
    document.getElementById("departmentCount");

const addDepartmentSubmitButton =
    departmentForm.querySelector('button[type="submit"]');

const updateDepartmentSubmitButton =
    updateDepartmentForm.querySelector('button[type="submit"]');

let allDepartments = [];


// ========================================
// API RESPONSE HANDLER
// ========================================

async function getApiResult(response) {

    let result = {};

    try {
        result = await response.json();
    } catch {
        result = {};
    }

    if (!response.ok) {
        throw new Error(
            result.message || "Something went wrong. Please try again."
        );
    }

    return result;
}


// ========================================
// DISPLAY MESSAGE
// ========================================

function showMessage(element, message, type = "") {

    element.textContent = message;

    element.classList.remove(
        "success-message",
        "error-message"
    );

    if (type) {
        element.classList.add(`${type}-message`);
    }

}


// ========================================
// BUTTON LOADING STATE
// ========================================

function setButtonLoading(button, loading, loadingText, defaultText) {

    button.disabled = loading;

    button.textContent = loading
        ? loadingText
        : defaultText;

}


// ========================================
// LOAD DEPARTMENTS
// ========================================

async function loadDepartments() {

    showMessage(departmentListMessage, "Loading departments...");

    try {

        const response = await fetch("/api/departments");

        const result = await getApiResult(response);

        if (!Array.isArray(result)) {
            throw new Error("Invalid department data received.");
        }

        allDepartments = result;

        filterDepartments();

    } catch (error) {

        console.error("Load departments error:", error);

        departmentsTableBody.replaceChildren();

        departmentCount.textContent = "0 Departments";

        showMessage(
            departmentListMessage,
            error.message,
            "error"
        );

    }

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
// CREATE ACTION BUTTON
// ========================================

function createActionButton(text, action, id, className) {

    const button = document.createElement("button");

    button.type = "button";
    button.textContent = text;
    button.dataset.action = action;
    button.dataset.id = id;
    button.className = className;

    return button;

}


// ========================================
// DISPLAY DEPARTMENTS
// ========================================

function displayDepartments(departments) {

    departmentsTableBody.replaceChildren();

    departmentCount.textContent =
        `${departments.length} ${
            departments.length === 1
                ? "Department"
                : "Departments"
        }`;

    if (departments.length === 0) {

        const row = document.createElement("tr");

        const cell = document.createElement("td");

        cell.colSpan = 4;
        cell.textContent = "No departments found.";
        cell.className = "department-empty-message";

        row.appendChild(cell);

        departmentsTableBody.appendChild(row);

        return;
    }

    departments.forEach(department => {

        const row = document.createElement("tr");

        row.appendChild(createCell(department.id));

        row.appendChild(createCell(department.name));

        row.appendChild(
            createCell(
                Number(department.budget).toFixed(2)
            )
        );

        const actionCell = document.createElement("td");

        actionCell.className = "department-action-cell";

        const editButton = createActionButton(
            "Edit",
            "edit",
            department.id,
            "department-edit-button"
        );

        const deleteButton = createActionButton(
            "Delete",
            "delete",
            department.id,
            "department-delete-button"
        );

        actionCell.appendChild(editButton);
        actionCell.appendChild(deleteButton);

        row.appendChild(actionCell);

        departmentsTableBody.appendChild(row);

    });

}


// ========================================
// SEARCH DEPARTMENTS
// ========================================

function filterDepartments() {

    const search = departmentSearch.value
        .trim()
        .toLowerCase();

    const filteredDepartments = allDepartments.filter(
        department =>
            String(department.name)
                .toLowerCase()
                .includes(search)
    );

    displayDepartments(filteredDepartments);

}

departmentSearch.addEventListener(
    "input",
    filterDepartments
);


// ========================================
// RESET SEARCH
// ========================================

document.getElementById("resetDepartmentSearch")
    .addEventListener("click", () => {

        departmentSearch.value = "";

        filterDepartments();

    });


// ========================================
// OPEN ADD DEPARTMENT FORM
// ========================================

addDepartmentButton.addEventListener("click", () => {

    editDepartmentForm.hidden = true;

    updateDepartmentForm.reset();

    showMessage(editDepartmentMessage, "");

    departmentForm.reset();

    showMessage(addDepartmentMessage, "");

    addDepartmentForm.hidden = false;

    addDepartmentForm.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

});


// ========================================
// CANCEL ADD FORM
// ========================================

document.getElementById("cancelAddDepartment")
    .addEventListener("click", () => {

        departmentForm.reset();

        addDepartmentForm.hidden = true;

        showMessage(addDepartmentMessage, "");

    });


// ========================================
// VALIDATE DEPARTMENT DATA
// ========================================

function getDepartmentData(nameId, budgetId) {

    const name = document.getElementById(nameId)
        .value.trim();

    const budgetInput = document.getElementById(budgetId);

    const budgetValue = budgetInput.value;

    const budget = Number(budgetValue);

    if (!name) {
        throw new Error("Please enter a department name.");
    }

    if (name.length > 100) {
        throw new Error("Department name cannot exceed 100 characters.");
    }

    if (
        budgetValue.trim() === "" ||
        !Number.isFinite(budget) ||
        budget < 0 ||
        budget > 9999999999.99
    ) {
        throw new Error("Please enter a valid non-negative budget.");
    }

    return {
        name,
        budget
    };

}


// ========================================
// ADD DEPARTMENT
// ========================================

departmentForm.addEventListener("submit", async event => {

    event.preventDefault();

    if (addDepartmentSubmitButton.disabled) {
        return;
    }

    showMessage(addDepartmentMessage, "");

    let departmentData;

    try {

        departmentData = getDepartmentData(
            "departmentName",
            "departmentBudget"
        );

    } catch (error) {

        showMessage(
            addDepartmentMessage,
            error.message,
            "error"
        );

        return;
    }

    setButtonLoading(
        addDepartmentSubmitButton,
        true,
        "Saving...",
        "Save Department"
    );

    try {

        const response = await fetch("/api/departments", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify(departmentData)

        });

        const result = await getApiResult(response);

        departmentForm.reset();

        addDepartmentForm.hidden = true;

        showMessage(
            pageMessage,
            result.message || "Department added successfully.",
            "success"
        );

        await loadDepartments();

    } catch (error) {

        console.error("Add department error:", error);

        showMessage(
            addDepartmentMessage,
            error.message,
            "error"
        );

    } finally {

        setButtonLoading(
            addDepartmentSubmitButton,
            false,
            "Saving...",
            "Save Department"
        );

    }

});


// ========================================
// EDIT AND DELETE ACTIONS
// ========================================

departmentsTableBody.addEventListener("click", async event => {

    const button = event.target.closest("button[data-action]");

    if (!button || button.disabled) {
        return;
    }

    const id = button.dataset.id;

    const action = button.dataset.action;

    const department = allDepartments.find(
        item => String(item.id) === String(id)
    );

    if (!department) {
        return;
    }


    // EDIT DEPARTMENT

    if (action === "edit") {

        document.getElementById("editDepartmentId").value =
            department.id;

        document.getElementById("editDepartmentName").value =
            department.name;

        document.getElementById("editDepartmentBudget").value =
            Number(department.budget).toFixed(2);

        showMessage(editDepartmentMessage, "");

        addDepartmentForm.hidden = true;

        departmentForm.reset();

        showMessage(addDepartmentMessage, "");

        editDepartmentForm.hidden = false;

        editDepartmentForm.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

        return;

    }


    // DELETE DEPARTMENT

    if (action === "delete") {

        const confirmed = confirm(
            `Are you sure you want to delete "${department.name}"?`
        );

        if (!confirmed) {
            return;
        }

        button.disabled = true;

        const defaultText = button.textContent;

        button.textContent = "Deleting...";

        showMessage(pageMessage, "");

        try {

            const response = await fetch(
                `/api/departments/${id}`,
                {
                    method: "DELETE"
                }
            );

            const result = await getApiResult(response);

            showMessage(
                pageMessage,
                result.message || "Department deleted successfully.",
                "success"
            );

            await loadDepartments();

        } catch (error) {

            console.error("Delete department error:", error);

            showMessage(
                pageMessage,
                error.message,
                "error"
            );

        } finally {

            button.disabled = false;

            button.textContent = defaultText;

        }

    }

});


// ========================================
// UPDATE DEPARTMENT
// ========================================

updateDepartmentForm.addEventListener("submit", async event => {

    event.preventDefault();

    if (updateDepartmentSubmitButton.disabled) {
        return;
    }

    showMessage(editDepartmentMessage, "");

    const id = document.getElementById("editDepartmentId").value;

    let departmentData;

    try {

        departmentData = getDepartmentData(
            "editDepartmentName",
            "editDepartmentBudget"
        );

    } catch (error) {

        showMessage(
            editDepartmentMessage,
            error.message,
            "error"
        );

        return;
    }

    setButtonLoading(
        updateDepartmentSubmitButton,
        true,
        "Updating...",
        "Update Department"
    );

    try {

        const response = await fetch(
            `/api/departments/${id}`,
            {
                method: "PUT",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(departmentData)
            }
        );

        const result = await getApiResult(response);

        updateDepartmentForm.reset();

        editDepartmentForm.hidden = true;

        showMessage(
            pageMessage,
            result.message || "Department updated successfully.",
            "success"
        );

        await loadDepartments();

    } catch (error) {

        console.error("Update department error:", error);

        showMessage(
            editDepartmentMessage,
            error.message,
            "error"
        );

    } finally {

        setButtonLoading(
            updateDepartmentSubmitButton,
            false,
            "Updating...",
            "Update Department"
        );

    }

});


// ========================================
// CANCEL EDIT FORM
// ========================================

document.getElementById("cancelEditDepartment")
    .addEventListener("click", () => {

        updateDepartmentForm.reset();

        editDepartmentForm.hidden = true;

        showMessage(editDepartmentMessage, "");

    });


// ========================================
// INITIALIZE
// ========================================

loadDepartments();
