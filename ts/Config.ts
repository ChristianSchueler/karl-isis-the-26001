// Karl-Isis the 26001 Cocktail Mixing Bot (c) 2022-2026 by Christian Schüler, christianschueler.at

import fs from 'fs';

// an AI model selectable via UI and passed to OpenRouter
export interface AIModel {
	key: string;								// short unique id for access, e.g. gpt
	name: string;								// display name, e.g. GPT-5.5
	model: string;								// OpenRouter model id, e.g. openai/gpt-5.5
	logo: string;								// logo shown on button, relative to ui folder, e.g. assets/logo-gpt.svg
	description: string;						// mini description shown with the model
}

// an ingredient (drink) connected to a pump
export interface IngredientConfig {
	name: string;								// ingredient name, e.g. vodka
	isAlcohol: boolean;							// alcoholic ingredient
	pumpNumber: number;							// pump number 1..12, see CocktailDispenser.pumpGpioMap
	flow_ml_min: number;						// fluid flow of the pump in ml per minute, MEASURE!
}

// project configuration, read from config.json. secrets (API keys, tokens) stay in .env
export interface Config {
	debug: boolean;								// print a lot of stuff to the console and log files
	ui: {
		fullscreen: boolean;					// start electron in fullscreen AND kiosk mode
		devtools: boolean;						// show devtools in Electron
		recipeDisplayDuration_ms: number;		// how long should we wait after showing the recipe
	};
	dispenser: {
		switchTimeout_ms: number;				// minimum time between switching on two pumps (inrush current)
		maxParallelPumps: number;				// maximum number of pumps running at the same time
	};
	drinkRepository: IngredientConfig[];		// ingredients and their pumps, in recipe order. mandatory
	ai: {
		model: string;							// used model for inference, e.g. gpt-4o-mini
		aiSystem: string;						// JsonResult, ListResult, PreventAlcoholicGpt, ChatGpt2024
		minQueryDuration_ms: number;			// how long should we wait at least during querying the AI
		models: AIModel[];						// selectable models, shown in this order
	};
}

// load config file, relative to current working directory
export function loadConfig(path: string = process.cwd() + '/config.json'): Config {
	return JSON.parse(fs.readFileSync(path, 'utf8')) as Config;
}
