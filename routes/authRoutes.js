const verifyToken = require("../middleware/authMiddleware");
const jwt = require("jsonwebtoken");
const express = require("express");
const bcrypt = require("bcrypt");
const pool = require("../config/db");

const router = express.Router();

router.get("/test", (req, res) => {
    res.send("Auth route is working");
});

router.post("/login", async (req, res) => {
    const { username, password } = req.body;

    try {
        const [users] = await pool.query(
            "SELECT * FROM users WHERE username = ? AND active = TRUE",
            [username]
        );

        if (users.length === 0) {
            return res.status(401).json({
                message: "Invalid username or password"
            });
        }

        const user = users[0];

        const passwordMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: "Invalid username or password"
            });
        }

        const token = jwt.sign(
            {
                id: user.id,
                employee_id: user.employee_id,
                username: user.username,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1h"
            }
        );

        res.cookie("token", token, {
            httpOnly: true,
            maxAge: 60 * 60 * 1000
        });

        res.json({
            message: "Login successful!",
            user: {
                id: user.id,
                employee_id: user.employee_id,
                username: user.username,
                role: user.role
            }
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Server error"
        });
    }
});


router.get("/protected", verifyToken, async (req, res) => {

    try {

        const [employees] = await pool.query(
            "SELECT name FROM employees WHERE id = ?",
            [req.user.employee_id]
        );

        res.json({
            message: "You have access to this protected route.",
            user: {
                ...req.user,
                employeeName: employees.length > 0
                    ? employees[0].name
                    : req.user.username
            }
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Server error"
        });

    }

});


router.post("/logout", (req, res) => {

    res.clearCookie("token");

    res.json({
        message: "Logout successful"
    });
});

module.exports = router;