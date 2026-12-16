const loginForm = document.getElementById("loginForm");

const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");

const message = document.getElementById("message");

const loginButton = document.getElementById("loginButton");
const loginButtonText = document.getElementById("loginButtonText");

const togglePassword = document.getElementById("togglePassword");


// CHECK IF USER IS ALREADY LOGGED IN

fetch("/api/auth/protected")
    .then((response) => {

        if (response.ok) {
            window.location.replace("/dashboard");
        }

    })
    .catch(() => {
        console.log("User is not logged in.");
    });


// SHOW / HIDE PASSWORD

togglePassword.addEventListener("click", () => {

    const isPassword = passwordInput.type === "password";

    passwordInput.type = isPassword ? "text" : "password";

    togglePassword.textContent = isPassword ? "Hide" : "Show";

    togglePassword.setAttribute(
        "aria-label",
        isPassword ? "Hide password" : "Show password"
    );

});


// LOGIN FORM SUBMISSION

loginForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    message.textContent = "";
    message.className = "login-message";

    loginButton.disabled = true;
    loginButtonText.textContent = "Signing in...";

    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    try {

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

        const data = await response.json().catch(() => ({}));

        if (response.ok) {

            message.textContent = "Login successful!";
            message.classList.add("success");

            window.location.href = "/dashboard";

            return;

        }

        message.textContent =
            data.message || "Invalid username or password.";

        message.classList.add("error");

    } catch (error) {

        console.error("Login request failed:", error);

        message.textContent =
            "Unable to connect to the server. Please try again.";

        message.classList.add("error");

    } finally {

        loginButton.disabled = false;
        loginButtonText.textContent = "Sign In";

    }

});