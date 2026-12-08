// Karl-Isis the 26001 Cocktail Mixing Bot (c) 2022-2026 by Christian Schüler, christianschueler.at

import express from 'express';
import * as http  from 'http';
import * as fs from 'fs';
import { Server } from 'socket.io';

import * as SocketIOInterfaces from '../ui/src/SocketIOInterfaces.js';
import { ICocktailRecipe } from './CocktailRecipe.js';
import { AIModel } from './Config.js';

export class KarlIsisServer {
    public onModelSelected?: (modelKey: string) => void;          // overwrite this to catch model selection from UI
    public onBack?: () => void;                                     // overwrite this to catch back button from UI
    public onStrengthSelected?: (strength: string) => void;         // overwrite this to catch alcohol strength selection from UI

    server: any;
    io: Server<SocketIOInterfaces.ClientToServerEvents, SocketIOInterfaces.ServerToClientEvents, SocketIOInterfaces.InterServerEvents, SocketIOInterfaces.SocketData>;
    socket: any = undefined;
    models: AIModel[];                                          // selectable AI models, sent to UI on connect

    constructor(models: AIModel[]) {

        this.models = models;

        console.log("Reading Karl-Isis config...");

        console.log("Creating web server...");

        const appExpress: express.Application = express();

        for(let i = 0; i < process.argv.length; ++i) {
            console.log(`index ${i} argument -> ${process.argv[i]}`);
        }

        /*if (process.argv[2] && process.argv[2] == 'secure') {
            console.log("setting up secure server");

            // Creating object of key and certificate for SSL 
            const options = { 
                key: fs.readFileSync("server.key"), 
                cert: fs.readFileSync("server.cert"), 
            };

            this.server = http.createServer(options, appExpress);       // SSL
        }
        else*/ 
        this.server = http.createServer(appExpress);        // http

        // socket.io
        console.log("Creating socket.io server...");
        this.io = new Server<
            SocketIOInterfaces.ClientToServerEvents,
            SocketIOInterfaces.ServerToClientEvents,
            SocketIOInterfaces.InterServerEvents,
            SocketIOInterfaces.SocketData>(this.server);

        this.io.engine.on("connection_error", (err) => {
            console.log(err.req);      // the request object
            console.log(err.code);     // the error code, for example 1
            console.log(err.message);  // the error message, for example "Session ID unknown"
            console.log(err.context);  // some additional error context
        });

        // set up socket events
        this.io.on("connect", (socket) => {
            console.log("socket.io connect");

            this.socket = socket;

            // user selected an AI model in the UI
            socket.on("modelSelected", (modelKey: string) => {
                console.log("socket: modelSelected", modelKey);

                if (this.onModelSelected) this.onModelSelected(modelKey);       // execute event handler
            });

            // user pressed back button in the UI
            socket.on("back", () => {
                console.log("socket: back");

                if (this.onBack) this.onBack();       // execute event handler
            });

            // user selected alcohol strength in the UI
            socket.on("strengthSelected", (strength: string) => {
                console.log("socket: strengthSelected", strength);

                if (this.onStrengthSelected) this.onStrengthSelected(strength);       // execute event handler
            });

            // send selectable AI models to UI
            socket.emit("setModels", this.models);

            // always when connect show start screen
            this.showScreen("screen1");
        });

        let path = './ui';
        console.log("Server path:", path);
        appExpress.use(express.static(path));
    }

    async start() {
        console.log("Starting web server...."); 

        return new Promise((resolve, reject) => {
            
            this.server.listen(5000, (error: any) => {
                
                if (error) {
                    console.log("Web server error:", error);
                    reject(false);
                }
                else {
                    console.log('Web server ready: listening on *:5000');

                    resolve(true);
                }
            });
        });
    }

    setRecipe(recipe: ICocktailRecipe, ingredientsList: string[]) {

        // ignore socket commands if there's no socket, i.e. we're probably running on the console without x server
        if (this.socket) this.socket.emit("setRecipe", recipe, ingredientsList);
        else if (global.debug) console.log("setRecipe: no socket available. are you running on x?");
    }

    // tell UI which AI model was selected, shown on screen3
    setSelectedModel(model: AIModel) {

        if (this.socket) this.socket.emit("setSelectedModel", model);
        else if (global.debug) console.log("setSelectedModel: no socket available. are you running on x?");
    }

    // tell UI to clear model and strength selection, called when the flow starts over
    resetSelection() {

        if (this.socket) this.socket.emit("resetSelection");
        else if (global.debug) console.log("resetSelection: no socket available. are you running on x?");
    }

    showScreen(screen: string) {
        
        // ignore socket commands if there's no socket, i.e. we're probably running on the console without x server
        if (this.socket) this.socket.emit("showScreen", screen);
        else if (global.debug) console.log("setRecipe: no socket available. are you running on x?");
    }
}

