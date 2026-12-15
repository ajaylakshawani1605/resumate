const express = require("express")
const cookieParser = require("cookie-parser")
const cors = require("cors")

const app = express()

app.disable("x-powered-by")
app.use(express.json({ limit: "100kb" }))
app.use(cookieParser())
app.use(cors({
    origin: (process.env.CLIENT_ORIGIN || "http://localhost:5173").split(",").map(origin => origin.trim()),
    credentials: true
}))

app.get("/api/health", (req, res) => {
    const connected = require("mongoose").connection.readyState === 1
    res.status(connected ? 200 : 503).json({ status: connected ? "ok" : "unavailable", database: connected ? "connected" : "disconnected", aiConfigured: Boolean(process.env.GOOGLE_GENAI_API_KEY) })
})

/* require all the routes here */
const authRouter = require("./routes/auth.routes")
const interviewRouter = require("./routes/interview.routes")


/* using all the routes here */
app.use("/api/auth", authRouter)
app.use("/api/interview", interviewRouter)
app.use("/api/career", require("./middlewares/auth.middleware").authUser, (req, res, next) => {
    res.set("Cache-Control", "private, no-store")
    next()
}, require("./career/resumes"), require("./career/learning").router, require("./career/jobs").router)

if (process.env.NODE_ENV === "production" || process.env.SERVE_FRONTEND === "true") {
    const path = require("node:path")
    const frontend = path.join(__dirname, "../../Frontend/dist")
    app.use(express.static(frontend))
    app.get("/{*path}", (req, res, next) => {
        if (req.path.startsWith("/api/")) return next()
        res.sendFile(path.join(frontend, "index.html"))
    })
}

app.use((req, res) => res.status(404).json({ message: "API endpoint not found." }))

app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)

    if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ message: "Resume must be a PDF no larger than 3 MB." })
    }
    if (err.name === "MulterError") {
        return res.status(400).json({ message: "Upload one PDF resume using the resume field." })
    }
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ message: "Request body must contain valid JSON." })
    }
    if (err.type === "entity.too.large") {
        return res.status(413).json({ message: "Request is too large. Keep descriptions under 5,000 characters." })
    }
    if (err.code === 11000) {
        return res.status(409).json({ message: "An account already exists with this email address or username." })
    }
    if (err.statusCode) {
        return res.status(err.statusCode).json({ message: err.message })
    }
    if (err.status === 429) {
        return res.status(503).json({ message: "The AI service quota is exhausted. Check your API quota or try again later." })
    }
    if ([400, 401, 403, 404].includes(err.status)) {
        return res.status(503).json({ message: "The AI service is unavailable with the current configuration. Check the API key and model in Backend/.env." })
    }
    if (err.name === "AbortError" || err.name === "TimeoutError" || err.status === 504) {
        return res.status(504).json({ message: "Generation took too long. Please try again." })
    }
    if ([500, 502, 503].includes(err.status)) {
        return res.status(503).json({ message: "Google AI is temporarily unavailable. Please try again shortly." })
    }

    let details = err.stack || err.message || err.name
    for (const secret of [process.env.GOOGLE_GENAI_API_KEY, process.env.JWT_SECRET, process.env.MONGO_URI]) {
        if (secret) details = details.split(secret).join("[REDACTED]")
    }
    console.error(details, err.cause?.code || "")
    return res.status(500).json({ message: "Unable to complete the request. Please try again." })
})


module.exports = app
