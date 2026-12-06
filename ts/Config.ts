// Karl-Isis the 26001 Cocktail Mixing Bot (c) 2022-2026 by Christian Schüler, christianschueler.at

import fs from 'fs';

// project configuration, read from config.json. secrets (API keys, tokens) stay in .env
export interface Config {
	debug: boolean;								// print a lot of stuff to the console and log files
	ui: {
		fullscreen: boolean;					// start electron in fullscreen AND kiosk mode
		devtools: boolean;						// show devtools in Electron
		recipeDisplayDuration_ms: number;		// how long should we wait after showing the recipe
	};
	ai: {
		model: string;							// used model for inference, e.g. gpt-4o-mini
		aiSystem: string;						// JsonResult, ListResult, PreventAlcoholicGpt, ChatGpt2024
		minQueryDuration_ms: number;			// how long should we wait at least during querying the AI
	};
}

// load config file, relative to current working directory
export function loadConfig(path: string = process.cwd() + '/config.json'): Config {
	return JSON.parse(fs.readFileSync(path, 'utf8')) as Config;
}
