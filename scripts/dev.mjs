import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
if (!existsSync(path.join(root, 'Backend/.env'))) {
    console.error('Create Backend/.env from Backend/.env.example and fill in your configuration.')
    process.exit(1)
}
for (const folder of ['Backend', 'Frontend']) {
    if (!existsSync(path.join(root, folder, 'node_modules'))) {
        console.error(`Install dependencies first: npm --prefix ${folder} ci`)
        process.exit(1)
    }
}

const children = [
    spawn(process.execPath, ['server.js'], { cwd: path.join(root, 'Backend'), stdio: 'inherit', windowsHide: true }),
    spawn(process.execPath, ['node_modules/vite/bin/vite.js'], { cwd: path.join(root, 'Frontend'), stdio: 'inherit', windowsHide: true }),
]
let stopping = false
function stop(code = 0) {
    if (stopping) return
    stopping = true
    for (const child of children) if (child.exitCode === null) child.kill()
    process.exitCode = code
}
for (const child of children) {
    child.on('error', error => { console.error(`Unable to start project: ${error.message}`); stop(1) })
    child.on('exit', code => { if (!stopping) stop(code || 1) })
}
process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
