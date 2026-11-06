require("dotenv").config()
const app = require("./src/app")
const connectToDB = require("./src/config/database")

connectToDB()


app.listen(3000, (error) => {
    if (error) {
        console.error("Unable to start server:", error.message)
        process.exit(1)
    }
    console.log(`Server is running on port 3000 (PID ${process.pid})`)
})
