const pdfParse = require("pdf-parse")
const { generateInterviewReport, generateResumePdf } = require("../services/ai.service")
const interviewReportModel = require("../models/interviewReport.model")
const mongoose = require("mongoose")




/**
 * @description Controller to generate interview report based on user self description, resume and job description.
 */
async function generateInterViewReportController(req, res) {

    const selfDescription = typeof req.body.selfDescription === "string" ? req.body.selfDescription.trim() : ""
    const jobDescription = typeof req.body.jobDescription === "string" ? req.body.jobDescription.trim() : ""

    if (!jobDescription || (!req.file && !selfDescription)) {
        return res.status(400).json({ message: "Provide a job description and either a PDF resume or a self-description." })
    }

    let resume = ""
    if (req.file) {
        const parser = new pdfParse.PDFParse({ data: Uint8Array.from(req.file.buffer) })
        try {
            resume = (await parser.getText()).text
        } catch {
            return res.status(400).json({ message: "Unable to read this PDF. Upload a valid, unlocked PDF resume." })
        } finally {
            await parser.destroy()
        }
        if (!resume.trim() && !selfDescription) {
            return res.status(400).json({ message: "This PDF has no readable text. Add a self-description or upload a text-based PDF." })
        }
    }

    const interViewReportByAi = await generateInterviewReport({
        resume,
        selfDescription,
        jobDescription
    })

    const interviewReport = await interviewReportModel.create({
        user: req.user.id,
        resume,
        selfDescription,
        jobDescription,
        ...interViewReportByAi
    })

    res.status(201).json({
        message: "Interview report generated successfully.",
        interviewReport
    })

}

/**
 * @description Controller to get interview report by interviewId.
 */
async function getInterviewReportByIdController(req, res) {

    const { interviewId } = req.params

    if (!mongoose.isObjectIdOrHexString(interviewId)) {
        return res.status(400).json({ message: "Invalid interview report ID." })
    }

    const interviewReport = await interviewReportModel.findOne({ _id: interviewId, user: req.user.id })

    if (!interviewReport) {
        return res.status(404).json({
            message: "Interview report not found."
        })
    }

    res.status(200).json({
        message: "Interview report fetched successfully.",
        interviewReport
    })
}


/** 
 * @description Controller to get all interview reports of logged in user.
 */
async function getAllInterviewReportsController(req, res) {
    const interviewReports = await interviewReportModel.find({ user: req.user.id }).sort({ createdAt: -1 }).select("-resume -selfDescription -jobDescription -__v -technicalQuestions -behavioralQuestions -skillGaps -preparationPlan")

    res.status(200).json({
        message: "Interview reports fetched successfully.",
        interviewReports
    })
}


/**
 * @description Controller to generate resume PDF based on user self description, resume and job description.
 */
async function generateResumePdfController(req, res) {
    const { interviewReportId } = req.params

    if (!mongoose.isObjectIdOrHexString(interviewReportId)) {
        return res.status(400).json({ message: "Invalid interview report ID." })
    }

    const interviewReport = await interviewReportModel.findOne({ _id: interviewReportId, user: req.user.id })

    if (!interviewReport) {
        return res.status(404).json({
            message: "Interview report not found."
        })
    }

    const { resume, jobDescription, selfDescription } = interviewReport

    const pdfBuffer = await generateResumePdf({ resume, jobDescription, selfDescription })

    res.set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename=resume_${interviewReportId}.pdf`
    })

    res.send(Buffer.from(pdfBuffer))
}

module.exports = { generateInterViewReportController, getInterviewReportByIdController, getAllInterviewReportsController, generateResumePdfController }
