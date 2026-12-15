import { api } from "../../../lib/api"


/**
 * @description Service to generate interview report based on user self description, resume and job description.
 */
export const generateInterviewReport = async ({ jobDescription, selfDescription, resumeFile, useProfile, saveOriginal, company }) => {

    const formData = new FormData()
    formData.append("jobDescription", jobDescription)
    formData.append("selfDescription", selfDescription)
    if (useProfile) formData.append("useProfile", "true")
    if (company) formData.append("company", company)
    if (resumeFile && saveOriginal) formData.append("saveOriginal", "true")
    if (resumeFile) formData.append("resume", resumeFile)

    const response = await api.post("/interview/", formData)

    return response.data

}


/**
 * @description Service to get interview report by interviewId.
 */
export const getInterviewReportById = async (interviewId, signal) => {
    const response = await api.get(`/interview/report/${interviewId}`, { signal })

    return response.data
}


/**
 * @description Service to get all interview reports of logged in user.
 */
export const getAllInterviewReports = async (signal) => {
    const response = await api.get("/interview/", { signal })

    return response.data
}

export const deleteInterviewReport = async interviewId => {
    return (await api.delete(`/interview/report/${interviewId}`)).data
}


/**
 * @description Service to generate resume pdf based on user self description, resume content and job description.
 */
export const generateResumePdf = async ({ interviewReportId }) => {
    const response = await api.post(`/interview/resume/pdf/${interviewReportId}`, { saveVersion: true }, {
        responseType: "blob"
    })

    return response.data
}
