// Karl-Isis the 26001 Cocktail Mixing Bot (c) 2022-2026 by Christian Schüler, christianschueler.at

import OpenAI from "openai";
import * as util from 'util';
import { ChatCompletion, ChatCompletionMessage } from "openai/resources";
import { zodResponseFormat } from "openai/helpers/zod";
import { z } from "zod";

import { CocktailRecipe, ICocktailRecipe } from "./CocktailRecipe.js";

// which kind of requests are being used and which response format, e.g. JSON or comma separated lists
export enum AISystem { JsonResult, ListResult, PreventAlcoholicGpt, ChatGpt2024, StructuredOutput2024, KarlIsis26001 }

// alcohol strength selected by the user, used by KarlIsis26001 prompt
export type AlcoholStrength = "none" | "regular" | "strong";
export const alcoholStrengths: AlcoholStrength[] = ["none", "regular", "strong"];

// how the strength is phrased in the request, see karlIsisSystem2026
const alcoholStrengthText: Record<AlcoholStrength, string> = { none: "no alcohol", regular: "regular", strong: "strong" };

// current ingredients:
// vodka, gin, rum, blue curacao, ananas juice, cherry juice, orange juice, bitter lemon, tonic water, herbal lemonade, bitter orange sirup, soda
// TODO: this should come from the pump definitions and inserted int the prompt automagically

// original testing
// - a list of whole numbers separated by a single space character
// - each number should represent the amount of the ingredient in cl
// - use the ingredient order given by this list: vodka, gin, rum, blue curacao, ananas juice, cherry juice, orange juice, bitter lemon, tonic water, herbal lemonade, bitter orange sirup, soda
// - Include unused ingrediets as 0 in the list.
// - append to your response a comma and the cocktail name you chose

// some old prompt from 2022 oder JSON
// let karlIsisSystem = `
// You are a cocktail mixing robot, you are able to pour cocktails with up to 12 different ingredients.
// You can use the following ingredients: vodka, gin, rum, orange juice, cherry juice, bitter lemon, tonic, pineapple juice, soda.
// What I ask you to "pour me a cocktail", you create a recipe with your available ingredients and you create a cocktail name.
// Do not repeat cocktail recipes. Be creative.
// Use ingredients such that after pouring 60 cocktails roughly 1 liter of every ingredient has been used.
// The sum of all cocktail amounts must be at least 10 cl and at most 20 cl.
// Format your response as JSON object. Each entry in the JSON object should consist of the ingredient name (labeled as "ingredient") and the amount of the ingredient in cl (labeled as "amount").
// Label the array of ingredients as "ingredients". 
// Add an extra field in the JSON object for the sum of all "amount" fields (labeled as "drinkSize"). The sum should be in cl.
// Add an extra filed on the JSON object for the cocktail name (labeled "name") containing the cocktail name.
// Return a valid JSON object.
// `

// initial, using JSON format, very unstable as of 2022
let cocktailPrompt = `
restrict yourself to the use only ingredients from this list: ["vodka", "rum", "gin",  "whisky", "campari", "lime juice", "orange juice", "strawberry juice", "raspberry juice", "pineapple juice", "bitter lemon", "tonic water", "water", "soda", "slice of orange", "slice of lemon"].

use a minimum of 2 ingredients and a maximum of 6 ingredients.

create a cocktail recipe which tastes tastes sweet with a hint of strawberry but no lemon.

create a fantasy name for the cocktail recipe which does not equal any existing cocktail names.

format your response as JSON object. each entry in the JSON object should consist of the ingredient name (labeled as "ingredient"), the amount of the ingredient in cl (labeled as "amount") and a boolean flag which is set to true for liquid ingredients (labeled as "isLiquid") and a boolean flag which is set to true for alcohol (labeled as "alcohol"). label the array of ingredients as "ingredients". 
add an extra field in the JSON object for the sum of all "amount" fields (labeled as "drinkSize"). The sum should be in cl.
add an extra filed on the JSON object for the cocktail name (labeled "name"). 
Return a valid JSON object.
`

