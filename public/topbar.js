
async function loadTopbar() {

    try {

        const response = await fetch("/topbar.html");

        if (!response.ok) {
            throw new Error("Unable to load topbar.");
        }

        const topbarHTML = await response.text();

        document.getElementById("topbar").innerHTML = topbarHTML;

        await loadEmployeeDetails();

        displayCurrentDate();

        displayPageTitle();

    } catch (error) {

        console.error("Topbar loading error:", error);

    }

}


async function loadEmployeeDetails() {

    const response = await fetch("/api/auth/protected");

    if (!response.ok) {
        window.location.href = "/login.html";
        return;
    }

    const data = await response.json();

    document.getElementById("topbarEmployeeName").textContent =
        data.user.employeeName;

    document.getElementById("employeeRole").textContent =
        data.user.role;

    document.querySelector(".user-avatar span").textContent =
        data.user.employeeName.charAt(0).toUpperCase();

}


function displayCurrentDate() {

    const dateElement = document.getElementById("currentDate");

    const today = new Date();

    dateElement.textContent = today.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });

}


function displayPageTitle() {

    const currentPath = window.location.pathname;

    const pageNames = {
        "/dashboard": "Home",
        "/customers": "Customers",
        "/rooms": "Rooms",
        "/employees": "Employees",
        "/drivers": "Drivers",
        "/departments": "Departments",
        "/pickup-drop": "Pickup / Drop",
        "/history": "Customer History"
    };

    const pageTitle = pageNames[currentPath] || "Home";

    document.getElementById("pageTitle").textContent = pageTitle;

}


loadTopbar();
