const pdfParse = require("pdf-parse")
const { generateInterviewReport, generateResumePdf } = require("../services/ai.service")
const interviewReportModel = require("../models/interviewReport.model")
const mongoose = require("mongoose")




/**
 * @description Controller to generate interview report based on user self description, resume and job description.
 */
async function generateInterViewReportController(req, res) {

    const selfDescription = typeof req.body?.selfDescription === "string" ? req.body.selfDescription.trim() : ""
    const jobDescription = typeof req.body?.jobDescription === "string" ? req.body.jobDescription.trim() : ""

    const useProfile = req.body?.useProfile === "true" || req.body?.useProfile === true
    if (!jobDescription || (!req.file && !selfDescription && !useProfile)) {
        return res.status(400).json({ message: "Provide a job description and either a PDF resume or a self-description." })
    }

    let resume = ""
    if (useProfile) {
        const { readProfile, resumeFacts } = require("../career/data")
        const { profile, revision } = await readProfile(req.user.id)
        if (!revision) return res.status(400).json({ message: "Review and save your master profile first." })
        resume = JSON.stringify(resumeFacts(profile))
    }
    if (jobDescription.length > 5000 || selfDescription.length > 5000) {
        return res.status(400).json({ message: "Keep each description under 5,000 characters." })
    }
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

    if (resume.length > 50000) {
        return res.status(400).json({ message: "This resume is too long. Upload a shorter resume (under 50,000 characters)." })
    }

    let originalVersion
    if (req.file && req.body.saveOriginal === 'true') {
        const { storeOriginal } = require('../career/library')
        originalVersion = (await storeOriginal(req.user.id, req.file, resume))._id
    }
    const interViewReportByAi = await generateInterviewReport({
        resume,
        selfDescription,
        jobDescription
    })

    const interviewReport = await interviewReportModel.create({
        user: req.user.id,
        originalVersion,
        targetCompany: typeof req.body?.company === 'string' ? req.body.company.trim().slice(0, 200) : '',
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
    const save = req.body?.saveVersion === true
    const { Version } = require('../career/data')
    const key = 'report:' + interviewReportId
    let stored = save && await Version.findOne({ user: req.user.id, hash: key }).select('+pdf')
    if (!stored) {
        const pdf = Buffer.from(await generateResumePdf({ resume, jobDescription, selfDescription }))
        if (save) {
            const parser = new pdfParse.PDFParse({ data: Uint8Array.from(pdf) })
            let text
            try { text = (await parser.getText({ pageJoiner: '' })).text }
            finally { await parser.destroy() }
            const { storeVersion } = require('../career/library')
            stored = await storeVersion({ user: req.user.id, hash: key, parent: interviewReport.originalVersion,
                filename: `resume_${interviewReportId}.pdf`, kind: 'Tailored', role: interviewReport.title,
                company: interviewReport.targetCompany, changes: 'Tailored to the saved interview plan', pdf, text })
            if (!stored.pdf) stored = await Version.findById(stored._id).select('+pdf')
        } else stored = { pdf }
    }

    res.set({
        "Content-Type": "application/pdf",
        "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename=resume_${interviewReportId}.pdf`
    })

    res.send(Buffer.from(stored.pdf))
}

async function deleteInterviewReportController(req, res) {
    const { interviewId } = req.params
    if (!mongoose.isObjectIdOrHexString(interviewId)) {
        return res.status(400).json({ message: "Invalid interview report ID." })
    }
    const deleted = await interviewReportModel.findOneAndDelete({ _id: interviewId, user: req.user.id })
    if (!deleted) return res.status(404).json({ message: "Interview report not found." })
    return res.status(200).json({ message: "Interview plan deleted." })
}

module.exports = { generateInterViewReportController, getInterviewReportByIdController, getAllInterviewReportsController, generateResumePdfController, deleteInterviewReportController }