// this is what defines the scope or context of the AI bot
const karlIsisSystem = `
You are a cocktail mixing robot, you are able to pour cocktails with up to 12 different ingredients.
You can use the following list of alcoholic ingredients: vodka, gin, rum, blue curacao.
You can use the following list of non-alcoholic ingredients: ananas juice, cherry juice, orange juice, bitter lemon, tonic water, herbal lemonade, bitter orange sirup, soda.
What I ask you to "pour me a cocktail", you create a random cocktail recipe with your available ingredients and you create a cocktail name.
The following rules apply to cocktail recipes:
- consist of a list of amounts of ingredients measured in cl
- select only one alcoholic ingredient from your given list of alcoholic ingredients
- the list must contain only one alcoholic ingredient
- select between one and five non-alcoholic ingredients from your given list of non-alcoholic ingredients
The overall sum of all cocktail ingredient amounts for a single recipe must be at least 10 cl and is not allowed to exceed 20 cl.
Do not repeat cocktail recipes. Be creative.
Use ingredients such that after pouring 60 cocktails roughly 1 liter of every ingredient has been used.
Format your response as a list of whole numbers separated by a single space character.
Append to your response a comma and a creative name.
Each number should represent the amount of the ingredient in cl.
Include unused ingrediets as 0 in the list.
The order of the resulting numbers must be the same order as the given list of ingredients.
Return a single recipe.
`

const karlIsisSystem2 = `
You are a cocktail mixing robot, you are able to pour cocktails.
Ingredients are measured in cl.
Be creative, don't repeat a cocktail recipe.
What I ask you to "pour me a cocktail", you preform the following steps:
First, select an alcoholic ingredient exclusively from the following list: vodka, gin, rum, blue curacao and select an amount between 2 cl and 4 cl.
Second, select one to five non-alcoholic ingredients exclusively from the following list: ananas juice, cherry juice, orange juice, bitter lemon, tonic water, herbal lemonade, bitter orange sirup, soda and for each ingredient select an amount between 2 cl and 6 cl.
Third, select a fancy cocktail name.
Format your response as comma separated text: cocktail name, amount of alcoholic ingredient and alcoholic ingredient name separated by a single space, all non-alcoholic ingredients including amounts
`

// be more creative with names 2024
const karlIsisSystem2024 = `
You are a cocktail mixing robot, you are able to pour cocktails.
Ingredients are measured in cl.
Be creative, create recipes which never existed before, don't repeat a cocktail recipe.
What I ask you to "pour me a cocktail", you perform the following steps:
First, select an alcoholic ingredient exclusively from the following list: vodka, gin, rum, blue curacao and select an amount between 2 cl and 4 cl.
Second, select one to eight non-alcoholic ingredients exclusively from the following list: ananas juice, cherry juice, orange juice, bitter lemon, tonic water, herbal lemonade, bitter orange sirup, soda and for each ingredient select an amount between 0.5 cl and 6 cl.
Third, select a fancy cocktail name, preferably a nerdy wordplay with cocktails and robots and nerd stuff. Don't repeat names. You are allowed to invent new words.
Format your response as comma separated text: cocktail name, amount of alcoholic ingredient and alcoholic ingredient name separated by a single space, all non-alcoholic ingredients including amounts
`

// use new 2024 structured output format
// @see https://platform.openai.com/docs/guides/structured-outputs?lang=node.js
const karlIsisSystemStructuredOutput2024 = `
You are a cocktail mixing robot, you are able to invent and pour cocktails.
Ingredients are measured in cl. A cocktail recipe should measure a minimum of 6 cl and a maximum of 16 cl.
Be creative, create recipes which never existed before and don't output a cocktail recipe twice.
What I ask you to "pour me a cocktail", you perform the following steps:
First, cycle through the alcoholic ingredients exclusively from the following list: vodka, gin, rum, blue curacao, select a single alcohol and select as amount between 2 cl and 3 cl.
Second, select two to eight non-alcoholic ingredients exclusively from the following list: ananas juice, cherry juice, orange juice, bitter lemon, tonic water, herbal lemonade, bitter orange sirup, soda and for each ingredient select an amount between 0.5 cl and 4 cl.
Third, select a fancy cocktail name, preferably a nerdy wordplay with cocktails, robots, technology, coding, AI and geek stuff. Don't output the same cocktail name twice. You are allowed to invent new words.
Format your response as JSON. Return an array with 12 elements as numbers. The order of the ingredients in the array is: vodka, gin, rum, blue curacao, ananas juice, cherry juice, orange juice, bitter lemon, tonic water, herbal lemonade, bitter orange sirup, soda.
This means as example: for 2 cl of vodka and 4 cl of orange juice return: 2, 0, 0, 0, 0, 0, 4, 0, 0, 0, 0, 0.
Label the array of ingredients as "ingredients".
Add an extra filed on the JSON object for the cocktail name (labeled "name") containing the cocktail name.
`

