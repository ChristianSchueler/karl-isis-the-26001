// Karl-Isis the 26001 Cocktail Mixing Bot (c) 2022-2026 by Christian Schüler, christianschueler.at
// Upgrade to Karl-Isis the 25001 from 2022-2024

// References
// - Author: https://christianschueler.at/
// - GitHub Repo: https://github.com/ChristianSchueler/karl-isis-the-26001
// -- based on: https://github.com/ChristianSchueler/karl-isis-the-25001
// - Project description: https://christianschueler.at/technologie/karl-isis-der-250100-ki-cocktail-bot/

import fs from 'fs';
import util from 'util';
import * as readline from 'readline';
import pkg from 'electron';
const { app, BrowserWindow } = pkg;
//import { app, BrowserWindow } from "electron";

import { KarlIsisServer } from "./KarlIsisServer.js";
import * as OpenRouterCocktailBot from './OpenRouterCocktailBot.js';
import { CocktailDispenser } from './CocktailDispenser.js';
import { CocktailRecipe } from './CocktailRecipe.js';
import { sleep } from './sleep.js';
import { loadConfig, AIModel } from './Config.js';

// make debug a global variable
declare global {
	var debug: boolean;
}

// remember console for later use
const log_stdout = process.stdout;

// overload console.log
console.log = function(...d) {

	let today: Date = new Date();

	let output = util.format(...d) + '\n';

	let timeString = (today.getHours()+1).toString().padStart(2, '0') + ':' + today.getMinutes().toString().padStart(2, '0') + ':' + today.getSeconds().toString().padStart(2, '0') + "." + today.getMilliseconds().toString().padStart(3, '0');
	let dateString = today.getFullYear().toString() + '-' + (today.getMonth()+1).toString().padStart(2, '0') + '-' + today.getDate().toString().padStart(2, '0');

	// TODO: uh-oh crashes when logs folder does not exist
  	fs.appendFileSync(process.cwd() + '/logs/console-' + dateString + '.log', timeString + " - " + output);
	log_stdout.write(output);
};

//if (process.env.NODE_ENV === 'production') {
// 	//const pluginName = await import('../js/plugin_name.js');
//}

// return true when we are running inside Electron (instead of NodeJS)
function isElectron() {
    // Renderer process
    if (typeof window !== 'undefined' && typeof window.process === 'object' && window.process.type === 'renderer') {
        return true;
    }

    // Main process
    if (typeof process !== 'undefined' && typeof process.versions === 'object' && !!process.versions.electron) {
        return true;
    }

    // Detect the user agent when the `nodeIntegration` option is set to true
    if (typeof navigator === 'object' && typeof navigator.userAgent === 'string' && navigator.userAgent.indexOf('Electron') >= 0) {
        return true;
    }

    return false;
}

// true while a cocktail is being created and dispensed, prevents starting a second one at the same time
let busy = false;

// let the selected AI model invent and dispense your cocktail
async function AICocktail(server: KarlIsisServer, cocktailDispenser: CocktailDispenser, bot: OpenRouterCocktailBot.OpenRouterCocktailBot, model: string, strength: OpenRouterCocktailBot.AlcoholStrength, recipeDisplayDuration_ms: number, aiQueryDuration_ms: number) {

	if (busy) {
		console.log("Busy, ignoring AI cocktail request.");
		return;
	}
	busy = true;

	try {
		// used for storing the current recipe
		let recipe: CocktailRecipe;

		// move to AI waiting screen
		server.showScreen("screen3");

		const result = [await sleep(aiQueryDuration_ms), await bot.pourMeADrink(model, strength)];
		recipe = result[1] as CocktailRecipe;

		console.log(recipe.toString(cocktailDispenser));

		// AI failed (request error or invalid recipe): show the random screen and pour a random cocktail instead
		if (!recipe.isValid()) {
			console.log("error, AI request failed or invalid recipe, maybe wrong formatting by the AI model. I'll get you a random cocktail, respecting alcohol strength");
			server.showScreen("screen3a");
			recipe = CocktailRecipe.randomRecipe(cocktailDispenser.drinkRepository, strength);
			await sleep(aiQueryDuration_ms);		// give some time to read the random screen
		}

		// send recipe to UI
		console.log("sending recipe to ui...");
		server.setRecipe(recipe, CocktailRecipe.ingredientNamesList(cocktailDispenser));

		// move to dispensing screen
		server.showScreen("screen4");

		// et voilà
		await cocktailDispenser.dispenseRecipeSafe(recipe); 

		// move to enjoy screen
		server.showScreen("screen5");

		console.log('Dispensing finished.');
		
		// keep message with recipe visible for a configurable time (config.json: ui.recipeDisplayDuration_ms)
		await sleep(recipeDisplayDuration_ms);

		// back to start screen, clear model and strength selection
		server.resetSelection();
		server.showScreen("screen1"); 
	}
	finally {
		busy = false;		// always release, also after errors
	}
}

