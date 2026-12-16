
const express = require("express");
const bcrypt = require("bcrypt");
const pool = require("../config/db");
const verifyToken = require("../middleware/authMiddleware");

const router = express.Router();

// ==================================================
// AUTHENTICATION AND ADMIN AUTHORIZATION
// ==================================================

router.use(verifyToken);

router.use((req, res, next) => {

    if (req.user.role !== "ADMIN") {
        return res.status(403).json({
            message: "Access denied. Admin only."
        });
    }

    next();
});

// ==================================================
// HELPER FUNCTIONS
// ==================================================

function validId(id) {
    return /^\d+$/.test(String(id)) && Number(id) > 0;
}

function validateEmployee(data) {

    const {
        name,
        age,
        gender,
        job,
        salary,
        phone
    } = data;

    return (
        typeof name === "string" &&
        name.trim().length > 0 &&
        name.trim().length <= 100 &&
        Number.isInteger(Number(age)) &&
        Number(age) > 0 &&
        Number(age) <= 120 &&
        typeof gender === "string" &&
        gender.trim().length > 0 &&
        gender.trim().length <= 20 &&
        typeof job === "string" &&
        job.trim().length > 0 &&
        job.trim().length <= 50 &&
        salary !== undefined &&
        Number.isFinite(Number(salary)) &&
        Number(salary) >= 0 &&
        Number(salary) <= 99999999.99 &&
        typeof phone === "string" &&
        phone.trim().length > 0 &&
        phone.trim().length <= 20
    );
}

function validateOptionalText(value, maxLength) {

    return value === undefined ||
        value === null ||
        (
            typeof value === "string" &&
            value.length <= maxLength
        );
}

function validateAccount(account) {

    return (
        account &&
        typeof account.username === "string" &&
        /^[a-zA-Z0-9_.-]{3,50}$/.test(account.username) &&
        typeof account.password === "string" &&
        account.password.length >= 8 &&
        account.password.length <= 72 &&
        ["ADMIN", "STAFF"].includes(account.role)
    );
}



async function hasOtherActiveAdmin(connection, userId) {

    const [rows] = await connection.query(
        `SELECT COUNT(*) AS total
         FROM users
         WHERE role = 'ADMIN'
         AND active = TRUE
         AND id <> ?`,
        [userId]
    );

    return Number(rows[0].total) > 0;
}

async function lockAdminAccountChanges(connection) {
    const [rows] = await connection.query(
        `SELECT lock_name
         FROM system_locks
         WHERE lock_name = 'admin_account_guard'
         FOR UPDATE`
    );

    if (rows.length === 0) {
        throw new Error(
            "Admin account guard lock is missing from system_locks."
        );
    }
}

// ==================================================
// GET ALL EMPLOYEES
// ==================================================

router.get("/", async (req, res) => {

    try {

        const [employees] = await pool.query(
            `SELECT
                e.id,
                e.name,
                e.age,
                e.gender,
                e.job,
                e.salary,
                e.phone,
                e.email,
                e.aadhar,
                e.created_at,
                u.id AS user_id,
                u.username,
                u.role,
                u.active AS account_active
             FROM employees e
             LEFT JOIN users u
                ON e.id = u.employee_id
             ORDER BY e.id DESC`
        );

        res.json(employees);

    } catch (error) {

        console.error("Fetch employees error:", error);

        res.status(500).json({
            message: "Server error while fetching employees."
        });
    }
});

// ==================================================
// GET EMPLOYEE BY ID
// ==================================================

router.get("/:id", async (req, res) => {

    const employeeId = req.params.id;

    if (!validId(employeeId)) {
        return res.status(400).json({
            message: "Invalid employee ID."
        });
    }

    try {

        const [employees] = await pool.query(
            `SELECT
                e.id,
                e.name,
                e.age,
                e.gender,
                e.job,
                e.salary,
                e.phone,
                e.email,
                e.aadhar,
                e.created_at,
                u.id AS user_id,
                u.username,
                u.role,
                u.active AS account_active
             FROM employees e
             LEFT JOIN users u
                ON e.id = u.employee_id
             WHERE e.id = ?`,
            [employeeId]
        );

        if (employees.length === 0) {
            return res.status(404).json({
                message: "Employee not found."
            });
        }

        res.json(employees[0]);

    } catch (error) {

        console.error("Fetch employee error:", error);

        res.status(500).json({
            message: "Server error."
        });
    }
});

