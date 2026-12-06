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
import { CocktailButtons } from './CocktailButtons.js';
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

// let ChatGPT invent and dispense your cocktail
async function AICocktail(buttons: CocktailButtons, server: KarlIsisServer, cocktailDispenser: CocktailDispenser, bot: OpenRouterCocktailBot.OpenRouterCocktailBot, model: string, recipeDisplayDuration_ms: number, openAiQueryDuration_ms: number) {
	
	// used for storing the current recipe
	let recipe: CocktailRecipe;

	buttons.enabled = false;		// disable buttons again to prevent pressing again

	// move to ChatGPT waiting screen
	server.showScreen("screen3");

	await buttons.ledsOff();		// turn off the lights
	buttons.ledBlinkContinuous(1, 100);		// dont await...
	buttons.ledBlinkContinuous(2, 100);

	const result = [await sleep(openAiQueryDuration_ms), await bot.pourMeADrink(model)];
	recipe = result[1] as CocktailRecipe;

	console.log(recipe.toString(cocktailDispenser));
	if (!recipe.isValid()) {
		console.log("error, invalid recipe, maybe wrong formatting by GPT. I'll get you a random alcoholic cocktail");
		recipe = CocktailRecipe.randomRecipe(true, 2, 4);
	}

	// send recipe to UI
	console.log("sending recipe to ui...");
	server.setRecipe(recipe, CocktailRecipe.ingredientNamesList(cocktailDispenser));

	// move to dispensing screen
	server.showScreen("screen4");

	// et voilà
	await cocktailDispenser.dispenseRecipe(recipe); 

	await buttons.ledBlinkStopContinuous(1);
	await buttons.ledBlinkStopContinuous(2);
	await buttons.ledsOff();

	// move to enjoy screen
	server.showScreen("screen5");

	console.log('Dispensing finished.');
	
	// keep message with recipe for 20 s visible in case of UI. otherwise it's all the time visible on console
	if (isElectron()) await sleep(recipeDisplayDuration_ms);

	// back to start screen
	server.showScreen("screen1"); 

	await sleep(500);
	await buttons.ledOn(1);
	await buttons.ledOn(2);

	// important, do this after the leds and motors have all (!) stopped. otherwise we might trigger false presses.
	buttons.enabled = true;
}

