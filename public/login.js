fetch("/api/auth/protected")
    .then((response) => {
        if (response.ok) {
            window.location.href = "/dashboard";
        }
    })
    .catch((error) => {
        console.log("User is not logged in");
    });
    
const loginForm = document.getElementById("loginForm");
const message = document.getElementById("message");

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;

    const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            username: username,
            password: password
        })
    });

    const data = await response.json();

    if (response.ok) {
        message.textContent = "Login successful!";

        window.location.href = "/dashboard";
    } else {
        message.textContent = data.message;
    }
});