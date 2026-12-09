// Karl-Isis the 26001 Cocktail Mixing Bot (c) 2022-2026 by Christian Schüler, christianschueler.at

import { CocktailDispenser } from "./CocktailDispenser.js";
import type { IngredientConfig } from "./Config.js";		// type only: the UI imports this file, Config.ts uses fs
import type { AlcoholStrength } from "./OpenRouterCocktailBot.js";	// type only: avoid circular import

export interface ICocktailRecipe {
    ingredients: number[];      // a list of amounts of all ingredients in cl, ordered (!)
    name: string;               // cocktail name
}

// compute a random integer number between min and max, including min and max
function getRandomIntInclusive(min: number, max: number) {
    min = Math.ceil(min);
    max = Math.floor(max);
    return Math.floor(Math.random() * (max - min + 1) + min); 	// The maximum is inclusive and the minimum is inclusive
}

export class CocktailRecipe implements ICocktailRecipe {
    ingredients: number[] = [];      // a list of amounts of all ingredients in cl, ordered (!)
    name: string = "";

    constructor(ingredients: number[], name: string) {
        this.ingredients = [...ingredients];    // create a copy of the array
        this.name = name;
    }

    size(): number {
        let drinkSize = 0;
        for (const amount of this.ingredients) drinkSize += amount;
        return drinkSize;
    }

    // make the recipe fit the drink repository: exactly count amounts, one per pump (e.g. after an AI reply).
    // pads missing amounts with 0, cuts extra ones, sets anything that is not a usable amount (NaN, negative, not a number) to 0
    fit(count: number) {
        const original = this.ingredients;
        const fitted: number[] = [];
        for (let i = 0; i < count; i++) {
            const amount = Number(original[i]);
            fitted.push(Number.isFinite(amount) && amount > 0 ? amount : 0);
        }
        if (original.length != count) console.log(`Recipe '${this.name}' has ${original.length} amounts, expected ${count}. Fitted to:`, fitted);
        this.ingredients = fitted;
    }

    // change the recipe, such that it contains at least min amount and at max max amount cl
    normalize(minAmount: number, maxAmount: number) {
        console.log("Normalizing drink...");

        const drinkSize = this.size();

        // enlarge
        if (drinkSize < minAmount) {
            let scaleFactor = minAmount/drinkSize;
            for (const index in this.ingredients) this.ingredients[index] *= scaleFactor;
            console.log("Drink enlarged to", scaleFactor);
        }

        // shrink
        if (drinkSize > maxAmount) {
            let scaleFactor = maxAmount/drinkSize;
            for (const index in this.ingredients) this.ingredients[index] *= scaleFactor;
            console.log("Drink shrunken to", scaleFactor);
        }

        console.log("Drink normalized");
    }

