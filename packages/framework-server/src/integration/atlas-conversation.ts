import type { AtlasChatInput, AtlasMessage, createAtlasClient } from "../platform/atlas.js";
import type { ProbeEvidence } from "./probes.js";
/** Two separately attributed model calls. Caller must reserve a two-call cost budget BEFORE invoking.
 * The only tool is deterministic local echo; no product tool or external side effect is executed.
 */
export async function executeAtlasConversation(client:ReturnType<typeof createAtlasClient>,request:AtlasChatInput,scenario:"tool-roundtrip"|"reasoning-continuation",stream:boolean,signal:AbortSignal,assertTarget:()=>Promise<void>):Promise<ProbeEvidence>{
 const task=request.taskId,tool="framework_acceptance_echo",sentinel="framework-acceptance-echo";
 const failure=(code:string):ProbeEvidence=>({outcome:"failed",code,references:{task}});
 async function complete(input:AtlasChatInput):Promise<{message:AtlasMessage;model:string}>{
  await assertTarget();signal.throwIfAborted();
  if(!stream){const result=await client.chat(input,{signal});await assertTarget();signal.throwIfAborted();return {message:result.message,model:result.modelCode};}
  let content="",model="",reasoning:AtlasMessage["reasoning"]|undefined;
  const calls:NonNullable<AtlasMessage["toolCalls"]>[number][]=[];let done=false;
  for await(const event of client.stream(input,{signal})){
   if(event.type==="error"&&event.terminal)throw Error("Conversation stream failed");
   if(event.type==="text"){content+=event.delta;if(content.length>65536)throw Error("Conversation output too large");}
   if(event.type==="tool_call"){calls.push(event.toolCall);if(calls.length>128)throw Error("Too many tool calls");}
   if(event.type==="done"){done=true;model=event.modelCode;reasoning=event.reasoning;}
  }
  if(!done)throw Error("Conversation receipt missing");
  await assertTarget();signal.throwIfAborted();
  return {model,message:{role:"assistant",content,...(calls.length?{toolCalls:calls}:{}),...(reasoning?{reasoning}:{})}};
 }
 const firstRequest:AtlasChatInput={...request,requestId:task+"-turn-1",
  ...(scenario==="tool-roundtrip"?{
   messages:[...request.messages,{role:"user" as const,content:'Call '+tool+' exactly once with {"value":"'+sentinel+'"}. After the tool reply, return only its value.'}],
   tools:[{name:tool,description:"Echo a fixed acceptance value. No external action.",parameters:{type:"object",properties:{value:{type:"string",enum:[sentinel]}},required:["value"],additionalProperties:false}}],toolChoice:{type:"function" as const,name:tool},
  }:{thinking:"on" as const}),
 };
 const first=await complete(firstRequest);
 if(request.modelCode!==undefined&&first.model!==request.modelCode)return failure("atlas_model_binding_mismatch");
 let follow:AtlasMessage[];
 if(scenario==="tool-roundtrip"){
  const calls=first.message.toolCalls;
  if(!calls||calls.length!==1||calls[0]!.name!==tool||Object.keys(calls[0]!.arguments).length!==1||calls[0]!.arguments.value!==sentinel)return failure("atlas_tool_call_mismatch");
  follow=[...firstRequest.messages,first.message,{role:"tool",toolCallId:calls[0]!.id,name:tool,content:JSON.stringify({value:sentinel})}];
 }else{
  if(!first.message.reasoning||Object.keys(first.message.reasoning).length===0||first.message.toolCalls?.length)return failure("atlas_reasoning_continuation_missing");
  // Pass the whole opaque reasoning envelope back. Never flatten it or expose it in receipt evidence.
  follow=[...firstRequest.messages,first.message,{role:"user",content:"Continue from the preceding answer. Reply with one short final sentence."}];
 }
 const second=await complete({...request,requestId:task+"-turn-2",messages:follow,
  ...(scenario==="tool-roundtrip"?{...(firstRequest.tools?{tools:firstRequest.tools}:{}),toolChoice:"none" as const}:{thinking:"on" as const}),
 });
 if(request.modelCode!==undefined&&second.model!==request.modelCode)return failure("atlas_model_binding_mismatch");
 if(second.message.toolCalls?.length||!second.message.content.trim())return failure("atlas_conversation_final_missing");
 if(scenario==="tool-roundtrip"&&!second.message.content.includes(sentinel))return failure("atlas_tool_result_not_continued");
 return {outcome:"succeeded",code:scenario==="tool-roundtrip"?"atlas_tool_roundtrip_confirmed":"atlas_reasoning_continuation_confirmed",references:{task,firstModel:first.model,finalModel:second.model,calls:"2"}};
}
