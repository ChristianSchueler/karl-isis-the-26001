// Karl-Isis the 26001 Cocktail Mixing Bot (c) 2022-2026 by Christian Schüler, christianschueler.at

// async sleep
// usage: await sleep(duration_ms);
export function sleep(duration_ms: number) {
	return new Promise(resolve => setTimeout(resolve, duration_ms));
}
