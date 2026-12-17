export type ShellRecipe = "public" | "home" | "workspace" | "page" | "full" | "focus";
/** Application composition policies. Visual values are consumed from DS tokens. */
export function shellRecipe(recipe: ShellRecipe) {
  if (!["public", "home", "workspace", "page", "full", "focus"].includes(recipe)) throw new Error("Invalid shell recipe");
  return Object.freeze({ recipe, header: recipe === "public" ? "public" : "application", headerSize: recipe === "public" ? "xl" : "md", footer: recipe === "public", sidebar: recipe === "workspace", content: recipe === "focus" || recipe === "full" ? "canvas" : "flow" });
}
export type ShellPanelKey = "launcher" | "scope" | "account" | "locale" | "navigation" | "search";
export function nextShellPanel(current: ShellPanelKey | null, key: ShellPanelKey, open: boolean, blocked = false): ShellPanelKey | null {
  if (!["launcher", "scope", "account", "locale", "navigation", "search"].includes(key)) throw new Error("Invalid shell panel");
  return blocked ? null : open ? key : current === key ? null : current;
}
/** Persistent task evidence wins the dock. Auxiliary content falls back to DS Drawer. */
export function shellAuxiliaryPlacement(input: { readonly requested: "dock" | "drawer" | "page" | "embedded"; readonly preserveInspector?:boolean; readonly inspector: boolean; readonly available: number; readonly panelWidth: number; readonly minimumMain: number }) {
  if (!["dock", "drawer", "page", "embedded"].includes(input.requested) || [input.available, input.panelWidth, input.minimumMain].some(v => !Number.isFinite(v) || v < 0)) throw new Error("Invalid shell region budget");
  if(input.preserveInspector && input.inspector && ["dock","drawer"].includes(input.requested))return "page";
  if(input.requested==="embedded")return input.available<input.minimumMain+input.panelWidth?"page":"embedded";
  if (input.requested !== "dock") return input.requested;
  return input.inspector || input.available < input.panelWidth + input.minimumMain ? "drawer" : "dock";
}

/** Width preference is a request; preserve the main task before overlay fallback. */
export function shellAuxiliaryLayout(input:{requested:"dock"|"drawer"|"page"|"embedded";width:"narrow"|"wide";inspector:boolean;preserveInspector?:boolean;available:number;narrowWidth:number;wideWidth:number;minimumMain:number}){
 if(!["narrow","wide"].includes(input.width)||[input.narrowWidth,input.wideWidth].some(v=>!Number.isFinite(v)||v<=0)||input.wideWidth<input.narrowWidth)throw Error("Invalid auxiliary width");
 const width=input.width==="wide"&&input.available<input.minimumMain+input.wideWidth&&input.available>=input.minimumMain+input.narrowWidth?"narrow":input.width;
 const presentation=shellAuxiliaryPlacement({...input,panelWidth:width==="wide"?input.wideWidth:input.narrowWidth});
 return Object.freeze({presentation,width,reason:input.inspector&&input.preserveInspector?"persistent-inspector":presentation!==input.requested?"insufficient-space":width!==input.width?"narrow-fit":"requested"});
}