    // return a random recipe, built from the given drink repository (order = recipe order)
    // strength: one random alcoholic ingredient, regular 1-2 cl, strong 3-4 cl. 
    // none: a random non-alcoholic ingredient (2-4 cl) takes its place
    // the alcohol amount stays as selected, only the non-alcoholic ingredients are scaled to the drink size
    static randomRecipe(drinkRepository: IngredientConfig[], strength: AlcoholStrength = "regular"): CocktailRecipe {
        console.log(`OpenRouterCocktailBot creating random cocktail, strength '${strength}'...`);

        let alcohol = strength != "none";
        const [minAlc, maxAlc] = strength == "strong" ? [3, 4] : strength == "regular" ? [1, 2] : [2, 4];

        const amounts: number[] = drinkRepository.map(() => 0);

        // indices of alcoholic and non-alcoholic ingredients
        const alcoholIndices: number[] = [];
        const nonAlcoholIndices: number[] = [];
        drinkRepository.forEach((drink, index) => (drink.isAlcohol ? alcoholIndices : nonAlcoholIndices).push(index));

        if (alcohol && alcoholIndices.length == 0) {
            console.log("No alcoholic ingredient available, creating a non-alcoholic cocktail instead.");
            alcohol = false;
        }

        // either use alcohol or a random non-alcoholic ingredient as replacement
        const baseIndices = alcohol ? alcoholIndices : nonAlcoholIndices;
        if (baseIndices.length > 0) {
            const baseIndex = baseIndices[getRandomIntInclusive(0, baseIndices.length - 1)];    // single base selection
            amounts[baseIndex] = getRandomIntInclusive(minAlc, maxAlc);                          // limit alcohol (or replacement)
        }

        // 1 to 7 more non-alcoholic ingredients, all different, but never more than available
        const juiceCount = Math.min(getRandomIntInclusive(1, 7), nonAlcoholIndices.length);
        const shuffled = [...nonAlcoholIndices];
        for (let i = shuffled.length - 1; i > 0; i--) {                  // Fisher-Yates shuffle
            const j = getRandomIntInclusive(0, i);
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        for (const juiceIndex of shuffled.slice(0, juiceCount)) {
            amounts[juiceIndex] += getRandomIntInclusive(1, 2) * 2;      // 2 or 4 cl. increase, since it may be the replacement already
        }

        // drink size 10-20 cl: scale only the non-alcoholic ingredients, the alcohol amount stays
        const alcoholSize = amounts.reduce((sum, amount, index) => sum + (drinkRepository[index].isAlcohol ? amount : 0), 0);
        const juiceSize = amounts.reduce((sum, amount, index) => sum + (drinkRepository[index].isAlcohol ? 0 : amount), 0);
        if (juiceSize > 0) {
            const targetSize = Math.min(Math.max(alcoholSize + juiceSize, 10), 20);
            const scaleFactor = (targetSize - alcoholSize) / juiceSize;
            for (const index of nonAlcoholIndices) amounts[index] *= scaleFactor;
        }

        let name = alcohol ? "random cocktail" : "non-alcoholic cocktail";
        let recipe = new CocktailRecipe(amounts, name);

        if (recipe.size() == 0) console.log("No suitable ingredients for a random cocktail, returning an empty recipe.");
        return recipe;
    }

    // make cocktail recipe a very short recipe string
    toString(dispenser: CocktailDispenser): string {
        let r = this.name + ": ";
        let first=true;
        for (let i=0; i<this.ingredients.length; i++) {
            if (this.ingredients[i] > 0) {
                if (first) first=false; 
                else r += ", "; 
                r += this.ingredients[i].toPrecision(2) + " cl " + dispenser.pumps[i].name;
            }
        }

        return r;
    }

    // returns the in n-th cocktail name from given dispenser
    static ingredientName(n: number, dispenser: CocktailDispenser): string {

        return dispenser.pumps[n].name;
    }

    // returns the in n-th cocktail name from given dispenser
    static ingredientNamesList(dispenser: CocktailDispenser): string[] {

        let result:string[] = [];

        for (const pump of dispenser.pumps) {
            result.push(pump.name);
        }

        return result;
    }

    isValid(): boolean {
        if (this.name.length ==0 ) return false;
        let sum = 0;
        for (let i of this.ingredients) sum += i;
        if (sum < 2) return false;     // too small for cocktail or shot, mabye even 0

        return true;
    }

    // "Pirate's Paradise, 3 cl rum, 4 cl ananas juice, 3 cl cherry juice"
    static fromPreventAlcoholicGpt(result: string, ingredientsList: string[]): CocktailRecipe {
        let split = result.split(", ") ?? ["",""];
        let name = split?.shift()?.trim() ?? "";
        let amounts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];     // 12

        for (let i=0; i<split.length; i++) {
            let ingredient = split[i];      // 4 cl vodka
            let ingredientSplit = ingredient.split(" ");    // ["4", "cl", "vodka"]
            if (global.debug) console.log(ingredientSplit);

            let amount = Number(ingredientSplit.shift());

            ingredientSplit.shift();        // remove "cl"
            let ingredientName = ingredientSplit.join(" ");        // "vodka"
            
            let dispenserIndex = ingredientsList.indexOf(ingredientName);       // find name of ingredient in ordered ingredient list of dispenser
            if (dispenserIndex >= 0) {
                
                amounts[dispenserIndex] = amount;
            }
        }

        return new CocktailRecipe(amounts, name);
    }
}
