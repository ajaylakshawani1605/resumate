const jwt = require("jsonwebtoken")
const tokenBlacklistModel = require("../models/blacklist.model")
const mongoose = require("mongoose")

async function authUser(req, res, next) {
    const token = req.cookies.token
    if (!token) return res.status(401).json({ message: "Please sign in to continue." })
    let decoded
    try { decoded = jwt.verify(token, process.env.JWT_SECRET) } catch {
        return res.status(401).json({ message: "Your session has expired. Please sign in again." })
    }
    if (!mongoose.isObjectIdOrHexString(decoded.id) || await tokenBlacklistModel.findOne({ token })) {
        return res.status(401).json({ message: "Your session is no longer valid. Please sign in again." })
    }
    req.user = decoded
    next()
}

module.exports = { authUser }
