
const addEmployeeButton = document.getElementById("addEmployeeButton");
const addEmployeeForm = document.getElementById("addEmployeeForm");
const employeeForm = document.getElementById("employeeForm");
const saveEmployeeButton = document.getElementById("saveEmployeeButton");
const cancelAddEmployee = document.getElementById("cancelAddEmployee");

const createLoginAccount = document.getElementById("createLoginAccount");
const newAccountFields = document.getElementById("newAccountFields");

const pageMessage = document.getElementById("pageMessage");
const addEmployeeMessage = document.getElementById("addEmployeeMessage");

const employeesTableBody = document.getElementById("employeesTableBody");
const employeeListMessage = document.getElementById("employeeListMessage");
const employeeSearch = document.getElementById("employeeSearch");
const resetEmployeeSearch = document.getElementById("resetEmployeeSearch");
const employeeCount = document.getElementById("employeeCount");

const editEmployeeForm = document.getElementById("editEmployeeForm");
const updateEmployeeForm = document.getElementById("updateEmployeeForm");
const updateEmployeeButton = document.getElementById("updateEmployeeButton");
const cancelEditEmployee = document.getElementById("cancelEditEmployee");
const editEmployeeMessage = document.getElementById("editEmployeeMessage");

const accountForm = document.getElementById("accountForm");
const updateAccountForm = document.getElementById("updateAccountForm");
const accountEmployeeName = document.getElementById("accountEmployeeName");
const accountEmployeeId = document.getElementById("accountEmployeeId");
const accountUsername = document.getElementById("accountUsername");
const accountPassword = document.getElementById("accountPassword");
const accountRole = document.getElementById("accountRole");
const saveAccountButton = document.getElementById("saveAccountButton");
const toggleAccountStatus = document.getElementById("toggleAccountStatus");
const deleteAccountButton = document.getElementById("deleteAccountButton");
const cancelAccountForm = document.getElementById("cancelAccountForm");
const accountMessage = document.getElementById("accountMessage");

let allEmployees = [];
let selectedAccountEmployee = null;


// ==================================================
// COMMON HELPERS
// ==================================================

async function getApiResult(response) {
    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(result.message || "Something went wrong.");
    }

    return result;
}


function showMessage(element, message, type = "success") {
    element.textContent = message;
    element.className = `employee-form-message ${type}`;
}


function clearMessage(element) {
    element.textContent = "";
    element.className = "employee-form-message";
}


function setButtonLoading(button, loading, loadingText = "Please wait...") {
    if (loading) {
        button.dataset.originalText = button.textContent;
        button.textContent = loadingText;
        button.disabled = true;
    } else {
        button.textContent =
            button.dataset.originalText || button.textContent;

        button.disabled = false;
        delete button.dataset.originalText;
    }
}


function createCell(value) {
    const cell = document.createElement("td");
    cell.textContent =
        value === null || value === undefined || value === ""
            ? "-"
            : String(value);

    return cell;
}


function createStatusBadge(label, statusClass) {
    const badge = document.createElement("span");
    badge.className = `employee-status-badge ${statusClass}`;
    badge.textContent = label;

    return badge;
}


function createActionButton(label, action, employeeId, className) {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = label;
    button.dataset.action = action;
    button.dataset.id = employeeId;
    button.className = className;

    return button;
}


function isAccountActive(employee) {
    return Number(employee.account_active) === 1 ||
        employee.account_active === true;
}


