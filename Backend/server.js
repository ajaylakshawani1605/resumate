require("dotenv").config({ path: require("node:path").join(__dirname, ".env") })
const app = require("./src/app")
const connectToDB = require("./src/config/database")

async function start() {
    if (!process.env.JWT_SECRET || !process.env.MONGO_URI) {
        throw new Error("Set MONGO_URI and JWT_SECRET in Backend/.env before starting the server.")
    }
    await connectToDB()
    const port = Number(process.env.PORT || 3000)
    const server = app.listen(port, () => {
        console.log(`API ready at http://localhost:${port} (PID ${process.pid})`)
    })
    server.on("error", error => {
        console.error(`Unable to start API (${error.code || "server error"}). Check that port ${port} is available.`)
        process.exit(1)
    })
    const shutdown = () => server.close(async () => {
        await require("mongoose").disconnect()
        process.exit(0)
    })
    process.on("SIGINT", shutdown)
    process.on("SIGTERM", shutdown)
}

start().catch(() => {
    console.error("Unable to start API. Check MONGO_URI, JWT_SECRET, and database connectivity in Backend/.env.")
    process.exit(1)
})
