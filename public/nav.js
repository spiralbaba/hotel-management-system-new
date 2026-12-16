
const navigation = document.getElementById("navigation");

async function loadNavigation() {

    try {

        // Load sidebar HTML
        const response = await fetch("/sidebar.html");

        if (!response.ok) {
            throw new Error("Unable to load sidebar.");
        }

        const sidebarHTML = await response.text();

        navigation.innerHTML = sidebarHTML;

        // Check user permissions
        await checkNavigationPermissions();

        // Set active navigation link
        setActiveNavigationLink();

        // Attach logout functionality
        setupLogout();

    } catch (error) {

        console.error("Navigation error:", error);

    }
}


async function checkNavigationPermissions() {

    const response = await fetch("/api/auth/protected");

    if (!response.ok) {
        window.location.href = "/login.html";
        return;
    }

    const data = await response.json();

    if (data.user.role !== "ADMIN") {

        const restrictedLinks = [
            "/employees",
            "/departments",
            "/history"
        ];

        restrictedLinks.forEach((path) => {

            const link = navigation.querySelector(
                `a[href="${path}"]`
            );

            if (link) {
                link.remove();
            }

        });

    }

}


function setActiveNavigationLink() {

    const currentPath = window.location.pathname;

    const links = navigation.querySelectorAll(".nav-link");

    links.forEach((link) => {

        if (link.getAttribute("href") === currentPath) {
            link.classList.add("active");
        }

    });

}


function setupLogout() {

    const logoutButton = document.getElementById("logoutButton");

    logoutButton.addEventListener("click", async () => {

        try {

            const response = await fetch("/api/auth/logout", {
                method: "POST"
            });

            if (response.ok) {
                window.location.href = "/login.html";
            }

        } catch (error) {

            console.error("Logout error:", error);

        }

    });

}


loadNavigation();
