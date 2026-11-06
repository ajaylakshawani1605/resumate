const express = require("express")
const cookieParser = require("cookie-parser")
const cors = require("cors")

const app = express()

app.use(express.json())
app.use(cookieParser())
app.use(cors({
    origin: "http://localhost:5173",
    credentials: true
}))

/* require all the routes here */
const authRouter = require("./routes/auth.routes")
const interviewRouter = require("./routes/interview.routes")


/* using all the routes here */
app.use("/api/auth", authRouter)
app.use("/api/interview", interviewRouter)

app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)

    if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ message: "Resume must be a PDF no larger than 3 MB." })
    }
    if (err.name === "MulterError") {
        return res.status(400).json({ message: "Upload one PDF resume using the resume field." })
    }
    if (err.statusCode) {
        return res.status(err.statusCode).json({ message: err.message })
    }
    if (err.status === 429) {
        return res.status(503).json({ message: "The AI service quota is exhausted. Check your API quota or try again later." })
    }

    let details = err.stack || err.message || err.name
    for (const secret of [process.env.GOOGLE_GENAI_API_KEY, process.env.JWT_SECRET, process.env.MONGO_URI]) {
        if (secret) details = details.split(secret).join("[REDACTED]")
    }
    console.error(details, err.cause?.code || "")
    return res.status(500).json({ message: "Unable to complete the request. Please try again." })
})


module.exports = app
