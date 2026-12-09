// Karl-Isis the 26001 Cocktail Mixing Bot (c) 2022-2026 by Christian Schüler, christianschueler.at

import { IngredientPump } from './IngredientPump.js';
import { CocktailRecipe, ICocktailRecipe } from './CocktailRecipe.js';
import { sleep } from './sleep.js';
import { IngredientConfig } from './Config.js';

/** @class CocktailDispenser
*/
export class CocktailDispenser {
	maxDrinkSize_cl: number = 20;			    // maximum drink size in cl, i.e. a cup
	pumps: IngredientPump[];					// hlding the interface to the liquid dispenser pumps
	drinkRepository: IngredientConfig[];		// ingredients in use, in recipe order: from config.json or the default below
	// default drink repository: reference for config.json, fallback only when the constructor gets no drinkRepository (config.json requires one)
	static defaultDrinkRepository: IngredientConfig[] = [
		{ name: 'vodka', 				isAlcohol: true, 	pumpNumber: 1, flow_ml_min: 109 },
		{ name: 'gin', 					isAlcohol: true, 	pumpNumber: 2, flow_ml_min: 109 },
		{ name: 'rum', 					isAlcohol: true, 	pumpNumber: 3, flow_ml_min: 109 },
		{ name: 'blue curacao', 		isAlcohol: true, 	pumpNumber: 4, flow_ml_min: 109 },
		{ name: 'ananas juice', 		isAlcohol: false, 	pumpNumber: 5, flow_ml_min: 109 },
		{ name: 'cherry juice', 		isAlcohol: false, 	pumpNumber: 6, flow_ml_min: 109 },
		{ name: 'orange juice', 		isAlcohol: false, 	pumpNumber: 7, flow_ml_min: 109 },
		{ name: 'bitter lemon', 		isAlcohol: false, 	pumpNumber: 8, flow_ml_min: 109 },
		{ name: 'tonic water', 			isAlcohol: false, 	pumpNumber: 9, flow_ml_min: 109 },
		{ name: 'herbal lemonade', 		isAlcohol: false, 	pumpNumber: 10, flow_ml_min: 109 },
		{ name: 'bitter orange sirup', 	isAlcohol: false, 	pumpNumber: 11, flow_ml_min: 109 },
		{ name: 'soda', 				isAlcohol: false, 	pumpNumber: 12, flow_ml_min: 109 }];
	// this is the wiring between raspi and relais and pumps
	pumpGpioMap: { pumpNo: number, gpioNumber: number }[] = [
		{ pumpNo: 1, 	gpioNumber: 2 },
		{ pumpNo: 2, 	gpioNumber: 3 },
		{ pumpNo: 3, 	gpioNumber: 4 },
		{ pumpNo: 4, 	gpioNumber: 17 },
		{ pumpNo: 5, 	gpioNumber: 27 },
		{ pumpNo: 6, 	gpioNumber: 22 },
		{ pumpNo: 7, 	gpioNumber: 10 },
		{ pumpNo: 8, 	gpioNumber: 9 },
		{ pumpNo: 9, 	gpioNumber: 11 },
		{ pumpNo: 10, 	gpioNumber: 0 },
        { pumpNo: 11, 	gpioNumber: 5 },
        { pumpNo: 12, 	gpioNumber: 6 }];
	
	switchTimeout_ms: number;					// default for dispenseRecipeSafe: minimum time between switching on two pumps
	maxParallelPumps: number;					// default for dispenseRecipeSafe: maximum number of pumps running at the same time

	constructor(switchTimeout_ms: number = 0, maxParallelPumps: number = 12, drinkRepository?: IngredientConfig[]) {

		this.switchTimeout_ms = switchTimeout_ms;
		this.maxParallelPumps = maxParallelPumps;

		// drink repository from config.json (mandatory there), the default only if none given
		if (drinkRepository && drinkRepository.length > 0) {
			console.log("Using drink repository from config.json.");
			this.drinkRepository = drinkRepository;
		}
		else {
			console.log("No drink repository given, using default drink repository.");
			this.drinkRepository = CocktailDispenser.defaultDrinkRepository;
		}

		// a wrong repository pours the wrong drinks: refuse to start
		this.validateDrinkRepository(this.drinkRepository);

		this.pumps = [];
		
		for (const drink of this.drinkRepository) {
			// find pump GPIO definition, exists: checked by validateDrinkRepository
			const pumpGpio = this.pumpGpioMap.find(x => x.pumpNo === drink.pumpNumber)!;
			this.pumps.push(new IngredientPump(drink.name, drink.isAlcohol, pumpGpio.gpioNumber, drink.pumpNumber, drink.flow_ml_min));
		}
	}

	// throws if the drink repository is invalid: recipe index and pump must match exactly
	validateDrinkRepository(drinkRepository: IngredientConfig[]) {

		const errors: string[] = [];
		const usedPumps = new Set<number>();

		drinkRepository.forEach((drink, index) => {
			const where = `drinkRepository[${index}] '${drink?.name}'`;

			if (typeof drink?.name != "string" || drink.name.trim() == "") errors.push(`${where}: name missing`);
			if (typeof drink?.isAlcohol != "boolean") errors.push(`${where}: isAlcohol must be true or false`);
			if (!(typeof drink?.flow_ml_min == "number" && drink.flow_ml_min > 0)) errors.push(`${where}: flow_ml_min must be a number > 0`);

			if (!this.pumpGpioMap.some(x => x.pumpNo === drink?.pumpNumber)) errors.push(`${where}: pumpNumber ${drink?.pumpNumber} does not exist`);
			else if (usedPumps.has(drink.pumpNumber)) errors.push(`${where}: pumpNumber ${drink.pumpNumber} used twice`);
			else usedPumps.add(drink.pumpNumber);
		});

		if (errors.length > 0) {
			throw new Error("Invalid drink repository in config.json:\n  " + errors.join("\n  "));
		}
	}
	
