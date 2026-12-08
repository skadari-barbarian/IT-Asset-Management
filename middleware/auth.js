
const jwt = require("jsonwebtoken");

const JWT_SECRET =
    process.env.JWT_SECRET || "it-asset-manager-local-dev-secret-change-in-prod";

function signToken(user) {
    return jwt.sign(
        {
            id: user.id,
            username: user.username,
            email: user.email,
            full_name: user.full_name,
            role: user.role
        },
        JWT_SECRET,
        { expiresIn: "12h" }
    );
}

function requireAuth(req, res, next) {
    try {
        const token = req.cookies?.token;

        if (!token) {
            return res.status(401).json({
                error: "Authentication required. Please log in."
            });
        }

        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch (error) {
        return res.status(401).json({
            error: "Invalid or expired session. Please log in again."
        });
    }
}

module.exports = {
    signToken,
    requireAuth
};
