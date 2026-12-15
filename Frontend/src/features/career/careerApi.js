import { useEffect, useState } from 'react'
import { api } from '../../lib/api'

export function useCareerData(path) {
    const [state, setState] = useState({ data: null, error: '', loading: true })
    const [refresh, setRefresh] = useState(0)
    useEffect(() => {
        const controller = new AbortController()
        api.get('/career/' + path, { signal: controller.signal })
            .then(({ data }) => { if (!controller.signal.aborted) setState({ path, refresh, data, loading: false, error: '' }) })
            .catch(error => { if (!controller.signal.aborted) setState({ path, refresh, data: null, loading: false, error: message(error) }) })
        return () => controller.abort()
    }, [path, refresh])
    const current = state.path === path && state.refresh === refresh ? state : { data: null, loading: true, error: '' }
    return { ...current, reload: () => setRefresh(v => v + 1) }
}
function message(error) {
    const detail = error.response?.data?.message
    return detail || error.message || 'Unable to complete this request.'
}
export function useAction() {
    const [busy, setBusy] = useState(false)
    const [notice, setNotice] = useState('')
    const [error, setError] = useState('')
    async function run(work, success = '') {
        setBusy(true)
        setError('')
        setNotice('')
        try { await work(); setNotice(success) } catch (error) { setError(message(error)) }
        finally { setBusy(false) }
    }
    return { busy, notice, error, run }
}
export const careerApi = {
    get: async path => (await api.get('/career/' + path)).data,
    post: async (path, body) => (await api.post('/career/' + path, body)).data,
    put: async (path, body) => (await api.put('/career/' + path, body)).data,
    download: async (id, filename) => {
        const { data } = await api.get('/career/versions/' + id + '/pdf', { responseType: 'blob' })
        const link = document.createElement('a')
        link.href = URL.createObjectURL(data)
        link.download = filename
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    },
}