	async dispenseRecipe(recipe: CocktailRecipe) {

		console.log(`Starting dispensing recipe '${recipe.name}'...`);
		console.log("Ingredients:", recipe.ingredients.join(" "));
		console.log("Drink size:", recipe.size());

		let pumps: IngredientPump[] = [];
        let amounts: number[] = [];

        // collect all necessary pumps
        for (let index=0; index<this.pumps.length; index++) {
            let amount = recipe.ingredients[index];
            if (amount > 0) { 
				let pump = this.pumps[index];
                pumps.push(pump);
                amounts.push(amount);

				//await pump.dispense(amount);
            }
        }

		// complicated! help: https://stackoverflow.com/questions/40140149/use-async-await-with-array-map
		await Promise.all(pumps.map(async (pump, index) => { 
			await pump.dispense(amounts[index]);
		}));

		console.log(`Recipe '${recipe.name}' dispensed.`);
	}

	// like dispenseRecipe, but protects the power supply from inrush currents:
	// - at most maxParallelPumps pumps run at the same time
	// - between switching on two pumps there are at least switchTimeout_ms (switching off is not limited)
	// longest pump first: it runs while the short ones take turns, so the drink is done sooner
	async dispenseRecipeSafe(recipe: CocktailRecipe, switchTimeout_ms: number = this.switchTimeout_ms, maxParallelPumps: number = this.maxParallelPumps) {

		console.log(`Starting safe dispensing recipe '${recipe.name}' (switch timeout ${switchTimeout_ms} ms, max ${maxParallelPumps} pumps in parallel)...`);
		console.log("Ingredients:", recipe.ingredients.join(" "));
		console.log("Drink size:", recipe.size());

		// job queue: all necessary pumps, longest running time (amount / flow of the pump) first
		const queue: { pump: IngredientPump, amount: number, duration_ms: number }[] = [];
		for (let index = 0; index < this.pumps.length; index++) {
			const amount = recipe.ingredients[index];
			if (amount > 0) queue.push({ pump: this.pumps[index], amount: amount, duration_ms: this.pumps[index].duration_ms(amount) });
		}
		queue.sort((a, b) => b.duration_ms - a.duration_ms);

		const workerCount = Math.min(Math.max(1, Math.floor(maxParallelPumps)), queue.length);
		const startTime = Date.now();
		let nextSwitchOnAt = startTime;		// earliest time the next pump may be switched on
		let aborted = false;				// set on error: workers stop taking new jobs

		const elapsed = () => ((Date.now() - startTime) / 1000).toFixed(1) + " s";

		// a worker takes jobs from the queue until it's empty, so never more than workerCount pumps run
		const worker = async () => {
			while (!aborted && queue.length > 0) {
				const job = queue.shift()!;

				// reserve a switch-on time slot. no await in between, so no two workers get the same slot
				const switchOnAt = Math.max(Date.now(), nextSwitchOnAt);
				nextSwitchOnAt = switchOnAt + switchTimeout_ms;
				await sleep(switchOnAt - Date.now());
				if (aborted) return;

				console.log(`[${elapsed()}] switching on ${job.pump.name} (${job.amount} cl)`);
				await job.pump.dispense(job.amount);		// duration counts from actual switch-on
				console.log(`[${elapsed()}] ${job.pump.name} switched off`);
			}
		};

		try {
			await Promise.all(Array.from({ length: workerCount }, () => worker()));
		}
		catch (err) {
			// safety: never leave a pump running after an error
			aborted = true;
			console.log(`Error during safe dispensing recipe '${recipe.name}': ${err}. Stopping all pumps.`);
			for (const pump of this.pumps) {
				try { await pump.stop(); } catch (stopErr) { console.log(`Could not stop pump ${pump.name}: ${stopErr}`); }
			}
			throw err;
		}

		console.log(`Recipe '${recipe.name}' dispensed in ${elapsed()}.`);
	}

	// return a list of all ingredients available
	getIngredientList(): string[] {

		const result: string[] = [];

		for (let drink of this.drinkRepository) {
			result.push(drink.name);
		}

		return result;
	}

	// testing proper function
	// dispenses 10 x 20 ml = 0,2 l
	async test() {
		
		for (let index in this.pumps) {
			await this.pumps[index].dispense(20);
		}
		
		return;
	}
	
	async fillOnStart() {
		for (let index in this.pumps) {
			await this.pumps[index].dispense(10);
		}
	}

	async cleanSerial(amount: number = 10) {
		for (let index in this.pumps) {
			await this.pumps[index].dispense(amount);
		}
	}

	async cleanParallel(amount: number = 10) {
		// complicated! help: https://stackoverflow.com/questions/40140149/use-async-await-with-array-map
		await Promise.all(this.pumps.map(async (pump, index) => {  
			await pump.dispense(amount);
		}));
	}
	
	// dispense from pump <id> this given amount
	async dispensePump(id: number, amount: number) {
		await this.pumps[id].dispense(amount);
	}

	// return internal pump objects
	getPump(id: number): IngredientPump {
		return this.pumps[id];
	}

	// return internal pump objects
	togglePump(id: number) {
		if (id < 0 || id >= this.pumps.length) return;

		const p = this.pumps[id];
		if (p.isDispensing) p.stop();
		else p.start();
	}
}
