// Karl-Isis the 26001 Cocktail Mixing Bot (c) 2022-2026 by Christian Schüler, christianschueler.at

import { ScaleToFitWindow } from "./ScaleToFitWindow.js";
import { io, Socket } from "socket.io-client";
import * as SocketIOInterfaces from './SocketIOInterfaces.js';
import { gsap } from "gsap";
import { ICocktailRecipe, CocktailRecipe } from './../../ts/CocktailRecipe';
import type { AIModel } from './../../ts/Config';
 
// make debug a global variable
declare global {
	var debug: boolean;
}

globalThis.debug = false; // see https://stackoverflow.com/questions/38906359/create-a-global-variable-in-typescript

console.log("Karl-Isis: creating socket.io client...");
const socket: Socket<
  SocketIOInterfaces.ServerToClientEvents, 
  SocketIOInterfaces.ClientToServerEvents> = io({autoConnect: true});

socket.on("connect", () => {
  console.log("Karl-Isis: socket.io connect.");
});

// we recieved a recipe from the server via socket.io
socket.on("setRecipe", ( recipe: ICocktailRecipe, ingredientNames: string[]) => { 
  console.log("Karl-Isis: socket.io setRecipe cocktail recipe received: ", recipe, ingredientNames);

  app.setRecipe(recipe, ingredientNames, "screen4");
  app.setRecipe(recipe, ingredientNames, "screen5");
});

// we recieved the selectable AI models from the server via socket.io
socket.on("setModels", (models: AIModel[]) => { 
  console.log("Karl-Isis: socket.io setModels: ", models);

  app.setModels(models);
});

// we recieved the AI model selected by the user from the server via socket.io
socket.on("setSelectedModel", (model: AIModel) => { 
  console.log("Karl-Isis: socket.io setSelectedModel: ", model);

  app.setSelectedModel(model);
});

// the flow starts over: clear model and strength selection
socket.on("resetSelection", () => { 
  console.log("Karl-Isis: socket.io resetSelection");

  app.resetSelection();
});

// we recieved a recipe from the server via socket.io
socket.on("showScreen", ( screen: string) => { 
  console.log("Karl-Isis: socket.io showScreen: ", screen);

  // chance takes over: the random cocktail is not made by the selected AI
  if (screen == "screen3a") app.resetCreator();

  app.showScreen(screen);
});

/** @class Application */
export class Application {
  socket: Socket<SocketIOInterfaces.ServerToClientEvents, SocketIOInterfaces.ClientToServerEvents>;
  recipe: ICocktailRecipe = new CocktailRecipe([], "");      // placeholder until the server sends a recipe
  defaultCreator: { logo: string, name: string };           // screen5 "made by" default from index.html: chance

  constructor(socket: Socket<
    SocketIOInterfaces.ServerToClientEvents, 
    SocketIOInterfaces.ClientToServerEvents>) {
    
    console.log("Karl-Isis");

    this.socket = socket;

    new ScaleToFitWindow("#screen"); 

    // remember the creator default from index.html (chance), to restore it later
    this.defaultCreator = {
      logo: document.querySelector<HTMLImageElement>(".content .screen5 .creator-logo")!.getAttribute("src") ?? "",
      name: document.querySelector(".content .screen5 .creator-name")!.textContent ?? "",
    };

    this.installContinueButtons();
  }

  // continue buttons: tell the server what was selected, the server decides which screen comes next
  installContinueButtons() {

    // screen1: AI model selected
    document.querySelector(".content .screen1 .continue-button")!.addEventListener("click", () => {
      const selected = document.querySelector<HTMLInputElement>('.content .screen1 input[name="model"]:checked');
      if (!selected) return;      // nothing selected yet

      console.log("Karl-Isis: model selected:", selected.value);
      this.socket.emit("modelSelected", selected.value);
    });

    // screen2: back to AI model selection
    document.querySelector(".content .screen2 .back-button")!.addEventListener("click", () => {
      console.log("Karl-Isis: back");
      this.socket.emit("back");
    });

    // screen2: alcohol strength selected
    document.querySelector(".content .screen2 .continue-button")!.addEventListener("click", () => {
      const selected = document.querySelector<HTMLInputElement>('.content .screen2 input[name="strength"]:checked');
      if (!selected) return;      // nothing selected yet

      console.log("Karl-Isis: strength selected:", selected.value);
      this.socket.emit("strengthSelected", selected.value);
    });
  }

