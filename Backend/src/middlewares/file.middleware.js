const multer = require("multer")


const upload = multer({
    storage: multer.memoryStorage(),
    fileFilter(req, file, callback) {
        if (file.mimetype !== "application/pdf" || !file.originalname.toLowerCase().endsWith(".pdf")) {
            const error = new Error("Upload a PDF resume (maximum 3 MB).")
            error.statusCode = 400
            return callback(error)
        }
        callback(null, true)
    },
    limits: {
        fileSize: 3 * 1024 * 1024,
        fieldSize: 20000,
        fields: 4,
        files: 1
    }
})


module.exports = upload
