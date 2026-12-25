import {useState} from 'react';
import {Button,Icon,DropdownMenu,DropdownMenuTrigger,DropdownMenuContent,DropdownMenuRadioGroup,DropdownMenuRadioItem,
 Popover,PopoverTrigger,PopoverContent,Input,Field,FieldLabel,FieldDescription,Checkbox,ShellPanelSection} from '@vxture/design-system';
import {AI_CONFIRMATION_MODES,parseAiExecutionOptions,type AiExecutionOptions,type AiConfirmationMode} from '../contracts/index.js';

export interface AiExecutionControls {
 readonly value:AiExecutionOptions;
 /** Framework-owned menu copy. Defaults to English. */
 readonly modeLocale?:'en'|'zh-CN';
 readonly disabledModes?:readonly AiConfirmationMode[];
 /** @deprecated Use disabledModes. Omitted legacy entries remain disabled and legacy copy is ignored. */
 readonly modes?:readonly {readonly value:AiConfirmationMode;readonly label:string;readonly description:string;readonly disabled?:boolean}[];
 readonly skills:readonly {readonly id:string;readonly label:string;readonly description:string;readonly disabled?:boolean}[];
 readonly labels:{/** @deprecated Framework provides the mode label. */ readonly mode?:string;readonly skills:string;readonly search:string;readonly empty:string;readonly clear:string};
 readonly onChange:(value:AiExecutionOptions)=>void;
}
const confirmationCopy = {
 en: {
  menu: 'Confirmation mode',
  ask_always: {label:'Confirm each action', description:'Confirm each AI business action. Chat messages send directly.'},
  ask_high_risk: {label:'Confirm high-risk actions', description:'Authorized low-risk business actions run directly. High-risk business actions require confirmation.'},
  autonomous: {label:'Autonomous', description:'Run business actions within existing permissions and honor mandatory server-side confirmation.'},
 },
 'zh-CN': {
  menu: '\u786e\u8ba4\u6a21\u5f0f',
  ask_always: {label:'\u9010\u9879\u786e\u8ba4', description:'AI \u6bcf\u9879\u4e1a\u52a1\u64cd\u4f5c\u90fd\u7531\u4f60\u786e\u8ba4\uff0c\u666e\u901a\u6d88\u606f\u76f4\u63a5\u53d1\u9001\u3002'},
  ask_high_risk: {label:'\u98ce\u9669\u786e\u8ba4', description:'\u5df2\u6388\u6743\u7684\u4f4e\u98ce\u9669\u4e1a\u52a1\u64cd\u4f5c\u76f4\u63a5\u6267\u884c\uff0c\u9ad8\u98ce\u9669\u4e1a\u52a1\u64cd\u4f5c\u5148\u786e\u8ba4\u3002'},
  autonomous: {label:'\u81ea\u4e3b\u6267\u884c', description:'AI \u5728\u5df2\u6709\u6743\u9650\u5185\u6267\u884c\u4e1a\u52a1\u64cd\u4f5c\uff0c\u4ecd\u987b\u9075\u5b88\u670d\u52a1\u7aef\u5f3a\u5236\u786e\u8ba4\u3002'},
 },
} as const;

export function isModeEnabled(config:AiExecutionControls,mode:AiConfirmationMode):boolean {
 return AI_CONFIRMATION_MODES.includes(mode) && !config.disabledModes?.includes(mode) &&
  (config.modes === undefined || config.modes.some(item=>item.value===mode && !item.disabled));
}

export function AiModeMenu({config,disabled}:{readonly config:AiExecutionControls;readonly disabled:boolean}){
 const [open,setOpen]=useState(false);
 const copy=confirmationCopy[config.modeLocale??'en'];
 const current=copy[config.value.confirmationMode].label;
 return <DropdownMenu open={open} onOpenChange={setOpen}>
  <DropdownMenuTrigger render={<Button variant="ghost" size="sm" disabled={disabled} aria-label={copy.menu+': '+current}>
   <Icon name="list-checks" size="sm"/>{current}<Icon name="chevron-down" size="sm"/>
  </Button>}/>
  <DropdownMenuContent align="start" width="lg">
   <DropdownMenuRadioGroup value={config.value.confirmationMode} onValueChange={value=>{
    const mode=AI_CONFIRMATION_MODES.find(mode=>mode===value);
    if(disabled||!mode||!isModeEnabled(config,mode))return;
    config.onChange(parseAiExecutionOptions({...config.value,confirmationMode:mode}));
   }}>
    {AI_CONFIRMATION_MODES.map(mode=><DropdownMenuRadioItem key={mode} value={mode} disabled={!isModeEnabled(config,mode)} onClick={()=>setOpen(false)}>
     <span><span className="text-label-small">{copy[mode].label}</span><span className="block text-body-small text-muted-foreground">{copy[mode].description}</span></span>
    </DropdownMenuRadioItem>)}
   </DropdownMenuRadioGroup>
  </DropdownMenuContent>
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