// random cocktail
async function RandomCocktail(alcohol: boolean, buttons: CocktailButtons, server: KarlIsisServer, cocktailDispenser: CocktailDispenser, bot: OpenRouterCocktailBot.OpenRouterCocktailBot, recipeDisplayDuration_ms: number, openAiQueryDuration_ms: number) {

	// used for storing the current recipe
	let recipe: CocktailRecipe;

	buttons.enabled = false;		// disable buttons again to prevent pressing again

	// move to random cocktail waiting screen
	server.showScreen("screen3a");

	await buttons.ledsOff();		// turn off the lights
	buttons.ledBlinkContinuous(1, 100);		// dont await...
	buttons.ledBlinkContinuous(2, 100);

	const result = [await sleep(openAiQueryDuration_ms), await CocktailRecipe.randomRecipe(alcohol)];		// with or without alcohol
	recipe = result[1] as CocktailRecipe;

	console.log(recipe.toString(cocktailDispenser));

	// send recipe to UI
	console.log("sending recipe to ui...");
	server.setRecipe(recipe, CocktailRecipe.ingredientNamesList(cocktailDispenser));

	// move to dispensing screen
	server.showScreen("screen4");

	// et voilà
	await cocktailDispenser.dispenseRecipe(recipe);

	await buttons.ledBlinkStopContinuous(1);
	await buttons.ledBlinkStopContinuous(2);
	await buttons.ledsOff();

	// move to enjoy screen
	server.showScreen("screen5");

	console.log('Dispensing finished.');
	
	// keep message with recipe for 20 s visible in case of UI. otherwise it's all the time visible on console
	if (isElectron()) await sleep(recipeDisplayDuration_ms);

	// back to start screen
	server.showScreen("screen1"); 

	await sleep(500);
	await buttons.ledOn(1);
	await buttons.ledOn(2);

	buttons.enabled = true;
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
	let buttonMinHoldDuration_ms = Number(process.env.BUTTON_MIN_HOLD_DURATION_MS) ?? 100;
	let openAiModel = config.ai.model;
	let devtools = config.ui.devtools;
	let recipeDisplayDuration_ms: number = config.ui.recipeDisplayDuration_ms;
	let aiSystem: OpenRouterCocktailBot.AISystem = (<any>OpenRouterCocktailBot.AISystem)[config.ai.aiSystem];
	let openAiQueryDuration_ms = config.ai.minQueryDuration_ms;

	console.log("Options from config.json:");
	console.log("fullscreen:", fullscreen);
	console.log("buttonMinHoldDuration_ms:", buttonMinHoldDuration_ms);
	console.log("openAiModel:", openAiModel);
	console.log("devtools:", devtools);
	console.log("recipeDisplayDuration_ms:", recipeDisplayDuration_ms);
	console.log("aiSystem:", OpenRouterCocktailBot.AISystem[aiSystem]);
	console.log("openAiQueryDuration_ms", openAiQueryDuration_ms);

	// set up hardware buttons and LEDs
	let buttons = new CocktailButtons(5, 6, 7, 8, buttonMinHoldDuration_ms);
	buttons.enabled = false;		// disable buttons first

	// create the server, hosting the html app
	let server = new KarlIsisServer(config.ai.models);

	// AI model selected in UI: remember it and move on to alcohol strength selection
	let selectedModel: AIModel | undefined = undefined;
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

	// alcohol strength selected in UI: remember it and move on to screen3
	// TODO: start AI cocktail with selected model and strength
	let selectedStrength: string | undefined = undefined;
	server.onStrengthSelected = (strength: string) => {

		if (!["none", "regular", "strong"].includes(strength)) {
			console.log("Unknown alcohol strength selected:", strength);
			return;
		}

		selectedStrength = strength;
		console.log("Alcohol strength selected:", selectedStrength);
		server.showScreen("screen3");
	};

	// back button in UI: currently only on screen2, back to AI model selection
	server.onBack = () => {
		console.log("Back to AI model selection.");
		server.showScreen("screen1");
	};
	await server.start();
	// TODO: problem here, socket might not already connected!
	// hint: when server has started, socket get's connected and moves automatically to "screen1"

	await buttons.ledsOff();		// turn off the lights
	await buttons.ledOn(1);
	await buttons.ledOn(2);

	// set up dispenser hardware
	let cocktailDispenser = new CocktailDispenser();
	const ingredients = cocktailDispenser.getIngredientList();
 
	// set up OpenRouter cocktail recipe generator
	let bot = new OpenRouterCocktailBot.OpenRouterCocktailBot("alcohol", ingredients, aiSystem, { 
		apiKey: process.env.OPENROUTER_API_KEY
	});

	// AI cocktail
	buttons.onButton1 = async () => {
		
		await AICocktail(buttons, server, cocktailDispenser, bot, openAiModel, recipeDisplayDuration_ms, openAiQueryDuration_ms);
	};

	// non-alcoholic cocktail
	buttons.onButton2 = async () => {
		
		await RandomCocktail(false, buttons, server, cocktailDispenser, bot, recipeDisplayDuration_ms, openAiQueryDuration_ms);
	};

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
				await AICocktail(buttons, server, cocktailDispenser, bot, openAiModel, recipeDisplayDuration_ms, openAiQueryDuration_ms);
			break;
	
			case "r":		// random with alcohol
				await RandomCocktail(true, buttons, server, cocktailDispenser, bot, recipeDisplayDuration_ms, openAiQueryDuration_ms);
			break;

			case "n":		// Nicolas alcohol-free random cocktails
				await RandomCocktail(false, buttons, server, cocktailDispenser, bot, recipeDisplayDuration_ms, openAiQueryDuration_ms);
			break;
		}
	});

	// GO: enable buttons
	buttons.enabled = true;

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