// random cocktail
async function RandomCocktail(alcohol: boolean, server: KarlIsisServer, cocktailDispenser: CocktailDispenser, bot: OpenRouterCocktailBot.OpenRouterCocktailBot, recipeDisplayDuration_ms: number, aiQueryDuration_ms: number) {

	if (busy) {
		console.log("Busy, ignoring random cocktail request.");
		return;
	}
	busy = true;

	try {
		// used for storing the current recipe
		let recipe: CocktailRecipe;

		// move to random cocktail waiting screen
		server.showScreen("screen3a");

		const result = [await sleep(aiQueryDuration_ms), await CocktailRecipe.randomRecipe(cocktailDispenser.drinkRepository, alcohol ? "regular" : "none")];		// with or without alcohol
		recipe = result[1] as CocktailRecipe;

		console.log(recipe.toString(cocktailDispenser));

		// send recipe to UI
		console.log("sending recipe to ui...");
		server.setRecipe(recipe, CocktailRecipe.ingredientNamesList(cocktailDispenser));

		// move to dispensing screen
		server.showScreen("screen4");

		// et voilà
		await cocktailDispenser.dispenseRecipeSafe(recipe);

		// move to enjoy screen
		server.showScreen("screen5");

		console.log('Dispensing finished.');
		
		// keep message with recipe visible for a configurable time (config.json: ui.recipeDisplayDuration_ms)
		await sleep(recipeDisplayDuration_ms);

		// back to start screen, clear model and strength selection
		server.resetSelection();
		server.showScreen("screen1"); 
	}
	finally {
		busy = false;		// always release, also after errors
	}
}

