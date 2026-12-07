/**
 * Startet eine asynchrone Aufgabe, ohne auf sie zu warten (z. B. aus Timern oder watch-Callbacks).
 * Ersetzt `void promise`: Ein Fehler geht nicht als „unhandled rejection“ verloren, sondern landet in der Konsole.
 */
export function runInBackground (task: Promise<unknown>): void {
	task.catch((error: unknown) => {
		console.error(error)
	})
}