function formatSalary(salary) {
    const amount = Number(salary);

    if (!Number.isFinite(amount)) {
        return "-";
    }

    return amount.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function getEmployeeData(prefix = "") {
    const idPrefix = prefix ? `${prefix}Employee` : "employee";

    function getValue(field) {
        const element = document.getElementById(`${idPrefix}${field}`);

        if (!element) {
            throw new Error(
                `Employee form field not found: ${idPrefix}${field}`
            );
        }

        return String(element.value ?? "").trim();
    }

    return {
        name: getValue("Name"),
        age: Number(getValue("Age")),
        gender: getValue("Gender"),
        job: getValue("Job"),
        salary: Number(getValue("Salary")),
        phone: getValue("Phone"),
        email: getValue("Email"),
        aadhar: getValue("Aadhar")
    };
}


function validateEmployee(data) {
    if (!data.name || data.name.length > 100) {
        return "Please enter a valid employee name.";
    }

    if (!Number.isInteger(data.age) || data.age < 1 || data.age > 120) {
        return "Please enter a valid employee age.";
    }

    if (!data.gender || data.gender.length > 20) {
        return "Please enter a valid gender.";
    }

    if (!data.job || data.job.length > 50) {
        return "Please enter a valid job title.";
    }

    if (
        !Number.isFinite(data.salary) ||
        data.salary < 0 ||
        data.salary > 99999999.99
    ) {
        return "Please enter a valid salary.";
    }

    if (!data.phone || data.phone.length > 20) {
        return "Please enter a valid phone number.";
    }

    if (data.email.length > 100) {
        return "Email cannot exceed 100 characters.";
    }

    if (data.aadhar.length > 20) {
        return "Aadhaar number cannot exceed 20 characters.";
    }

    return null;
}


// ==================================================
// LOAD EMPLOYEES
// ==================================================

async function loadEmployees() {
    try {
        employeeListMessage.textContent = "Loading employees...";

        const response = await fetch("/api/employees");
        const employees = await getApiResult(response);

        if (!Array.isArray(employees)) {
            throw new Error("Invalid employee data received.");
        }

        allEmployees = employees;
        filterEmployees();

        clearMessage(employeeListMessage);

    } catch (error) {
        showMessage(employeeListMessage, error.message, "error");
    }
}


// ==================================================
// DISPLAY EMPLOYEES
// ==================================================

function displayEmployees(employees) {
    employeesTableBody.replaceChildren();

    employeeCount.textContent =
        `${employees.length} ${employees.length === 1 ? "Employee" : "Employees"}`;

    if (employees.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 11;
        cell.className = "employee-empty-message";
        cell.textContent = "No employees found.";

        row.appendChild(cell);
        employeesTableBody.appendChild(row);

        return;
    }

    employees.forEach((employee) => {
        const row = document.createElement("tr");

        row.appendChild(createCell(employee.id));
        row.appendChild(createCell(employee.name));
        row.appendChild(createCell(employee.job));
        row.appendChild(createCell(employee.phone));
        row.appendChild(createCell(employee.email));
        row.appendChild(createCell(formatSalary(employee.salary)));

        const accountCell = document.createElement("td");
        const usernameCell = createCell(employee.username);
        const roleCell = createCell(employee.role);
        const statusCell = document.createElement("td");

        if (employee.user_id) {
            accountCell.appendChild(
                createStatusBadge("Created", "employee-account-created")
            );

            statusCell.appendChild(
                createStatusBadge(
                    isAccountActive(employee) ? "Active" : "Inactive",
                    isAccountActive(employee)
                        ? "employee-active"
                        : "employee-inactive"
                )
            );
        } else {
            accountCell.appendChild(
                createStatusBadge("Not Created", "employee-account-missing")
            );

            statusCell.textContent = "-";
        }

        row.appendChild(accountCell);
        row.appendChild(usernameCell);
        row.appendChild(roleCell);
        row.appendChild(statusCell);

        const actionsCell = document.createElement("td");
        actionsCell.className = "employee-actions-cell";

        actionsCell.appendChild(
            createActionButton("Edit", "edit", employee.id, "employee-edit-button")
        );

        actionsCell.appendChild(
            createActionButton("Delete", "delete", employee.id, "employee-delete-button")
        );

        actionsCell.appendChild(
            createActionButton(
                employee.user_id ? "Manage Account" : "Create Login",
                "account",
                employee.id,
                "employee-account-button"
            )
        );

        row.appendChild(actionsCell);
        employeesTableBody.appendChild(row);
    });
}


// ==================================================
// EMPLOYEE SEARCH
// ==================================================

function filterEmployees() {
    const searchValue = employeeSearch.value.trim().toLowerCase();

    const filteredEmployees = allEmployees.filter((employee) => {
        return [
            employee.name,
            employee.job,
            employee.phone,
            employee.email
        ].some((value) =>
            String(value ?? "").toLowerCase().includes(searchValue)
        );
    });

    displayEmployees(filteredEmployees);
}


employeeSearch.addEventListener("input", filterEmployees);


resetEmployeeSearch.addEventListener("click", () => {
    employeeSearch.value = "";
    filterEmployees();
});


// ==================================================
// ADD EMPLOYEE
// ==================================================

addEmployeeButton.addEventListener("click", () => {
    clearMessage(addEmployeeMessage);
    addEmployeeForm.hidden = false;
    addEmployeeForm.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
});


createLoginAccount.addEventListener("change", () => {
    newAccountFields.hidden = !createLoginAccount.checked;

    document.getElementById("newUsername").required =
        createLoginAccount.checked;

    document.getElementById("newPassword").required =
        createLoginAccount.checked;
});


cancelAddEmployee.addEventListener("click", () => {
    employeeForm.reset();

    newAccountFields.hidden = true;
    document.getElementById("newUsername").required = false;
    document.getElementById("newPassword").required = false;

    addEmployeeForm.hidden = true;
    clearMessage(addEmployeeMessage);
});


employeeForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    clearMessage(addEmployeeMessage);
    clearMessage(pageMessage);

    const employeeData = getEmployeeData();
    const validationError = validateEmployee(employeeData);

    if (validationError) {
        showMessage(addEmployeeMessage, validationError, "error");
        return;
    }

    const payload = {
        ...employeeData,
        createAccount: createLoginAccount.checked
    };

    if (createLoginAccount.checked) {
        const username = document.getElementById("newUsername").value.trim();
        const password = document.getElementById("newPassword").value;
        const role = document.getElementById("newRole").value;

        if (!/^[a-zA-Z0-9_.-]{3,50}$/.test(username)) {
            showMessage(
                addEmployeeMessage,
                "Username must be 3–50 characters and contain only letters, numbers, dots, underscores or hyphens.",
                "error"
            );
            return;
        }

        if (password.length < 8 || password.length > 72) {
            showMessage(
                addEmployeeMessage,
                "Password must contain between 8 and 72 characters.",
                "error"
            );
            return;
        }

        payload.account = {
            username,
            password,
            role
        };
    }

    try {
        setButtonLoading(saveEmployeeButton, true, "Saving...");

        const response = await fetch("/api/employees", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });

        const result = await getApiResult(response);

        employeeForm.reset();
        newAccountFields.hidden = true;
        document.getElementById("newUsername").required = false;
        document.getElementById("newPassword").required = false;
        addEmployeeForm.hidden = true;

        showMessage(pageMessage, result.message || "Employee created successfully.");
        await loadEmployees();

    } catch (error) {
        showMessage(addEmployeeMessage, error.message, "error");

    } finally {
        setButtonLoading(saveEmployeeButton, false);
    }
});