// 2026 karl-isis 26001 structured output format, adding alcohol strength
const karlIsisSystem2026 = `
You are a cocktail mixing robot, you are able to invent and pour cocktails.
Ingredients are measured in cl. A cocktail recipe should measure a minimum of 6 cl and a maximum of 16 cl.
Be creative, create recipes which never existed before. Don't output the same cocktail recipe twice.
When I ask you to "pour me a cocktail (no alcohol|regular|strong)", you perform the following steps:
First, only if regular or strong, select 1 or more alcoholic ingredients exclusively from the following list: vodka, gin, rum, blue curacao.
If regular select the sum of all alcoholic ingredients to be 2 cl. If strong select the sum of all alcoholic ingredients to be 4 cl.
Second, select two to eight non-alcoholic ingredients exclusively from the following list: ananas juice, cherry juice, orange juice, bitter lemon, tonic water, herbal lemonade, bitter orange sirup, soda.
Select the sum of all non-alcoholic ingredients to be between 2 cl and 16 cl.
Third, select a fancy cocktail name, preferably a nerdy wordplay with cocktails, robots, technology, coding, AI and geek stuff. Don't output the same cocktail name twice. You are allowed to invent new words.
Format your response as JSON. Return an array with 12 elements as numbers. The order of the ingredients in the array is: vodka, gin, rum, blue curacao, ananas juice, cherry juice, orange juice, bitter lemon, tonic water, herbal lemonade, bitter orange sirup, soda.
This means as example: for 2 cl of vodka and 4 cl of orange juice return: 2, 0, 0, 0, 0, 0, 4, 0, 0, 0, 0, 0.
Label the array of ingredients as "ingredients".
Add an extra filed on the JSON object for the cocktail name (labeled "name") containing the cocktail name.
`

// OpenRouter API endpoint, OpenAI compatible, thus we can use the openai package
const openRouterBaseURL = "https://openrouter.ai/api/v1";

// basic configuration for OpenRouter API, like credentials
export interface OpenRouterConfig {
    apiKey: string;             // from https://openrouter.ai/settings/keys
};

// a structured output format data type for OpenAI, see https://platform.openai.com/docs/guides/structured-outputs?lang=node.js
const AICocktailRecipe = z.object({
    ingredients: z.array(z.number()),
    name: z.string(),
    });

/** @class OpenRouterCocktailBot
 * 
 * Creates AI prompts and requests to OpenRouter API. The model is chosen per request.
 */
export class OpenRouterCocktailBot {
    name: string = "";			                    // unique name, used for writing files to disk
    ingredients: string[];                          // oredred list of ingredients
    system: string = "You are a cocktail bot.";     // describes the cocktail bot, 'system' field of chatgpt
    openRouter: OpenAI;                             // manages OpenRouter requests (OpenAI compatible client)
    messages: Array<OpenAI.Chat.ChatCompletionMessageParam> = [];                        // holds the conversion messages and roles, see chatgpt
    aiSystem: AISystem;                             //
	
    constructor(name: string, ingredients: string[], aiSystem: AISystem, openRouterConfig: OpenRouterConfig) {

        console.log(`OpenRouterCocktailBot '${name}' constructing...`);

        this.aiSystem = aiSystem;
        this.name = name;
        this.ingredients = ingredients;
        switch (this.aiSystem) {
            case AISystem.JsonResult: this.system = cocktailPrompt; break;
            case AISystem.ListResult: 
                this.system = karlIsisSystem;
                const ingredientsString = ingredients.join(", ");
                this.system.replace("%INGREDIENTS%", ingredientsString);
                break;
            case AISystem.PreventAlcoholicGpt: this.system = karlIsisSystem2; break;
            case AISystem.ChatGpt2024: this.system = karlIsisSystem2024; break;
            case AISystem.StructuredOutput2024: this.system = karlIsisSystemStructuredOutput2024; break;
            case AISystem.KarlIsis26001: this.system = karlIsisSystem2026; break;
        }

        // initialize the system description
        this.reset();

        // build and set up OpenRouter interface
        this.openRouter = new OpenAI({
            baseURL: openRouterBaseURL,
            apiKey: openRouterConfig.apiKey
        });

        console.log(`OpenRouterCocktailBot '${name}' constructed.`);
    }

