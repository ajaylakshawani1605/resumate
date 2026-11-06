import { getAllInterviewReports, generateInterviewReport, getInterviewReportById, generateResumePdf } from "../services/interview.api"
import { useCallback, useContext, useEffect } from "react"
import { InterviewContext } from "../interview.state"
import { useParams } from "react-router"

const errorMessage = error => error.response?.data?.message || "Unable to complete the request. Please try again."

export const useInterview = () => {
    const context = useContext(InterviewContext)
    const { interviewId } = useParams()
    if (!context) throw new Error("useInterview must be used within an InterviewProvider")
    const { loading, setLoading, report, setReport, reports, setReports, error, setError } = context

    const generateReport = async ({ jobDescription, selfDescription, resumeFile }) => {
        setLoading(true)
        setError("")
        try {
            const response = await generateInterviewReport({ jobDescription, selfDescription, resumeFile })
            setReport(response.interviewReport)
            return response.interviewReport
        } catch (error) {
            setError(errorMessage(error))
            return null
        } finally {
            setLoading(false)
        }
    }

    const getReportById = useCallback(async (id) => {
        setLoading(true)
        setError("")
        setReport(null)
        try {
            const response = await getInterviewReportById(id)
            setReport(response.interviewReport)
        } catch (error) {
            setError(errorMessage(error))
        } finally {
            setLoading(false)
        }
    }, [setLoading, setError, setReport])

    const getReports = useCallback(async () => {
        setLoading(true)
        setError("")
        try {
            const response = await getAllInterviewReports()
            setReports(response.interviewReports)
        } catch (error) {
            setReports([])
            setError(errorMessage(error))
        } finally {
            setLoading(false)
        }
    }, [setLoading, setError, setReports])

    const getResumePdf = async (interviewReportId) => {
        setLoading(true)
        setError("")
        try {
            const response = await generateResumePdf({ interviewReportId })
            const url = window.URL.createObjectURL(new Blob([response], { type: "application/pdf" }))
            const link = document.createElement("a")
            link.href = url
            link.download = `resume_${interviewReportId}.pdf`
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
            setLoading(false)
        }
    }

    useEffect(() => {
        if (interviewId) getReportById(interviewId)
        else getReports()
    }, [interviewId, getReportById, getReports])

    return { loading, error, report, reports, generateReport, getReportById, getReports, getResumePdf }
}