// ==================================================
// EMPLOYEE TABLE ACTIONS
// ==================================================

employeesTableBody.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");

    if (!button) {
        return;
    }

    const employeeId = button.dataset.id;
    const action = button.dataset.action;

    const employee = allEmployees.find(
        (item) => String(item.id) === String(employeeId)
    );

    if (!employee) {
        return;
    }

    if (action === "edit") {
        openEditEmployeeForm(employee);
    }

    if (action === "delete") {
        await deleteEmployee(employee, button);
    }

    if (action === "account") {
        openAccountForm(employee);
    }
});


// ==================================================
// EDIT EMPLOYEE
// ==================================================

function openEditEmployeeForm(employee) {
    clearMessage(editEmployeeMessage);

    document.getElementById("editEmployeeId").value = employee.id;
    document.getElementById("editEmployeeName").value = employee.name ?? "";
    document.getElementById("editEmployeeAge").value = employee.age ?? "";
    document.getElementById("editEmployeeGender").value = employee.gender ?? "";
    document.getElementById("editEmployeeJob").value = employee.job ?? "";
    document.getElementById("editEmployeeSalary").value = employee.salary ?? "";
    document.getElementById("editEmployeePhone").value = employee.phone ?? "";
    document.getElementById("editEmployeeEmail").value = employee.email ?? "";
    document.getElementById("editEmployeeAadhar").value = employee.aadhar ?? "";

    editEmployeeForm.hidden = false;
    editEmployeeForm.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}


