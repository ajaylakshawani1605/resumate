const userModel = require("../models/user.model")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const { randomUUID } = require("node:crypto")
const tokenBlacklistModel = require("../models/blacklist.model")
const { cookieOptions } = require("../config/session")

const publicUser = user => ({ id: user._id, username: user.username, email: user.email })
const normalizeEmail = email => typeof email === "string" ? email.trim().toLowerCase() : ""

function signIn(res, user, status, message) {
    const token = jwt.sign(
        { id: user._id, username: user.username },
        process.env.JWT_SECRET,
        { expiresIn: "1d", jwtid: randomUUID() }
    )
    res.cookie("token", token, { ...cookieOptions(), maxAge: 24 * 60 * 60 * 1000 })
    return res.status(status).json({ message, user: publicUser(user) })
}

async function registerUserController(req, res) {
    const username = typeof req.body?.username === "string" ? req.body.username.trim() : ""
    const email = normalizeEmail(req.body?.email)
    const password = req.body?.password
    if (username.length < 3 || username.length > 40 || !/^[\w .-]+$/.test(username)) {
        return res.status(400).json({ message: "Use a username of 3–40 letters, numbers, spaces, dots, hyphens, or underscores." })
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
        return res.status(400).json({ message: "Provide a valid email address." })
    }
    if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password) > 72) {
        return res.status(400).json({ message: "Use a password of at least 8 characters and at most 72 bytes." })
    }
    if (await userModel.findOne({ $or: [{ username }, { email }] })) {
        return res.status(409).json({ message: "An account already exists with this email address or username." })
    }
    const user = await userModel.create({ username, email, password: await bcrypt.hash(password, 10) })
    return signIn(res, user, 201, "Account created successfully.")
}

async function loginUserController(req, res) {
    const email = normalizeEmail(req.body?.email)
    const password = req.body?.password
    if (!email || typeof password !== "string" || !password || Buffer.byteLength(password) > 72) {
        return res.status(400).json({ message: "Provide your email address and password." })
    }
    const user = await userModel.findOne({ email })
    if (!user || !await bcrypt.compare(password, user.password)) {
        return res.status(401).json({ message: "Invalid email or password." })
    }
    return signIn(res, user, 200, "Signed in successfully.")
}

async function logoutUserController(req, res) {
    const token = req.cookies.token
    if (token) {
        let decoded
        try { decoded = jwt.verify(token, process.env.JWT_SECRET) } catch { /* Expired sessions can still sign out. */ }
        if (decoded) await tokenBlacklistModel.create({ token, expiresAt: new Date(decoded.exp * 1000) })
    }
    res.clearCookie("token", cookieOptions())
    return res.status(200).json({ message: "Signed out successfully." })
}

async function getMeController(req, res) {
    const user = await userModel.findById(req.user.id)
    if (!user) {
        res.clearCookie("token", cookieOptions())
        return res.status(401).json({ message: "Your account could not be found. Please sign in again." })
    }
    return res.status(200).json({ user: publicUser(user) })
}

module.exports = { registerUserController, loginUserController, logoutUserController, getMeController }
