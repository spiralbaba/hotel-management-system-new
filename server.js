
require("dotenv").config();

const express = require("express");
const cookieParser = require("cookie-parser");
const path = require("path");

const verifyPageToken = require("./middleware/pageAuthMiddleware");

const authRoutes = require("./routes/authRoutes");
const roomRoutes = require("./routes/roomRoutes");
const customerRoutes = require("./routes/customerRoutes");
const employeeRoutes = require("./routes/employeeRoutes");
const driverRoutes = require("./routes/driverRoutes");
const pickupRoutes = require("./routes/pickupRoutes");
const departmentRoutes = require("./routes/departmentRoutes");

require("./roomCleaningJob");

const app = express();

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

app.use("/api/auth", authRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/drivers", driverRoutes);
app.use("/api/pickups", pickupRoutes);
app.use("/api/departments", departmentRoutes);

const PORT = process.env.PORT || 3000;

app.get("/", (req, res) => {
    res.redirect("/login.html");
});

app.get("/dashboard", verifyPageToken, (req, res) => {
    res.sendFile(path.join(__dirname, "protected", "dashboard.html"));
});

app.get("/rooms", verifyPageToken, (req, res) => {
    res.sendFile(path.join(__dirname, "protected", "rooms.html"));
});

app.get("/customers", verifyPageToken, (req, res) => {
    res.sendFile(path.join(__dirname, "protected", "customers.html"));
});

app.get("/employees", verifyPageToken, (req, res) => {
    if (req.user.role !== "ADMIN") {
        return res.status(403).send("Access denied.");
    }

    res.sendFile(path.join(__dirname, "protected", "employees.html"));
});

app.get("/history", verifyPageToken, (req, res) => {
    if (req.user.role !== "ADMIN") {
        return res.status(403).send("Access denied.");
    }

    res.sendFile(path.join(__dirname, "protected", "history.html"));
});

app.get("/drivers", verifyPageToken, (req, res) => {
    res.sendFile(path.join(__dirname, "protected", "drivers.html"));
});

app.get("/pickup-drop", verifyPageToken, (req, res) => {
    res.sendFile(path.join(__dirname, "protected", "pickup-drop.html"));
});

app.get("/departments", verifyPageToken, (req, res) => {
    if (req.user.role !== "ADMIN") {
        return res.status(403).send("Access denied.");
    }

    res.sendFile(path.join(__dirname, "protected", "departments.html"));
});

app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
});
