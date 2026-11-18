import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'

const app = express()
const port = Number(process.env.PORT ?? 3000)

app.use(express.json())

app.get('/api/health', (_request, response) => {
	response.json({ status: 'ok' })
})

// In Produktion liefert dieser Server auch das gebaute Frontend aus.
const currentDir = path.dirname(fileURLToPath(import.meta.url))
const clientDist = path.resolve(currentDir, '../../client/dist')

if (existsSync(clientDist)) {
	app.use(express.static(clientDist))
	app.get('/{*splat}', (_request, response) => {
		response.sendFile(path.join(clientDist, 'index.html'))
	})
}

app.listen(port, () => {
	console.log(`Server läuft auf http://localhost:${port}`)
})
