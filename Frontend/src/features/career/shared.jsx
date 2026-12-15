export function Feedback({ action, query }) {
    return <>{(action?.error || query?.error) && <p role="alert">{action?.error || query.error} {query?.error && <button onClick={query.reload}>Retry</button>}</p>}
        {(action?.busy || action?.notice || query?.loading) && <p role="status">{action?.busy ? 'Working…' : query?.loading ? 'Loading…' : action.notice}</p>}</>
}
export function Field({ label, value, onChange, multiline, ...props }) {
    const Input = multiline ? 'textarea' : 'input'
    return <label>{label}<Input value={value} onChange={e => onChange(e.target.value)} {...props} /></label>
}