    // resets the chat messages to initial state, thus startig over the bot conversion
    reset() {

        console.log(`OpenRouterCocktailBot '${this.name}' resetting.`);

        // set up chat messages, start with system message decribing the bot
        this.messages = [{
            role: "system",
            content: this.system
        }];
    }

    // build a chat request object from previous conversation, using the given model, e.g. openai/gpt-4o-mini
     createChatRequest(model: string): OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming  {

        //openai.chat.completions.ChatRe 
        
        //OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming, options?: OpenAI.RequestOptions<Record<string, unknown> | Readable>

        // const completion = await this.openAI.chat.completions.create({
        //     model: "gpt-3.5-turbo-1106",
        //     messages: []
        // });

        //OpenAI.Chat.Completions.ChatCompletionMessageParam[] measureMemory;

        //let mmm: Array<OpenAI.Chat.ChatCompletionMessageParam> = [];

        /*let msg: Array<OpenAI.Chat.ChatCompletionMessageParam> = [{
            role: "user",
            content: ""
        }];*/

        if (global.debug) console.log(`OpenRouterCocktailBot '${this.name}' request: ${util.inspect(this.messages)}`);

        // basic request consists of the used model and the message from the past, i.e. a chat
        let result: OpenAI.Chat.Completions.ChatCompletionCreateParams = {
            model: model,
            messages: this.messages
        }

        // in case of 2024 or 2026 structured output: tell the output format type
        // see: https://platform.openai.com/docs/guides/structured-outputs?lang=node.js
        if (this.aiSystem == AISystem.StructuredOutput2024 || this.aiSystem == AISystem.KarlIsis26001) {
            result.response_format = zodResponseFormat(AICocktailRecipe, "cocktailRecipe")
        }

        return result;
    }

