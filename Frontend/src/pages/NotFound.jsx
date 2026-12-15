import { Link } from "react-router"

export default function NotFound() {
    return <main className="info-page"><h1>Page not found</h1><p>This link does not point to a Resumate page.</p><Link to="/">Go to resume tailoring</Link></main>
}
