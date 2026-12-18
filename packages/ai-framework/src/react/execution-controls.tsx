import {useState} from 'react';
import {Button,Icon,DropdownMenu,DropdownMenuTrigger,DropdownMenuContent,DropdownMenuRadioGroup,DropdownMenuRadioItem,
 Popover,PopoverTrigger,PopoverContent,Input,Field,FieldLabel,FieldDescription,Checkbox,ShellPanelSection} from '@vxture/design-system';
import {parseAiExecutionOptions,type AiExecutionOptions,type AiConfirmationMode} from '../contracts/index.js';

export interface AiExecutionControls {
 readonly value:AiExecutionOptions;
 readonly modes:readonly {readonly value:AiConfirmationMode;readonly label:string;readonly description:string;readonly disabled?:boolean}[];
 readonly skills:readonly {readonly id:string;readonly label:string;readonly description:string;readonly disabled?:boolean}[];
 readonly labels:{readonly mode:string;readonly skills:string;readonly search:string;readonly empty:string;readonly clear:string};
 readonly onChange:(value:AiExecutionOptions)=>void;
}
export function AiModeMenu({config,disabled}:{readonly config:AiExecutionControls;readonly disabled:boolean}){
 const [open,setOpen]=useState(false);
 const current=config.modes.find(item=>item.value===config.value.confirmationMode);
 return <DropdownMenu open={open} onOpenChange={setOpen}><DropdownMenuTrigger render={<Button variant="ghost" size="sm" disabled={disabled} aria-label={config.labels.mode+': '+(current?.label??'')}><Icon name="list-checks" size="sm"/>{current?.label}<Icon name="chevron-down" size="sm"/></Button>}/>
  <DropdownMenuContent align="start" width="lg"><DropdownMenuRadioGroup value={config.value.confirmationMode} onValueChange={value=>{if(disabled||!config.modes.some(item=>item.value===value&&!item.disabled))return;config.onChange(parseAiExecutionOptions({...config.value,confirmationMode:value}));}}>
   {config.modes.map(item=><DropdownMenuRadioItem key={item.value} value={item.value} disabled={item.disabled} onClick={()=>setOpen(false)}><span><span className="text-label-small">{item.label}</span><span className="block text-body-small text-muted-foreground">{item.description}</span></span></DropdownMenuRadioItem>)}
  </DropdownMenuRadioGroup></DropdownMenuContent>
 </DropdownMenu>;
}
export function AiSkillPicker({config,disabled}:{readonly config:AiExecutionControls;readonly disabled:boolean}){
 const [query,setQuery]=useState(''),skills=config.skills.filter(item=>(item.label+' '+item.description).toLowerCase().includes(query.toLowerCase()));
 return <Popover><PopoverTrigger render={<Button type="button" variant="ghost" size="sm" disabled={disabled} aria-label={config.labels.skills}><Icon name="magic-wand" size="sm"/>{config.labels.skills}{config.value.skillIds.length?' \u00b7 '+config.value.skillIds.length:''}</Button>}/>
  <PopoverContent width="lg" align="start" aria-label={config.labels.skills}>
   <Input value={query} aria-label={config.labels.search} placeholder={config.labels.search} onChange={event=>setQuery(event.target.value)}/>
   <ShellPanelSection title={config.labels.skills}>{skills.map(item=><Field key={item.id} orientation="horizontal"><Checkbox id={'ai-skill-'+item.id} checked={config.value.skillIds.includes(item.id)} disabled={disabled||item.disabled||config.value.skillIds.length>=8&&!config.value.skillIds.includes(item.id)} onCheckedChange={checked=>{if(disabled||item.disabled)return;const skillIds=checked?[...config.value.skillIds.filter(id=>id!==item.id),item.id]:config.value.skillIds.filter(id=>id!==item.id);config.onChange(parseAiExecutionOptions({...config.value,skillIds}));}}/><span><FieldLabel htmlFor={'ai-skill-'+item.id}>{item.label}</FieldLabel><FieldDescription>{item.description}</FieldDescription></span></Field>)}</ShellPanelSection>
   {!skills.length&&<p className="text-body-small text-muted-foreground">{config.labels.empty}</p>}
   {!!config.value.skillIds.length&&<Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={()=>config.onChange({...config.value,skillIds:[]})}>{config.labels.clear}</Button>}
  </PopoverContent>
 </Popover>;
}
