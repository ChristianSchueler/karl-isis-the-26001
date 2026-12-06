// Karl-Isis the 26001 Cocktail Mixing Bot (c) 2022-2026 by Christian Schüler, christianschueler.at

import { ICocktailRecipe, CocktailRecipe } from './../../ts/CocktailRecipe';
import type { AIModel } from './../../ts/Config';

// events from server side (backend) to client side (browser, frontend)
export interface ServerToClientEvents {
    /*noArg: () => void;
    basicEmit: (a: number, b: string, c: Buffer) => void;
    withAck: (d: string, callback: (e: number) => void) => void;*/
    //hi: () => void;
    //setConfig: (config: SquatBotConfig) => void;    // transmit config settings to frontend ui app

    setRecipe: (Recipe: ICocktailRecipe, ingredientNames: string[]) => void;    // get recipe data from server
    showScreen: (screen: string) => void;
    setModels: (models: AIModel[]) => void;      // selectable AI models from config.json
  }
  
  export interface ClientToServerEvents {
    // gameStarted: () => void;
    // gameCancelled: () => void;
    // gameWon: () => void;                            // signal game won
    // squatDown: () => void;                          // squat down
    // squatUp: () => void;                            // squat up

    modelSelected: (modelKey: string) => void;          // user selected an AI model on screen1 and pressed continue
    back: () => void;                                   // user pressed back button
  }
  
  export interface InterServerEvents {
    //ping: () => void;
  }
  
  export interface SocketData {
    //name: string;
    //age: number;
  }