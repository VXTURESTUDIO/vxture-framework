/** Page intent and preferred presentation are independent dimensions. */
export type AiIntent='conversation'|'assist'|'coauthor'|'execution';
export type AiPresentation='dock'|'drawer'|'page'|'embedded';
export function aiPageProfile(kind:'home'|'collection'|'detail'|'edit'|'configuration'|'execution'|'monitor'|'assistant',coauthor=false){
 const profiles={home:{intent:'conversation',presentation:'dock'},collection:{intent:'assist',presentation:'dock'},detail:{intent:'assist',presentation:'dock'},edit:{intent:coauthor?'coauthor':'assist',presentation:coauthor?'embedded':'drawer'},configuration:{intent:'assist',presentation:'drawer'},execution:{intent:'execution',presentation:'drawer'},monitor:{intent:'assist',presentation:'dock'},assistant:{intent:'conversation',presentation:'page'}} as const;
 if(!Object.hasOwn(profiles,kind))throw Error('Invalid AI page profile');return Object.freeze({...profiles[kind],automaticSend:false,closeCancels:false,inspectorPriority:true});
}