  // explicitely set config values
  setRecipe(recipe: ICocktailRecipe, ingredientNames: string[], screen: string) {
    
    this.recipe = {...recipe};    // make a copy

    // first set name of cocktail
    const cocktailName_h1 = document.querySelector(".content ." + screen + " .cocktail-name");  // fuckin ugly!
    cocktailName_h1!.textContent = this.recipe.name;

    // remove all existing ingredients
    const cocktaiIngredients_ul = document.querySelector(".content ." + screen + " .cocktail-recipe");
    cocktaiIngredients_ul!.innerHTML = "";

    for (const [index, ingredient_ml] of recipe.ingredients.entries()) {
      
      if (ingredient_ml > 0) {
        
        let newIngredientItem_li = document.createElement('li');
        newIngredientItem_li.textContent = ingredient_ml.toPrecision(2) + " cl " + ingredientNames[index];

        cocktaiIngredients_ul!.appendChild(newIngredientItem_li);
      }
    }
  }

  // create one radio button per AI model on screen1. no model is selected by default
  setModels(models: AIModel[]) {

    const modelList = document.querySelector(".content .screen1 .choice-list")!;
    modelList.innerHTML = "";

    for (const model of models) {

      const button = document.createElement("label");
      button.className = "choice-button";

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "model";
      radio.value = model.key;

      const logo = document.createElement("img");
      logo.className = "choice-logo";
      logo.src = model.logo;
      logo.alt = "";
      logo.onerror = () => { logo.style.visibility = "hidden"; };   // logo file missing: keep space, hide broken image

      const name = document.createElement("span");
      name.className = "choice-name";
      name.textContent = model.name;

      const description = document.createElement("span");
      description.className = "choice-description";
      description.textContent = model.description;

      button.append(radio, logo, name, description);
      modelList.appendChild(button);
    }
  }

  // show logo and name of the selected AI model on screen3
  setSelectedModel(model: AIModel) {
    const logo = document.querySelector<HTMLImageElement>(".content .screen3 .selected-model-logo")!;
    logo.src = model.logo;

    document.querySelector(".content .screen3 .selected-model-name")!.textContent = model.name;

    this.setCreator(model.logo, model.name);
  }

  // who made the cocktail, shown on screen5
  setCreator(logo: string, name: string) {
    document.querySelector<HTMLImageElement>(".content .screen5 .creator-logo")!.src = logo;
    document.querySelector(".content .screen5 .creator-name")!.textContent = name;
  }

  // back to the default from index.html: chance
  resetCreator() {
    this.setCreator(this.defaultCreator.logo, this.defaultCreator.name);
  }

  // clear model and strength selection (radio buttons on screen1 and screen2)
  resetSelection() {
    this.resetCreator();

    const radios = document.querySelectorAll<HTMLInputElement>('.content input[name="model"], .content input[name="strength"]');
    for (const radio of radios) radio.checked = false;
  }

  // optional improvement: shrink a long cocktail name so it stays on one line and does not run into the recipe.
  // only inline styles are touched: removing them (or the script failing) gives the plain CSS layout as before
  fitCocktailName(screenDoc: Element) {
    const name = screenDoc.querySelector<HTMLElement>(".cocktail-name");
    if (!name) return;      // screen without cocktail name

    try {
      name.style.fontSize = "";       // start from the CSS size
      name.style.marginTop = "";
      name.style.whiteSpace = "nowrap";

      const margin_px = 40;
      const available_px = (name.offsetParent as HTMLElement).clientWidth - name.offsetLeft - margin_px;
      const width_px = name.scrollWidth;

      if (available_px > 0 && width_px > available_px) {
        const minScale = 0.4;      // below that: allow line breaks again, as before, but smaller
        const scale = available_px / width_px;
        const fontSize_px = parseFloat(getComputedStyle(name).fontSize);
        const bottom_px = name.offsetTop + name.offsetHeight;

        name.style.fontSize = Math.floor(fontSize_px * Math.max(scale, minScale)) + "px";
        if (scale < minScale) name.style.whiteSpace = "";

        // smaller text would move up into the line above: keep the bottom of the name where it was, close to the recipe
        const marginTop_px = parseFloat(getComputedStyle(name).marginTop);
        name.style.marginTop = (marginTop_px + bottom_px - (name.offsetTop + name.offsetHeight)) + "px";
      }
    }
    catch (err) {
      console.log("Karl-Isis: fitting cocktail name failed, keeping the CSS layout:", err);
      name.style.fontSize = "";
      name.style.marginTop = "";
      name.style.whiteSpace = "";
    }
  }

