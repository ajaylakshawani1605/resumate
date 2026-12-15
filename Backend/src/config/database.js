const mongoose = require("mongoose")



async function connectToDB() {

    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 })
    console.log("Connected to database")
}

module.exports = connectToDB
