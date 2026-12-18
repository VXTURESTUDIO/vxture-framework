/** Product business configuration only; never credentials or platform entitlements. */
export type ConfigurationValue = string | number | boolean | readonly string[];
export type ConfigurationValues = Readonly<Record<string, ConfigurationValue>>;
export type ConfigurationMerge = "replace" | "min" | "max" | "and" | "or" | "intersection";
export interface ConfigurationDefinition {
  readonly type: "string" | "number" | "boolean" | "enum" | "set";
  readonly default: ConfigurationValue;
  readonly merge: ConfigurationMerge;
  readonly layers: readonly string[];
  readonly consumer: string;
  readonly timing: "display" | "next_execution" | "current_fence";
  readonly min?: number;
  readonly max?: number;
  readonly options?: readonly string[];
}
export interface ConfigurationRegistry { readonly revision: string; readonly definitions: Readonly<Record<string, ConfigurationDefinition>> }
export interface ConfigurationLayer { readonly level: string; readonly scope: string; readonly revision: number; readonly values: ConfigurationValues }
export interface ConfigurationExplanation { readonly value: ConfigurationValue; readonly consumer: string; readonly timing: ConfigurationDefinition["timing"]; readonly chain: readonly { readonly level: string; readonly scope: string; readonly revision: number; readonly requested: ConfigurationValue; readonly effective: ConfigurationValue; readonly constrained: boolean }[] }
export interface EffectiveConfiguration { readonly schemaRevision: string; readonly values: ConfigurationValues; readonly explanations: Readonly<Record<string, ConfigurationExplanation>> }
const own=(o:object,k:string)=>Object.hasOwn(o,k);
const unsafeKey=(key:string)=>! /^[a-z][A-Za-z0-9_.-]{0,127}$/.test(key)||/(?:^|[_.-])(secret|password|token|credential|privatekey|clientid|productid|productcode|entitlement|subscription|seat)(?:$|[_.-])/i.test(key)||["__proto__","prototype","constructor"].includes(key);
export class ConfigurationError extends Error {
  constructor(readonly code:"invalid_schema"|"invalid_value"|"unknown_key"|"forbidden_layer"|"conflict"|"denied"|"unavailable"|"not_found"|"unchanged"|"unknown_outcome"){super("Configuration: "+code);}
}
export function configurationValue(definition:ConfigurationDefinition,value:unknown):ConfigurationValue{
  const d=definition;
  if(d.type==="boolean"){if(typeof value!=="boolean")throw new ConfigurationError("invalid_value");return value;}
  if(d.type==="number"){if(typeof value!=="number"||!Number.isFinite(value)||d.min!==undefined&&value<d.min||d.max!==undefined&&value>d.max)throw new ConfigurationError("invalid_value");return value;}
  if(d.type==="set"){
    if(!Array.isArray(value)||value.length>10000||value.some(v=>typeof v!=="string"||v.length>2048||d.options&&!d.options.includes(v))||new Set(value).size!==value.length)throw new ConfigurationError("invalid_value");
    return Object.freeze([...value].sort() as string[]);
  }
  if(typeof value!=="string"||value.length>(d.max??8192)||d.min!==undefined&&value.length<d.min||d.type==="enum"&&!d.options?.includes(value))throw new ConfigurationError("invalid_value");return value;
}
export function defineConfigurationRegistry(input:ConfigurationRegistry):ConfigurationRegistry{
  if(!input||typeof input.revision!=="string"||!input.revision.length||input.revision.length>128||!input.definitions||typeof input.definitions!=="object"||Array.isArray(input.definitions)||Object.keys(input.definitions).length>1000)throw new ConfigurationError("invalid_schema");
  const definitions:Record<string,ConfigurationDefinition>=Object.create(null);
  for(const [key,d]of Object.entries(input.definitions)){
    if(unsafeKey(key)||!d||!["string","number","boolean","enum","set"].includes(d.type)||!["replace","min","max","and","or","intersection"].includes(d.merge)||!Array.isArray(d.layers)||!d.layers.length||d.layers.some(l=>typeof l!=="string"||! /^[a-z][a-z0-9_-]{0,63}$/.test(l))||new Set(d.layers).size!==d.layers.length||typeof d.consumer!=="string"||!d.consumer.length||!["display","next_execution","current_fence"].includes(d.timing))throw new ConfigurationError("invalid_schema");
    if(["min","max"].includes(d.merge)&&d.type!=="number"||["and","or"].includes(d.merge)&&d.type!=="boolean"||d.merge==="intersection"&&d.type!=="set"||d.min!==undefined&&!Number.isFinite(d.min)||d.max!==undefined&&!Number.isFinite(d.max)||d.min!==undefined&&d.max!==undefined&&d.min>d.max||d.options!==undefined&&(!Array.isArray(d.options)||d.options.some(o=>typeof o!=="string")||new Set(d.options).size!==d.options.length))throw new ConfigurationError("invalid_schema");
    definitions[key]=Object.freeze({...d,layers:Object.freeze([...d.layers]),...(d.options?{options:Object.freeze([...d.options])}:{}),default:configurationValue(d,d.default)});
  }
  return Object.freeze({revision:input.revision,definitions:Object.freeze(definitions)});
}
export function validateConfigurationValues(registry:ConfigurationRegistry,level:string,raw:unknown):ConfigurationValues{
  if(!raw||typeof raw!=="object"||Array.isArray(raw))throw new ConfigurationError("invalid_value");
  const values:Record<string,ConfigurationValue>=Object.create(null);
  for(const [key,value]of Object.entries(raw)){
    if(!own(registry.definitions,key))throw new ConfigurationError("unknown_key");const d=registry.definitions[key]!;
    if(!d.layers.includes(level))throw new ConfigurationError("forbidden_layer");values[key]=configurationValue(d,value);
  }
  return Object.freeze(values);
}
const equal=(a:ConfigurationValue,b:ConfigurationValue)=>JSON.stringify(a)===JSON.stringify(b);
/** Layers are supplied in explicit low-to-high precedence order, not database row order. */
export function effectiveConfiguration(registry:ConfigurationRegistry,layers:readonly ConfigurationLayer[]):EffectiveConfiguration{
  const targets=new Set<string>();
  for(const l of layers){const key=JSON.stringify([l.level,l.scope]);if(targets.has(key)||!Number.isSafeInteger(l.revision)||l.revision<0)throw new ConfigurationError("invalid_value");targets.add(key);validateConfigurationValues(registry,l.level,l.values);}
  const values:Record<string,ConfigurationValue>=Object.create(null),explanations:Record<string,ConfigurationExplanation>=Object.create(null);
  for(const [key,d]of Object.entries(registry.definitions)){
    let value=d.default;const chain:{level:string;scope:string;revision:number;requested:ConfigurationValue;effective:ConfigurationValue;constrained:boolean}[]=[];
    for(const l of layers){if(!own(l.values,key))continue;const candidate=configurationValue(d,l.values[key]);
      switch(d.merge){case "replace":value=candidate;break;case "min":value=Math.min(value as number,candidate as number);break;case "max":value=Math.max(value as number,candidate as number);break;case "and":value=Boolean(value)&&Boolean(candidate);break;case "or":value=Boolean(value)||Boolean(candidate);break;case "intersection":value=Object.freeze((value as readonly string[]).filter(v=>(candidate as readonly string[]).includes(v)));break;}
      chain.push({level:l.level,scope:l.scope,revision:l.revision,requested:candidate,effective:value,constrained:!equal(candidate,value)});
    }
    values[key]=value;explanations[key]=Object.freeze({value,consumer:d.consumer,timing:d.timing,chain:Object.freeze(chain.map(step=>Object.freeze({...step,constrained:!equal(step.requested,value)})))});
  }
  return Object.freeze({schemaRevision:registry.revision,values:Object.freeze(values),explanations:Object.freeze(explanations)});
}
