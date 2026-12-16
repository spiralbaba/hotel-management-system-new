
async function loadDashboardStats() {

    try {
        const [
            roomsResponse,
            availableRoomsResponse,
            customersResponse,
            pickupsResponse
        ] = await Promise.all([
            fetch("/api/rooms"),
            fetch("/api/rooms/available"),
            fetch("/api/customers"),
            fetch("/api/pickups")
        ]);

        if (
            !roomsResponse.ok ||
            !availableRoomsResponse.ok ||
            !customersResponse.ok ||
            !pickupsResponse.ok
        ) {
            throw new Error("Unable to load dashboard statistics.");
        }

        const rooms = await roomsResponse.json();
        const occupiedRooms = rooms.filter(room =>
            room.availability === "OCCUPIED"
        );

        const cleanRooms = rooms.filter(room =>
            room.availability === "AVAILABLE" &&
            room.cleaning_status === "CLEAN"
        );

        const dirtyRooms = rooms.filter(room =>
            room.cleaning_status === "DIRTY"
        );
        
        const availableRooms = await availableRoomsResponse.json();
        const customers = await customersResponse.json();
        const pickups = await pickupsResponse.json();

        const activeJourneys = pickups.filter(pickup =>
            pickup.status === "ASSIGNED" ||
            pickup.status === "IN_PROGRESS"
        );

        document.getElementById("totalRooms").textContent =
            rooms.length;

        document.getElementById("availableRooms").textContent =
            availableRooms.length;

        document.getElementById("totalCustomers").textContent =
            customers.length;

        document.getElementById("activeJourneys").textContent =
            activeJourneys.length;

        document.getElementById("occupiedRooms").textContent =
            occupiedRooms.length;

        document.getElementById("cleanRooms").textContent =
            cleanRooms.length;

        document.getElementById("dirtyRooms").textContent =
            dirtyRooms.length;

    } catch (error) {
        console.error("Dashboard loading error:", error);
    }
}

loadDashboardStats();


async function loadRecentJourneys() {

    const tableBody = document.getElementById("recentJourneys");

    try {
        const response = await fetch("/api/pickups");

        if (!response.ok) {
            throw new Error("Unable to load recent journeys.");
        }

        const journeys = await response.json();

        tableBody.innerHTML = "";

        if (journeys.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="5">No journey records found.</td>
                </tr>
            `;
            return;
        }

        const recentJourneys = journeys.slice(0, 5);

        recentJourneys.forEach(journey => {

            const row = document.createElement("tr");

            const customerCell = document.createElement("td");
            customerCell.textContent = journey.customer_name || "N/A";

            const driverCell = document.createElement("td");
            driverCell.textContent = journey.driver_name;

            const serviceCell = document.createElement("td");
            serviceCell.textContent = journey.service_type;

            const timeCell = document.createElement("td");

            const serviceDate = new Date(journey.service_time);

            timeCell.textContent = serviceDate.toLocaleString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit"
            });

            const statusCell = document.createElement("td");
            statusCell.textContent = journey.status;

            row.append(
                customerCell,
                driverCell,
                serviceCell,
                timeCell,
                statusCell
            );

            tableBody.appendChild(row);
        });

    } catch (error) {
        console.error("Recent journeys error:", error);

        tableBody.innerHTML = `
            <tr>
                <td colspan="5">Unable to load recent activity.</td>
            </tr>
        `;
    }
}

loadRecentJourneys();

async function loadEmployeeOverview() {

    const overviewSection = document.getElementById(
        "employeeOverviewSection"
    );

    try {

        const authResponse = await fetch("/api/auth/protected");

        if (!authResponse.ok) {
            window.location.href = "/login.html";
            return;
        }

        const authData = await authResponse.json();

        if (authData.user.role !== "ADMIN") {
            overviewSection.remove();
            return;
        }

        const [employeesResponse, driversResponse] = await Promise.all([
            fetch("/api/employees"),
            fetch("/api/drivers")
        ]);

        if (!employeesResponse.ok || !driversResponse.ok) {
            throw new Error("Unable to load employee overview.");
        }

        const employees = await employeesResponse.json();
        const drivers = await driversResponse.json();

        const activeDrivers = drivers.filter(driver =>
            Number(driver.active) === 1
        );

        document.getElementById("totalEmployees").textContent =
            employees.length;

        document.getElementById("activeDrivers").textContent =
            activeDrivers.length;

    } catch (error) {
        console.error("Employee overview error:", error);
    }
}

loadEmployeeOverview();