const { createHash } = require('node:crypto')
const { Version } = require('./data')

async function storeVersion(values) {
    try { return await Version.create(values) } catch (error) {
        if (error.code !== 11000) throw error
        return Version.findOne({ user: values.user, hash: values.hash })
    }
}
function storeOriginal(user, file, text, role = '', company = '') {
    return storeVersion({
        user, kind: 'Original', filename: file.originalname, pdf: file.buffer, text, role, company,
        hash: createHash('sha256').update(file.buffer).update(JSON.stringify([role, company])).digest('hex'),
        changes: 'Original upload',
    })
}
module.exports = { storeVersion, storeOriginal }