// ==================================================
// ADD EMPLOYEE
// Optional login account creation
// ==================================================

router.post("/", async (req, res) => {

    const {
        name,
        age,
        gender,
        job,
        salary,
        phone,
        email = null,
        aadhar = null,
        createAccount = false,
        account
    } = req.body;

    if (!validateEmployee(req.body)) {
        return res.status(400).json({
            message: "Please provide valid employee details."
        });
    }

    if (
        typeof createAccount !== "boolean" ||
        !validateOptionalText(email, 100) ||
        !validateOptionalText(aadhar, 20)
    ) {
        return res.status(400).json({
            message: "Invalid employee or account details."
        });
    }

    if (createAccount && !validateAccount(account)) {
        return res.status(400).json({
            message: "Please provide a valid username, password and role."
        });
    }

    if (!createAccount && account !== undefined) {
        return res.status(400).json({
            message: "Account details supplied without enabling account creation."
        });
    }

    let connection;

    try {

        connection = await pool.getConnection();

        await connection.beginTransaction();

        const [employeeResult] = await connection.query(
            `INSERT INTO employees
             (name, age, gender, job, salary, phone, email, aadhar)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                name.trim(),
                Number(age),
                gender.trim(),
                job.trim(),
                Number(salary),
                phone.trim(),
                email ? email.trim() : null,
                aadhar ? aadhar.trim() : null
            ]
        );

        const employeeId = employeeResult.insertId;

        let accountCreated = false;

        if (createAccount) {

            await lockAdminAccountChanges(connection);

            const passwordHash = await bcrypt.hash(
                account.password,
                10
            );

            await connection.query(
                `INSERT INTO users
                 (employee_id, username, password_hash, role, active)
                 VALUES (?, ?, ?, ?, TRUE)`,
                [
                    employeeId,
                    account.username.trim(),
                    passwordHash,
                    account.role
                ]
            );

            accountCreated = true;
        }

        await connection.commit();

        res.status(201).json({
            message: accountCreated
                ? "Employee and login account created successfully."
                : "Employee created successfully.",
            employeeId,
            accountCreated
        });

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        console.error("Add employee error:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "Username or unique employee information already exists."
            });
        }

        res.status(500).json({
            message: "Server error while adding employee."
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
});

// ==================================================
// UPDATE EMPLOYEE DETAILS
// ==================================================

router.put("/:id", async (req, res) => {

    const employeeId = req.params.id;

    if (!validId(employeeId)) {
        return res.status(400).json({
            message: "Invalid employee ID."
        });
    }

    if (!validateEmployee(req.body)) {
        return res.status(400).json({
            message: "Please provide valid employee details."
        });
    }

    const {
        name,
        age,
        gender,
        job,
        salary,
        phone,
        email = null,
        aadhar = null
    } = req.body;

    if (
        !validateOptionalText(email, 100) ||
        !validateOptionalText(aadhar, 20)
    ) {
        return res.status(400).json({
            message: "Invalid email or Aadhaar value."
        });
    }

    try {

        const [result] = await pool.query(
            `UPDATE employees
             SET name = ?,
                 age = ?,
                 gender = ?,
                 job = ?,
                 salary = ?,
                 phone = ?,
                 email = ?,
                 aadhar = ?
             WHERE id = ?`,
            [
                name.trim(),
                Number(age),
                gender.trim(),
                job.trim(),
                Number(salary),
                phone.trim(),
                email ? email.trim() : null,
                aadhar ? aadhar.trim() : null,
                employeeId
            ]
        );

        if (result.affectedRows === 0) {

            const [existing] = await pool.query(
                "SELECT id FROM employees WHERE id = ?",
                [employeeId]
            );

            if (existing.length === 0) {
                return res.status(404).json({
                    message: "Employee not found."
                });
            }
        }

        res.json({
            message: "Employee updated successfully."
        });

    } catch (error) {

        console.error("Update employee error:", error);

        res.status(500).json({
            message: "Server error while updating employee."
        });
    }
});

// ==================================================
// DELETE EMPLOYEE
// ==================================================

router.delete("/:id", async (req, res) => {

    const employeeId = req.params.id;

    if (!validId(employeeId)) {
        return res.status(400).json({
            message: "Invalid employee ID."
        });
    }

    try {

        const [employees] = await pool.query(
            "SELECT id FROM employees WHERE id = ?",
            [employeeId]
        );

        if (employees.length === 0) {
            return res.status(404).json({
                message: "Employee not found."
            });
        }

        const [accounts] = await pool.query(
            "SELECT id FROM users WHERE employee_id = ?",
            [employeeId]
        );

        if (accounts.length > 0) {
            return res.status(409).json({
                message: "Delete the employee's login account before deleting the employee."
            });
        }

        await pool.query(
            "DELETE FROM employees WHERE id = ?",
            [employeeId]
        );

        res.json({
            message: "Employee deleted successfully."
        });

    } catch (error) {

        console.error("Delete employee error:", error);

        res.status(500).json({
            message: "Server error while deleting employee."
        });
    }
});

// ==================================================
// CREATE LOGIN ACCOUNT FOR EXISTING EMPLOYEE
// ==================================================

router.post("/:id/account", async (req, res) => {

    const employeeId = req.params.id;
    const { username, password, role } = req.body;

    if (!validId(employeeId)) {
        return res.status(400).json({
            message: "Invalid employee ID."
        });
    }

    if (!validateAccount({ username, password, role })) {
        return res.status(400).json({
            message: "Invalid username, password or role."
        });
    }

    let connection;

    try {

        connection = await pool.getConnection();

        await connection.beginTransaction();
        
        await lockAdminAccountChanges(connection);

        const [employees] = await connection.query(
            `SELECT id
             FROM employees
             WHERE id = ?
             FOR UPDATE`,
            [employeeId]
        );

        if (employees.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                message: "Employee not found."
            });
        }

        const [existingAccounts] = await connection.query(
            "SELECT id FROM users WHERE employee_id = ?",
            [employeeId]
        );

        if (existingAccounts.length > 0) {
            await connection.rollback();

            return res.status(409).json({
                message: "This employee already has a login account."
            });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const [result] = await connection.query(
            `INSERT INTO users
             (employee_id, username, password_hash, role, active)
             VALUES (?, ?, ?, ?, TRUE)`,
            [
                employeeId,
                username.trim(),
                passwordHash,
                role
            ]
        );

        await connection.commit();

        res.status(201).json({
            message: "Login account created successfully.",
            userId: result.insertId
        });

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        console.error("Create account error:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "Username already exists or employee already has an account."
            });
        }

        res.status(500).json({
            message: "Server error while creating login account."
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
});

// ==================================================
// UPDATE LOGIN CREDENTIALS AND ROLE
// ==================================================

router.put("/:id/account", async (req, res) => {

    const employeeId = req.params.id;
    const { username, password, role } = req.body;

    if (!validId(employeeId)) {
        return res.status(400).json({
            message: "Invalid employee ID."
        });
    }

    if (
        typeof username !== "string" ||
        !/^[a-zA-Z0-9_.-]{3,50}$/.test(username) ||
        (password !== undefined &&
            (
                typeof password !== "string" ||
                password.length < 8 ||
                password.length > 72
            )
        ) ||
        !["ADMIN", "STAFF"].includes(role)
    ) {
        return res.status(400).json({
            message: "Invalid username, password or role."
        });
    }

    let connection;

    try {

        connection = await pool.getConnection();

        await connection.beginTransaction();

        await lockAdminAccountChanges(connection);

        const [accounts] = await connection.query(
            `SELECT id, role, active
             FROM users
             WHERE employee_id = ?
             FOR UPDATE`,
            [employeeId]
        );

        if (accounts.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                message: "Login account not found."
            });
        }

        const user = accounts[0];


        // Prevent changing your own Admin role
        if (
            user.id === req.user.id &&
            role !== "ADMIN"
        ) {
            await connection.rollback();

            return res.status(400).json({
                message: "You cannot remove your own Admin role."
            });
        }

        if (
            user.role === "ADMIN" &&
            user.active &&
            role !== "ADMIN"
        ) {

            const anotherAdmin = await hasOtherActiveAdmin(
                connection,
                user.id
            );

            if (!anotherAdmin) {
                await connection.rollback();

                return res.status(400).json({
                    message: "Cannot demote the last active Admin."
                });
            }
        }

        let passwordHash = null;

        if (password !== undefined) {
            passwordHash = await bcrypt.hash(password, 10);
        }

        if (passwordHash) {

            await connection.query(
                `UPDATE users
                 SET username = ?,
                     password_hash = ?,
                     role = ?
                 WHERE id = ?`,
                [
                    username.trim(),
                    passwordHash,
                    role,
                    user.id
                ]
            );

        } else {

            await connection.query(
                `UPDATE users
                 SET username = ?,
                     role = ?
                 WHERE id = ?`,
                [
                    username.trim(),
                    role,
                    user.id
                ]
            );
        }

        await connection.commit();

        res.json({
            message: "Login account updated successfully."
        });

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        console.error("Update account error:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "Username already exists."
            });
        }

        res.status(500).json({
            message: "Server error while updating account."
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
});

// ==================================================
// ACTIVATE / DEACTIVATE LOGIN ACCOUNT
// ==================================================

router.patch("/:id/account/status", async (req, res) => {

    const employeeId = req.params.id;
    const { active } = req.body;

    if (!validId(employeeId)) {
        return res.status(400).json({
            message: "Invalid employee ID."
        });
    }

    if (typeof active !== "boolean") {
        return res.status(400).json({
            message: "Active must be true or false."
        });
    }

    let connection;

    try {

        connection = await pool.getConnection();

        await connection.beginTransaction();

        await lockAdminAccountChanges(connection);

        const [accounts] = await connection.query(
            `SELECT id, role, active
             FROM users
             WHERE employee_id = ?
             FOR UPDATE`,
            [employeeId]
        );

        if (accounts.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                message: "Login account not found."
            });
        }

        const user = accounts[0];

        if (
            user.id === req.user.id &&
            active === false
        ) {
            await connection.rollback();

            return res.status(400).json({
                message: "You cannot deactivate your own account."
            });
        }

        if (
            user.role === "ADMIN" &&
            user.active === 1 &&
            active === false
        ) {

            const anotherAdmin = await hasOtherActiveAdmin(
                connection,
                user.id
            );

            if (!anotherAdmin) {
                await connection.rollback();

                return res.status(400).json({
                    message: "Cannot deactivate the last active Admin."
                });
            }
        }

        await connection.query(
            `UPDATE users
             SET active = ?
             WHERE id = ?`,
            [active, user.id]
        );

        await connection.commit();

        res.json({
            message: active
                ? "Login account activated successfully."
                : "Login account deactivated successfully."
        });

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        console.error("Account status error:", error);

        res.status(500).json({
            message: "Server error while updating account status."
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
});

// ==================================================
// DELETE LOGIN ACCOUNT
// ==================================================

router.delete("/:id/account", async (req, res) => {

    const employeeId = req.params.id;

    if (!validId(employeeId)) {
        return res.status(400).json({
            message: "Invalid employee ID."
        });
    }

    let connection;

    try {

        connection = await pool.getConnection();

        await connection.beginTransaction();

        await lockAdminAccountChanges(connection);

        const [accounts] = await connection.query(
            `SELECT id, role, active
             FROM users
             WHERE employee_id = ?
             FOR UPDATE`,
            [employeeId]
        );

        if (accounts.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                message: "Login account not found."
            });
        }

        const user = accounts[0];

        if (user.id === req.user.id) {
            await connection.rollback();

            return res.status(400).json({
                message: "You cannot delete your own login account."
            });
        }

        if (
            user.role === "ADMIN" &&
            user.active
        ) {

            const anotherAdmin = await hasOtherActiveAdmin(
                connection,
                user.id
            );

            if (!anotherAdmin) {
                await connection.rollback();

                return res.status(400).json({
                    message: "Cannot delete the last active Admin account."
                });
            }
        }

        await connection.query(
            "DELETE FROM users WHERE id = ?",
            [user.id]
        );

        await connection.commit();

        res.json({
            message: "Login account deleted successfully."
        });

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        console.error("Delete account error:", error);

        res.status(500).json({
            message: "Server error while deleting login account."
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
});

module.exports = router;
