const path = require("path");
const express = require("express");
const cookieParser = require("cookie-parser");
const { initDatabase } = require("./database/db");

const authRoutes = require("./routes/auth");
const dashboardRoutes = require("./routes/dashboard");
const assetRoutes = require("./routes/assets");
const employeeRoutes = require("./routes/employees");
const assignmentRoutes = require("./routes/assignments");
const licenseRoutes = require("./routes/licenses");
const reportRoutes = require("./routes/reports");
const offboardingRoutes = require("./routes/offboarding");
const settingsRoutes = require("./routes/settings");

initDatabase();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/assets", assetRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/assignments", assignmentRoutes);
app.use("/api/licenses", licenseRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/offboarding", offboardingRoutes);
app.use("/api/settings", settingsRoutes);

// Default root -> inventoryMS.html
app.get("/", (_req, res) => {
    res.sendFile(path.join(__dirname, "inventoryMS.html"));
});

// Serve static frontend files
app.use(express.static(__dirname));

// Centralized error handler
app.use((err, _req, res, _next) => {
    console.error("Unhandled error:", err);
    res.status(err.status || 500).json({
        error: err.message || "An unexpected internal server error occurred."
    });
});

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`IT Asset Manager server running at http://localhost:${PORT}`);
    });
}

module.exports = app;
