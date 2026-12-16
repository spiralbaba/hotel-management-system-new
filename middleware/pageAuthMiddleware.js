const jwt = require("jsonwebtoken");

function verifyPageToken(req, res, next) {

    const token = req.cookies.token;

    if (!token) {
        return res.redirect("/login.html");
    }

    try {

        const decoded=jwt.verify(
            token,
            process.env.JWT_SECRET
        );
        req.user = decoded;

        next();

    } catch (error) {

        res.redirect("/login.html");

    }
}

module.exports = verifyPageToken;