  // 3D flip of the content area: turn the current screen away (edge on), swap screens, turn the new screen in
  flipToScreen(screenDoc: Element, allScreens: NodeListOf<Element>) {
    const content = document.querySelector<HTMLElement>(".content.area")!;
    const perspective = 2500;

    // start values set first: the perspective must not be tweened, the rotation starts flat
    gsap.set(content, { rotationY: 0, transformPerspective: perspective });

    gsap.timeline()
      .to(content, { rotationY: 90, duration: 0.5, ease: "power2.in" })
      .call(() => {
        // edge on, nothing visible: swap screens without any fade
        for (const s of allScreens) {
          s.classList.remove("visible");
          s.classList.add("invisible");
        }
        screenDoc.classList.remove("invisible");
        screenDoc.classList.add("visible");

        gsap.set(allScreens, { opacity: 0, zIndex: 0 });
        gsap.set(screenDoc, { opacity: 1, zIndex: 1000 });

        this.fitCocktailName(screenDoc);
      })
      .set(content, { rotationY: -90 })                  // a set inside the timeline, not fromTo: fromTo would apply -90 right away
      .to(content, { rotationY: 0, duration: 0.5, ease: "power2.out" })
      .set(content, { clearProps: "transform" });       // no lasting transform on the content area
  }

  showScreen(screen: string) {
    console.log("Showing screen '" + screen + "'...");

    const allScreens = document.querySelectorAll(".screen1, .screen2, .screen3, .screen3a, .screen4, .screen5");
    const screenDoc = document.getElementsByClassName(screen)[0];

    // cocktail ready: flip the content area to its "back side" instead of the soft fade, so nobody misses it.
    // if anything goes wrong here, fall back to the fade below
    if (screen == "screen5") {
      try {
        this.flipToScreen(screenDoc, allScreens);
        return;
      }
      catch (err) {
        console.log("Karl-Isis: flip to screen5 failed, fading instead:", err);
        gsap.set(".content.area", { clearProps: "transform" });
      }
    }

    // make new screen visible first
    screenDoc.classList.remove("invisible");
    screenDoc.classList.add("visible");

    // long cocktail names: shrink to one line. only measurable now that the screen is visible
    this.fitCocktailName(screenDoc);

    gsap.set(screenDoc, { zIndex: 1000 });
    gsap.set(allScreens, { zIndex: 0 });

    // fade out all screen (this should exclude the new screen... but hey... works)
    gsap.fromTo(allScreens, { opacity: 1 }, { opacity: 0, duration: 1, onComplete: () => { } });

    // fade in new screen and make all others permanently invisible afterwards
    gsap.fromTo(screenDoc, { opacity: 0 }, { opacity: 1, duration: 1, onComplete: () => {
      
      for (const s of allScreens) {
        s.classList.remove("visible");
        s.classList.add("invisible");
      }

      screenDoc.classList.remove("invisible");
      screenDoc.classList.add("visible");

    } });

    /*switch (screen) {
      case "start":

        break;

        default:
          console.log("trying to switch to undefined screen:", screen);
          break;
    }*/
  }

  async setup(): Promise<void> {
    console.log("Animation...");

    // reotare logos
    gsap.to(".content .screen3 .logo, .content .screen3a .logo", {rotation: 360, transformOrigin: "center", ease: "none", duration: 3, repeat: -1});

    // rotate heard around y
    gsap.to(".content .screen5 .logo", { rotationY: 360, transformOrigin: "center", ease: "none", duration: 3, repeat: -1});

    // start drink fill animation
    gsap
    .timeline({
      repeat: -1,
      defaults: { ease: "none", duration: 3 }
    })
      .from("#stop5", { attr: { offset: 0 } })
      .to("#stop5", {attr: { offset: 1 } });
  }

  // run
  run(): void {
  }
}

// go!
const app = new Application(socket);
await app.setup();
app.run();
