import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ConversationComposerActions,FileTrigger,Icon,InputGroupAddon,ShellPanelRow,Stack} from '@vxture/design-system';
import {parseAiAttachments,sameScope,type AiAttachment} from '../contracts/index.js';
import type {AiController} from '../controller/index.js';

/** Host supplies actual upload/removal ports. This view never uploads on mount or reads credentials. */
export interface AiAttachmentControls {
 readonly accept:string;readonly maxFiles:number;readonly maxBytes:number;
 readonly labels:{readonly upload:string;readonly uploading:string;readonly remove:string;readonly failed:string;readonly limit:string;readonly hint:string};
 upload(files:readonly File[],signal:AbortSignal):Promise<readonly AiAttachment[]>;
 remove?(file:AiAttachment,signal:AbortSignal):Promise<void>;
}
export function AiAttachmentRows({files,remove,disabled=false,label='Remove attachment'}:{readonly files:readonly AiAttachment[];readonly remove?:(file:AiAttachment)=>void;readonly disabled?:boolean;readonly label?:string}){
 return <Stack gap="xs" className="w-full min-w-0">{files.map(file=><ShellPanelRow key={file.id} icon="file-text" label={file.name} value={Math.ceil(file.bytes/1024)+' KB'} trailingIcon={remove?'x':undefined} chevron={false} aria-label={remove?label+': '+file.name:undefined} disabled={disabled} onClick={remove?()=>remove(file):undefined}/>)}</Stack>;
}
export function AiAttachmentComposer({controller,config,disabled,onBusy,children,trailing}:{readonly controller:AiController;readonly config:AiAttachmentControls;readonly disabled:boolean;readonly onBusy:(busy:boolean)=>void;readonly children:ReactNode;readonly trailing:ReactNode}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),abort=useRef<AbortController|null>(null);
 useEffect(()=>()=>{abort.current?.abort();onBusy(false);},[onBusy]);
 const files=controller.getSnapshot().draft.attachments??[],l=config.labels;
 const operation=async(action:(signal:AbortSignal)=>Promise<readonly AiAttachment[]>)=>{
  if(disabled||abort.current)return;const task=new AbortController(),before=controller.getSnapshot();abort.current=task;setBusy(true);onBusy(true);setError('');
  try{const next=parseAiAttachments(await action(task.signal)),current=controller.getSnapshot();if(task.signal.aborted||current.access!=='ready'||!sameScope(before.scope,current.scope)||current.conversationId!==before.conversationId)return;controller.setAttachments(next);}
  catch{if(!task.signal.aborted)setError(l.failed);}
  finally{if(abort.current===task){abort.current=null;if(!task.signal.aborted){setBusy(false);onBusy(false);}}}
 };
 const select=(picked:readonly File[])=>{
  if(disabled||busy)return;
  if(files.length+picked.length>config.maxFiles||picked.some(file=>!file.size||file.size>config.maxBytes)){setError(l.limit);return;}
  void operation(async signal=>{const uploaded=parseAiAttachments(await config.upload(picked,signal));if(uploaded.length!==picked.length)throw Error('Incomplete upload');return [...files,...uploaded];});
 };
 return <>
  {!!files.length&&<InputGroupAddon align="block-start"><AiAttachmentRows files={files} disabled={disabled||busy} label={l.remove} remove={file=>void operation(async signal=>{await config.remove?.(file,signal);return files.filter(item=>item.id!==file.id);})}/></InputGroupAddon>}
  {(busy||error)&&<InputGroupAddon align="block-start"><span className="text-body-small text-muted-foreground" role={error?'alert':'status'}>{error||l.uploading}</span></InputGroupAddon>}
  <ConversationComposerActions trailing={trailing} leading={<><FileTrigger variant="ghost" size="icon-default" title={l.hint} disabled={disabled||busy||files.length>=config.maxFiles} accept={config.accept} multiple onSelect={select}><Icon name="plus" size="sm"/><span className="sr-only">{l.upload}</span></FileTrigger>{children}</>}/>
 </>;
}