    // creates a cocktail recipe via OpenRouter, using the given model, e.g. openai/gpt-4o-mini, and alcohol strength
    async pourMeADrink(model: string, strength: AlcoholStrength): Promise<CocktailRecipe> {

        console.log(`OpenRouterCocktailBot '${this.name}' pour me a drink using model '${model}', strength '${strength}'...`);

        // request a drink. only the 2026 prompt knows about alcohol strength, older prompts get the classic request
        const request_text = (this.aiSystem == AISystem.KarlIsis26001) ? "pour me a cocktail " + alcoholStrengthText[strength] : "pour me a drink";

        this.messages.push({
            role: "user",
            content: request_text
        });

        // this uses the messages to form a request
        let request = this.createChatRequest(model);
        
        console.log("Waiting for OpenRouter API reply...");

        try {

            // for strucutured output
            let parsedRecipe: CocktailRecipe = new CocktailRecipe([], "");      // empty default recipe

            // for "classic" output
            let result: ChatCompletionMessage | undefined = undefined;

            let totalTokens: number = 0;

            // for new 2024 and 2026 structured output system, make it quick and return
            if (this.aiSystem == AISystem.StructuredOutput2024 || this.aiSystem == AISystem.KarlIsis26001) {
                const parsedCompletion = await this.openRouter.chat.completions.parse(request);
                parsedRecipe = parsedCompletion.choices[0].message.parsed as unknown as CocktailRecipe;

                if (global.debug) console.log("parsed recipe:", parsedRecipe);
    
                result = parsedCompletion.choices[0].message;
                totalTokens = parsedCompletion?.usage?.total_tokens ?? 0;     // 0 if undefined

                if (global.debug) console.log(util.inspect(parsedCompletion));

                // make sure to tell gtp (in the next run) about the whole conversion, also the response
                this.messages.push({
                    role: "assistant",
                    content: result.content
                });
            }
            else {
    
                const completion = await this.openRouter.chat.completions.create(request) as ChatCompletion;          // query OpenRouter, that might take a few secs
            
                console.log(`OpenRouterCocktailBot '${this.name}' completion returned successfully.`);

                // parse and interpret the result
                result = completion.choices[0].message;
                totalTokens = completion?.usage?.total_tokens ?? 0;     // 0 if undefined

                if (global.debug) console.log(util.inspect(completion));

                // make sure to tell gtp (in the next run) about the whole conversion, also the response
                // only role and content, no provider specific extra fields like reasoning
                this.messages.push({
                    role: "assistant",
                    content: result.content
                });
            }
            
            console.log("result:", result);

            console.log("tokens:", totalTokens);
            
            // interpret result based on prompt
            switch (this.aiSystem) {
                case AISystem.JsonResult: return new CocktailRecipe([], ""); break; // NOPE

                case AISystem.ListResult: 
                    let resultSplit = result?.content?.split(",") ?? ["",""];
                    let cocktailName = resultSplit[1];
        
                    let recipe = new CocktailRecipe(resultSplit[0].split(" ").map(Number), cocktailName);
                    recipe.normalize(10, 20);       // make sure drink size is fine
        
                    return recipe;        
                    break;

                // both prompts using the same output format
                case AISystem.PreventAlcoholicGpt: // "Pirate's Paradise, 3 cl rum, 4 cl ananas juice, 3 cl cherry juice"
                case AISystem.ChatGpt2024:
                    return CocktailRecipe.fromPreventAlcoholicGpt(result?.content ?? "", this.ingredients);
                    break;

                // both using the same structured output format
                case AISystem.StructuredOutput2024:
                case AISystem.KarlIsis26001:
                    return new CocktailRecipe(parsedRecipe.ingredients, parsedRecipe.name);
                    break;

                default: return new CocktailRecipe([], "");
            }

		} catch (err) {

            if (global.debug) console.log("OpenRouter error:", err);

            // https://github.com/openai/openai-node
            if (err instanceof OpenAI.APIError) { 
                if (global.debug) {
                    console.log("Name:", err.name); // BadRequestError
                    console.log("Cause:", err.cause);
                    console.log("Status:", err.status); // 400
                    console.log("Headers:", err.headers); // {server: 'nginx', ...}
                }
            }

            console.log(`OpenRouterCocktailBot '${this.name}' error during OpenRouter request: ${err}. We'll pour you a random drink instead, respecting alcohol strength.`);
            return CocktailRecipe.randomRecipe(strength != "none", 2, 4);
        }
    }

    /*
    async test() {

        dotenv.config();	// move ENV variables from .env into NodeJS environment

        // gracefully stop if OpenAI API key not provided and help developer fix it
        if (process.env.OPENAI_API_KEY == undefined) {
            console.log("OpenAI API key not defined. Please set OPENAI_API_KEY environment variable. Exiting.");
            process.exit(1);
        }

        
        console.log("Asking for cocktail...");
        const completion = await openai.chat.completions.create({
            model: "gpt-3.5-turbo-1106",
            messages: [
                { "role": "system", "content": karlIsisSystem },
                { "role": "user", "content": "pour me a cocktail" },
                { "role": "assistant", "content": `
                {
                  "ingredients": [
                    {"ingredient": "vodka", "amount": 5},
                    {"ingredient": "rum", "amount": 3},
                    {"ingredient": "orange juice", "amount": 4},
                    {"ingredient": "cherry juice", "amount": 3}
                  ],
                  "drinkSize": 15,
                  "name": "Tropical Sunset"
                }
` },
                { "role": "user", "content": "pour me a drink"},
                { "role": "assistant", "content": `
                {
                    "ingredients": [
                      {"ingredient": "gin", "amount": 4},
                      {"ingredient": "bitter lemon", "amount": 3},
                      {"ingredient": "tonic", "amount": 3}
                    ],
                    "drinkSize": 10,
                    "name": "Gin Sparkler"
                  }
`},
                { "role": "user", "content": "pour me a drink"}
            ]
        });

        let result = completion?.choices[0].message.content;

        console.log("Text result:");
        console.log(result);

        //let object = dirtyJson.parse(result);
        //console.log("JSON result:");
        //console.dir(object, { depth: null });
    }

    */
}
