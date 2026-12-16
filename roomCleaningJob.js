
const cron = require("node-cron");
const pool = require("./config/db");

const TIME_ZONE = "Asia/Kolkata";
const CLEANING_HOUR = 11;

let recoveryCheckRunning = false;

// Get today's date and time in Indian Standard Time
function getIndiaDateTime() {

    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).formatToParts(new Date());

    const values = {};

    parts.forEach(part => {
        values[part.type] = part.value;
    });

    return {
        date: `${values.year}-${values.month}-${values.day}`,
        hour: Number(values.hour),
        minute: Number(values.minute)
    };
}

// Execute cleaning once per date
async function runRoomCleaningJob() {

    let connection; 
    try {

        connection = await pool.getConnection();
        const { date } = getIndiaDateTime();

        await connection.beginTransaction();

        // Insert today's execution record.
        // The primary key prevents duplicate execution.
        const [insertResult] = await connection.query(
            `INSERT IGNORE INTO room_cleaning_job_runs (run_date)
             VALUES (?)`,
            [date]
        );

        // Already executed today
        if (insertResult.affectedRows === 0) {

            await connection.rollback();

            console.log(
                `Room cleaning job already completed for ${date}.`
            );

            return;
        }

        // Mark occupied and currently clean rooms as dirty
        const [updateResult] = await connection.query(
            `UPDATE rooms
             SET cleaning_status = 'DIRTY'
             WHERE availability = 'OCCUPIED'
             AND cleaning_status = 'CLEAN'`
        );

        await connection.commit();

        console.log(
            `Room cleaning completed for ${date}.`
        );

        console.log(
            `${updateResult.affectedRows} occupied rooms marked DIRTY.`
        );

    } catch (error) {

        await connection.rollback();

        console.error(
            "Room cleaning job failed:",
            error
        );

    } finally 
    {
        if (connection)
        {
            connection.release();
        }
    }
}

// Check whether today's scheduled execution was missed
async function checkMissedCleaningJob() {

    if (recoveryCheckRunning) {
        return;
    }

    recoveryCheckRunning = true;

    try {

        const { date, hour } = getIndiaDateTime();

        // Cleaning should not run before 11 AM
        if (hour < CLEANING_HOUR) {
            return;
        }

        const [rows] = await pool.query(
            `SELECT run_date
             FROM room_cleaning_job_runs
             WHERE run_date = ?`,
            [date]
        );

        if (rows.length === 0) {

            console.log(
                `Missed room cleaning execution detected for ${date}.`
            );

            await runRoomCleaningJob();

        }

    } catch (error) {

        console.error(
            "Room cleaning recovery check failed:",
            error
        );

    } finally {

        recoveryCheckRunning = false;

    }
}

// Normal daily schedule at 11 AM IST
cron.schedule(
    "0 11 * * *",
    async () => {

        console.log(
            "Starting scheduled room cleaning job..."
        );

        await runRoomCleaningJob();

    },
    {
        timezone: TIME_ZONE
    }
);

// Recovery when server starts after 11 AM
checkMissedCleaningJob();

// Periodic recovery check.
// This also detects when the computer wakes from sleep.
setInterval(() => {

    checkMissedCleaningJob();

}, 60 * 1000);