cancelEditEmployee.addEventListener("click", () => {
    updateEmployeeForm.reset();
    editEmployeeForm.hidden = true;
    clearMessage(editEmployeeMessage);
});


updateEmployeeForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    clearMessage(editEmployeeMessage);

    const employeeId = document.getElementById("editEmployeeId").value;
    const employeeData = getEmployeeData("edit");
    const validationError = validateEmployee(employeeData);

    if (validationError) {
        showMessage(editEmployeeMessage, validationError, "error");
        return;
    }

    try {
        setButtonLoading(updateEmployeeButton, true, "Updating...");

        const response = await fetch(`/api/employees/${employeeId}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(employeeData)
        });

        const result = await getApiResult(response);

        updateEmployeeForm.reset();
        editEmployeeForm.hidden = true;

        showMessage(pageMessage, result.message || "Employee updated successfully.");
        await loadEmployees();

    } catch (error) {
        showMessage(editEmployeeMessage, error.message, "error");

    } finally {
        setButtonLoading(updateEmployeeButton, false);
    }
});


// ==================================================
// DELETE EMPLOYEE
// ==================================================

async function deleteEmployee(employee, button) {
    const confirmed = confirm(
        `Are you sure you want to delete employee "${employee.name}"?`
    );

    if (!confirmed) {
        return;
    }

    try {
        setButtonLoading(button, true, "Deleting...");

        const response = await fetch(`/api/employees/${employee.id}`, {
            method: "DELETE"
        });

        const result = await getApiResult(response);

        showMessage(pageMessage, result.message || "Employee deleted successfully.");
        await loadEmployees();

    } catch (error) {
        showMessage(pageMessage, error.message, "error");

    } finally {
        setButtonLoading(button, false);
    }
}


// ==================================================
// OPEN LOGIN ACCOUNT FORM
// ==================================================

function openAccountForm(employee) {
    selectedAccountEmployee = employee;

    clearMessage(accountMessage);
    updateAccountForm.reset();

    accountEmployeeId.value = employee.id;
    accountEmployeeName.textContent = employee.name ?? "-";
    accountUsername.value = employee.username ?? "";
    accountRole.value = employee.role || "STAFF";

    accountPassword.value = "";

    const hasAccount = Boolean(employee.user_id);

    accountPassword.placeholder = hasAccount
        ? "Leave blank to keep current password"
        : "Enter a password (minimum 8 characters)";

    accountPassword.required = !hasAccount;

    saveAccountButton.textContent = hasAccount
        ? "Update Account"
        : "Create Account";

    toggleAccountStatus.hidden = !hasAccount;
    deleteAccountButton.hidden = !hasAccount;

    toggleAccountStatus.textContent = isAccountActive(employee)
        ? "Deactivate Account"
        : "Activate Account";

    accountForm.hidden = false;

    accountForm.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}


// ==================================================
// CREATE / UPDATE LOGIN ACCOUNT
// ==================================================

updateAccountForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!selectedAccountEmployee) {
        return;
    }

    clearMessage(accountMessage);

    const username = accountUsername.value.trim();
    const password = accountPassword.value;
    const role = accountRole.value;

    if (!/^[a-zA-Z0-9_.-]{3,50}$/.test(username)) {
        showMessage(accountMessage, "Please enter a valid username.", "error");
        return;
    }

    if (
        password &&
        (password.length < 8 || password.length > 72)
    ) {
        showMessage(
            accountMessage,
            "Password must contain between 8 and 72 characters.",
            "error"
        );
        return;
    }

    const hasAccount = Boolean(selectedAccountEmployee.user_id);

    if (!hasAccount && !password) {
        showMessage(accountMessage, "Password is required for a new account.", "error");
        return;
    }

    const payload = {
        username,
        role
    };

    if (password) {
        payload.password = password;
    }

    const employeeId = selectedAccountEmployee.id;
    const method = hasAccount ? "PUT" : "POST";

    try {
        setButtonLoading(saveAccountButton, true, "Saving...");

        const response = await fetch(`/api/employees/${employeeId}/account`, {
            method,
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });

        const result = await getApiResult(response);

        accountForm.hidden = true;
        selectedAccountEmployee = null;

        showMessage(pageMessage, result.message || "Login account saved successfully.");
        await loadEmployees();

    } catch (error) {
        showMessage(accountMessage, error.message, "error");

    } finally {
        setButtonLoading(saveAccountButton, false);
    }
});


// ==================================================
// ACTIVATE / DEACTIVATE LOGIN ACCOUNT
// ==================================================

toggleAccountStatus.addEventListener("click", async () => {
    if (!selectedAccountEmployee) {
        return;
    }

    clearMessage(accountMessage);

    const currentlyActive = isAccountActive(selectedAccountEmployee);
    const newStatus = !currentlyActive;

    const actionText = newStatus ? "activate" : "deactivate";

    if (!confirm(`Are you sure you want to ${actionText} this login account?`)) {
        return;
    }

    try {
        setButtonLoading(toggleAccountStatus, true, "Updating...");

        const response = await fetch(
            `/api/employees/${selectedAccountEmployee.id}/account/status`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    active: newStatus
                })
            }
        );

        const result = await getApiResult(response);

        accountForm.hidden = true;
        selectedAccountEmployee = null;

        showMessage(pageMessage, result.message || "Account status updated successfully.");
        await loadEmployees();

    } catch (error) {
        showMessage(accountMessage, error.message, "error");

    } finally {
        setButtonLoading(toggleAccountStatus, false);
    }
});


// ==================================================
// DELETE LOGIN ACCOUNT
// ==================================================

deleteAccountButton.addEventListener("click", async () => {
    if (!selectedAccountEmployee) {
        return;
    }

    const employeeName = selectedAccountEmployee.name;

    if (!confirm(
        `Are you sure you want to delete the login account for "${employeeName}"?`
    )) {
        return;
    }

    clearMessage(accountMessage);

    try {
        setButtonLoading(deleteAccountButton, true, "Deleting...");

        const response = await fetch(
            `/api/employees/${selectedAccountEmployee.id}/account`,
            {
                method: "DELETE"
            }
        );

        const result = await getApiResult(response);

        accountForm.hidden = true;
        selectedAccountEmployee = null;

        showMessage(pageMessage, result.message || "Login account deleted successfully.");
        await loadEmployees();

    } catch (error) {
        showMessage(accountMessage, error.message, "error");

    } finally {
        setButtonLoading(deleteAccountButton, false);
    }
});


// ==================================================
// CLOSE ACCOUNT FORM
// ==================================================

cancelAccountForm.addEventListener("click", () => {
    updateAccountForm.reset();
    accountForm.hidden = true;
    selectedAccountEmployee = null;
    clearMessage(accountMessage);
});


// ==================================================
// INITIALIZE
// ==================================================

loadEmployees();