// main entry point
async function main() {

	// create logs directory if not already existing
	let logDir = process.cwd() + '/logs/';
	if (!fs.existsSync(logDir)){
    	fs.mkdirSync(logDir);
	}
	
	console.log("Karl-Isis the 26001 (c) 2022 - 2026 by Christian Schüler. Welcome.");
	console.log("Press Ctrl-C to exit.");

	process.loadEnvFile();	// move ENV variables from .env into NodeJS environment (secrets only). fails if .env is missing

	const config = loadConfig();	// all other settings come from config.json

	global.debug = config.debug;

	// gracefully stop if OpenRouter API key not provided and help developer fix it
	if (process.env.OPENROUTER_API_KEY == undefined) {
		console.log("OpenRouter API key not defined. Please set OPENROUTER_API_KEY in .env file. Exiting.");
		process.exit(1);
	}

	// get settings from config.json
	let fullscreen = config.ui.fullscreen;
	let aiModel = config.ai.model;
	let devtools = config.ui.devtools;
	let recipeDisplayDuration_ms: number = config.ui.recipeDisplayDuration_ms;
	let aiSystem: OpenRouterCocktailBot.AISystem = (<any>OpenRouterCocktailBot.AISystem)[config.ai.aiSystem];
	let aiQueryDuration_ms = config.ai.minQueryDuration_ms;

	console.log("Options from config.json:");
	console.log("fullscreen:", fullscreen);
	console.log("aiModel:", aiModel);
	console.log("devtools:", devtools);
	console.log("recipeDisplayDuration_ms:", recipeDisplayDuration_ms);
	console.log("aiSystem:", OpenRouterCocktailBot.AISystem[aiSystem]);
	console.log("aiQueryDuration_ms", aiQueryDuration_ms);
	console.log("dispenser.switchTimeout_ms:", config.dispenser.switchTimeout_ms);
	console.log("dispenser.maxParallelPumps:", config.dispenser.maxParallelPumps);

	// set up dispenser hardware (before the server, UI events need it)
	let cocktailDispenser = new CocktailDispenser(config.dispenser.switchTimeout_ms, config.dispenser.maxParallelPumps, config.drinkRepository);
 
	// set up OpenRouter cocktail recipe generator
	let bot = new OpenRouterCocktailBot.OpenRouterCocktailBot("alcohol", cocktailDispenser.drinkRepository, aiSystem, { 
		apiKey: process.env.OPENROUTER_API_KEY
	});

	// create the server, hosting the html app
	let server = new KarlIsisServer(config.ai.models);

	let selectedModel: AIModel | undefined = undefined;			// AI model selected in UI, models come from config.json
	let selectedStrength: OpenRouterCocktailBot.AlcoholStrength | undefined = undefined;		// alcohol strength selected in UI, no alc, regular, strong

	// AI model selected in UI: remember it and move on to alcohol strength selection
	server.onModelSelected = (modelKey: string) => {
		selectedModel = config.ai.models.find((m) => m.key == modelKey);

		if (!selectedModel) {
			console.log("Unknown AI model selected:", modelKey);
			return;
		}

		console.log("AI model selected:", selectedModel.name, selectedModel.model);
		server.setSelectedModel(selectedModel);
		server.showScreen("screen2");
	};

	// alcohol strength selected in UI: let the selected AI model invent and dispense the cocktail (screen3 and following)
	server.onStrengthSelected = (strength: string) => {

		if (!OpenRouterCocktailBot.alcoholStrengths.includes(strength as OpenRouterCocktailBot.AlcoholStrength)) {
			console.log("Unknown alcohol strength selected:", strength);
			return;
		}

		if (!selectedModel) {
			console.log("No AI model selected, back to AI model selection.");
			server.showScreen("screen1");
			return;
		}

		selectedStrength = strength as OpenRouterCocktailBot.AlcoholStrength;
		console.log("Alcohol strength selected:", selectedStrength);

		// don't await: socket event handler, AICocktail runs on its own and is protected by busy flag
		AICocktail(server, cocktailDispenser, bot, selectedModel.model, selectedStrength, recipeDisplayDuration_ms, aiQueryDuration_ms);

		// selection is consumed, next run starts from scratch
		selectedModel = undefined;
		selectedStrength = undefined;
	};

	// back button in UI: currently only on screen2, back to AI model selection
	server.onBack = () => {
		console.log("Back to AI model selection.");
		server.showScreen("screen1");
	};

	// start web server
	await server.start();

	console.log("f1...f12 start/stop dispensing");
	console.log("a        AI cocktail");
	console.log("r        (r)andom cocktail");
	console.log("n        random (n)icolas non-alcoholic cocktail");
	console.log("Ctrl-c   quit");

	// ***** main loop starts here
	
	// set up keyboard debug and maintenace controls

	readline.emitKeypressEvents(process.stdin);
	if (process.stdin.setRawMode != undefined) process.stdin.setRawMode(true);

	process.stdin.on('keypress', async (key, data) => {
		// check for abort Ctrl-C
		if (data.ctrl && data.name === 'c') {
			console.log("Exiting Karl-Isis the 26001. Have a nice day, bye-bye.");
			process.exit();
		}
		
		if (global.debug) console.log('key pressed:', data.name);

		switch (data.name) {
			case "f1": cocktailDispenser.togglePump(0); break;
			case "f2": cocktailDispenser.togglePump(1); break;
			case "f3": cocktailDispenser.togglePump(2); break;
			case "f4": cocktailDispenser.togglePump(3); break;
			case "f5": cocktailDispenser.togglePump(4); break;
			case "f6": cocktailDispenser.togglePump(5); break;
			case "f7": cocktailDispenser.togglePump(6); break;
			case "f8": cocktailDispenser.togglePump(7); break;
			case "f9": cocktailDispenser.togglePump(8); break;
			case "0":	// additionally use 0, since Linux Desktop interprets F10 internally
			case "f10": cocktailDispenser.togglePump(9); break;
			case "f11": cocktailDispenser.togglePump(10); break;
			case "f12": cocktailDispenser.togglePump(11); break;

			case "a":		// AI cocktail
				await AICocktail(server, cocktailDispenser, bot, aiModel, "regular", recipeDisplayDuration_ms, aiQueryDuration_ms);	// keyboard: always regular
			break;
	
			case "r":		// random with alcohol
				await RandomCocktail(true, server, cocktailDispenser, bot, recipeDisplayDuration_ms, aiQueryDuration_ms);
			break;

			case "n":		// Nicolas alcohol-free random cocktails
				await RandomCocktail(false, server, cocktailDispenser, bot, recipeDisplayDuration_ms, aiQueryDuration_ms);
			break;
		}
	});

	// start electron app (i.e. window) only when using electron
	if (isElectron()) {
		
		// Quit when all windows are closed.
		app.on('window-all-closed', () => {
			// On macOS it is common for applications and their menu bar
			// to stay active until the user quits explicitly with Cmd + Q
			if (process.platform !== 'darwin') {
				app.quit()
			}
		})

		await app.whenReady();		// wait until electron window is open

		var mainWindow: Electron.BrowserWindow = new BrowserWindow({
			title: "Karl-Isis the 26001",
			show: false,
			fullscreen: fullscreen,
			kiosk: fullscreen,
			autoHideMenuBar: true
		});
		
		/*mainWindow.webContents.on("crashed", (e) => {
			app.relaunch();
			app.quit();
		});*/

		// function handleKeyPress (event) {
		// 	// You can put code here to handle the keypress.
		// 	// document.getElementById('last-keypress').innerText = event.key
		// 	console.log(`You pressed ${event.key}`)
		//   }
		   
		// mainWindow.webContents.addListener("input-event", (e) => {
		// 	console.log(e);
		// });

		//mainWindow.maximize();
		
		if (devtools) mainWindow.webContents.openDevTools();

		console.log("opening URL: http://localhost:5000");
		
		mainWindow.loadURL("http://localhost:5000");
		mainWindow.show();
	}
}

// execute main function in async way and recover from error. main entry point.
(async () => {
	let running = true;

    while (running) {
		try {
			await main();
			//console.log("Exiting Karl-Isis the 25001. Have a nice day, bye-bye.");
			running = false;
		} catch (e) {
			console.error("error in main:", e);
			if (global.debug) running = false;		// if not in production mode, terminate immediately after first error. otherwise, continue into endless loop
			
			// by default -> restart using a loop in case of error to keep it running
		}
	}
})();
