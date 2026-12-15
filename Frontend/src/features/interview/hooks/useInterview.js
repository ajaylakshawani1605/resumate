import { getAllInterviewReports, generateInterviewReport, getInterviewReportById, generateResumePdf, deleteInterviewReport } from "../services/interview.api"
import { useCallback, useContext, useEffect, useState } from "react"
import { InterviewContext } from "../interview.state"
import { useParams } from "react-router"

const errorMessage = error => error.response?.data?.message || (error.code === "ECONNABORTED" ? "Generation took too long. Please try again." : "Unable to complete the request. Check your connection and try again.")

export const useInterview = () => {
    const context = useContext(InterviewContext)
    const { interviewId } = useParams()
    const [loading, setLoading] = useState(true)
    const [generating, setGenerating] = useState(false)
    const [downloading, setDownloading] = useState(false)
    const [deletingId, setDeletingId] = useState(null)
    const [error, setError] = useState("")
    if (!context) throw new Error("useInterview must be used within an InterviewProvider")
    const { report, setReport, reports, setReports } = context

    const generateReport = async input => {
        setGenerating(true)
        setError("")
        try {
            const { interviewReport } = await generateInterviewReport(input)
            setReport(interviewReport)
            setReports(current => [interviewReport, ...current.filter(item => item._id !== interviewReport._id)])
            return interviewReport
        } catch (error) {
            setError(errorMessage(error))
            return null
        } finally {
            setGenerating(false)
        }
    }

    const load = useCallback(async signal => {
        setLoading(true)
        setError("")
        try {
            if (interviewId) {
                const data = await getInterviewReportById(interviewId, signal)
                if (!signal?.aborted) setReport(data.interviewReport)
            } else {
                const data = await getAllInterviewReports(signal)
                if (!signal?.aborted) setReports(data.interviewReports)
            }
        } catch (error) {
            if (signal?.aborted) return
            if (interviewId) setReport(null)
            setError(errorMessage(error))
        } finally {
            if (!signal?.aborted) setLoading(false)
        }
    }, [interviewId, setReport, setReports])

    const getResumePdf = async id => {
        setDownloading(true)
        setError("")
        try {
            const response = await generateResumePdf({ interviewReportId: id })
            const url = window.URL.createObjectURL(response)
            const link = document.createElement("a")
            link.href = url
            link.download = `resume_${id}.pdf`
            document.body.appendChild(link)
            link.click()
            link.remove()
            setTimeout(() => window.URL.revokeObjectURL(url), 1000)
        } catch (error) {
            const message = error.response?.data instanceof Blob
                ? await error.response.data.text().then(text => {
                    try { return JSON.parse(text).message } catch { return null }
                })
                : null
            setError(message || errorMessage(error))
        } finally {
            setDownloading(false)
        }
    }

    const deleteReport = async id => {
        setDeletingId(id)
        setError("")
        try {
            await deleteInterviewReport(id)
            setReports(current => current.filter(item => item._id !== id))
            if (report?._id === id) setReport(null)
            return true
        } catch (error) {
            setError(errorMessage(error))
            return false
        } finally {
            setDeletingId(null)
        }
    }

    useEffect(() => {
        const controller = new AbortController()
        load(controller.signal)
        return () => controller.abort()
    }, [load])

    return { loading, generating, downloading, deletingId, error, report: report?._id === interviewId ? report : null, reports, generateReport, retry: () => load(), getResumePdf, deleteReport }
}
