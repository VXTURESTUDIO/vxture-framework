import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ThemeProvider, Button } from '@vxture/design-system';
import { AiPanel, AiWorkspace,type AiExecutionControls,type AiAttachmentControls } from '../../packages/ai-framework/src/react';
import type {AiExecutionOptions} from '../../packages/ai-framework/src/contracts';
import { createAiController } from '../../packages/ai-framework/src/controller';

const scope = {productId:'test',deploymentId:'local',plane:'customer' as const,key:'space',generation:1};
const attachmentConfig=(upload:AiAttachmentControls['upload'],remove=vi.fn(async()=>{})):AiAttachmentControls=>({accept:'.txt,.md',maxFiles:4,maxBytes:262144,labels:{upload:'Upload files',uploading:'Uploading files',remove:'Remove file',failed:'Upload failed',limit:'File limit',hint:'Text files only'},upload,remove});
it('uploads real selected files before allowing a file-only submission and never edits the prompt',async()=>{
 const controller=createAiController(scope),submit=vi.fn(),user=userEvent.setup(),uploaded={id:'uploaded',name:'notes.txt',mediaType:'text/plain',bytes:5};let resolve!:(files:readonly typeof uploaded[])=>void;
 const upload=vi.fn(()=>new Promise<readonly typeof uploaded[]>(r=>{resolve=r;}));const {container}=render(<ThemeProvider><AiPanel controller={controller} agentName="Agent" now={1} createIntent={()=>'files-intent'} attachments={attachmentConfig(upload)} voicePlaceholder={{label:'Voice input, planned',hint:'Not implemented'}} onSubmit={submit}/></ThemeProvider>);
 const voice=screen.getByRole('button',{name:'Voice input, planned'}),send=screen.getByRole('button',{name:'Send message'});
 expect(voice).toHaveAttribute('aria-disabled','true');
 expect(voice.nextElementSibling).toBe(send);
 expect(voice.parentElement).toBe(send.parentElement);
 expect(voice.parentElement).not.toContainElement(screen.getByRole('button',{name:'Upload files'}));
 const file=new File(['hello'],'notes.txt',{type:'text/plain'});await user.upload(container.querySelector('input[type=file]')!,file);expect(upload).toHaveBeenCalledWith([file],expect.any(AbortSignal));expect(screen.getByRole('status')).toHaveTextContent('Uploading files');expect(screen.getByRole('button',{name:'Send message'})).toBeDisabled();await act(async()=>resolve([uploaded]));expect(screen.getByRole('textbox',{name:'Message'})).toHaveValue('');expect(await screen.findByRole('button',{name:'Remove file: notes.txt'})).toBeEnabled();await user.click(screen.getByRole('button',{name:'Voice input, planned'}));expect(submit).not.toHaveBeenCalled();await user.click(screen.getByRole('button',{name:'Send message'}));expect(submit.mock.calls[0][0].command).toMatchObject({text:'',attachments:[uploaded]});expect(screen.getByRole('button',{name:'Upload files'})).toBeDisabled();
});
it('shows the conversation without internal records or a completed badge',()=>{
 const controller=createAiController(scope);
 const {getByRole}=render(<ThemeProvider><AiPanel controller={controller} agentName="Agent" now={1} createIntent={()=>'intent'} onSubmit={vi.fn()}/></ThemeProvider>);
 act(()=>controller.installRun(controller.currentToken(),{
  schemaVersion:1,scope,conversationId:'c',runId:'r',revision:1,status:'succeeded',lastSeq:0,cursor:null,
  modelCompleted:true,cancellation:'none',confirmation:null,artifacts:[],
  messages:[
   {id:'m1',revision:1,role:'user',state:'complete',text:'Hi'},
   {id:'m2',revision:1,role:'system',state:'complete',text:'Internal task reference'},
   {id:'m3',revision:1,role:'assistant',state:'complete',text:'Hello'},
   {id:'m4',revision:1,role:'system',state:'complete',text:'Provider receipt'},
  ],
 }));
 const log=getByRole('log');
 expect(log).toHaveTextContent('Hi');
 expect(log).toHaveTextContent('Hello');
 expect(log).not.toHaveTextContent(/Internal task reference|Provider receipt|Completed/);
 expect(controller.getSnapshot().run?.snapshot.messages).toHaveLength(4);
});
it('failed uploads preserve text, enforce file limits and remove through the host before updating references',async()=>{
 const controller=createAiController(scope),user=userEvent.setup(),upload=vi.fn(async()=>{throw Error();}),remove=vi.fn(async()=>{}),file={id:'one',name:'ready.txt',mediaType:'text/plain',bytes:5};controller.edit('Keep draft');controller.setAttachments([file]);const {container}=render(<ThemeProvider><AiPanel controller={controller} agentName="Agent" now={1} createIntent={()=>'files'} attachments={attachmentConfig(upload,remove)} onSubmit={vi.fn()}/></ThemeProvider>);
 await user.upload(container.querySelector('input[type=file]')!,new File(['try'],'failed.txt',{type:'text/plain'}));expect(await screen.findByRole('alert')).toHaveTextContent('Upload failed');expect(screen.getByRole('textbox',{name:'Message'})).toHaveValue('Keep draft');expect(controller.getSnapshot().draft.attachments).toEqual([file]);await user.click(screen.getByRole('button',{name:'Remove file: ready.txt'}));await waitFor(()=>expect(controller.getSnapshot().draft.attachments).toEqual([]));expect(remove).toHaveBeenCalledWith(file,expect.any(AbortSignal));await user.upload(container.querySelector('input[type=file]')!,new File(['x'.repeat(262145)],'large.txt',{type:'text/plain'}));expect(await screen.findByRole('alert')).toHaveTextContent('File limit');expect(upload).toHaveBeenCalledTimes(1);
});
it('confirmation mode and skill picker change request settings, not prompt text, and lock after submission',async()=>{
 const controller=createAiController(scope),submit=vi.fn(),user=userEvent.setup();
 function Fixture(){const [value,onChange]=useState<AiExecutionOptions>({confirmationMode:'ask_always',skillIds:[]});const config:AiExecutionControls={value,onChange,skills:[{id:'summarize',label:'Summarize',description:'Read current material'}],labels:{skills:'Skills',search:'Search skills',empty:'No skills',clear:'Clear skills'}};return <ThemeProvider><AiPanel controller={controller} execution={config} agentName="Agent" now={1} createIntent={()=>'settings-intent'} onSubmit={submit}/></ThemeProvider>;}
 render(<Fixture/>);await user.click(screen.getByRole('button',{name:'Confirmation mode: Confirm each action'}));await user.click(await screen.findByRole('menuitemradio',{name:/Autonomous/}));expect(screen.getByRole('button',{name:'Confirmation mode: Autonomous'})).toBeEnabled();await waitFor(()=>expect(screen.queryByRole('menu')).not.toBeInTheDocument());
 await user.click(screen.getByRole('button',{name:'Skills',exact:true}));await user.click(await screen.findByRole('checkbox',{name:'Summarize'}));await user.keyboard('{Escape}');await waitFor(()=>expect(screen.queryByRole('checkbox')).not.toBeInTheDocument());
 const input=screen.getByRole('textbox',{name:'Message'});expect(input).toHaveValue('');await user.type(input,'Keep this prompt');await user.click(screen.getByRole('button',{name:'Send message'}));expect(submit.mock.calls[0][0].command).toMatchObject({text:'Keep this prompt',options:{confirmationMode:'autonomous',skillIds:['summarize']}});expect(screen.getByRole('button',{name:'Skills',exact:true})).toBeDisabled();expect(screen.getByRole('button',{name:'Confirmation mode: Autonomous'})).toBeDisabled();
});
it('keeps the three standard choices visible and prevents disabled modes from being submitted',async()=>{
 const controller=createAiController(scope), submit=vi.fn(), onChange=vi.fn(), user=userEvent.setup();
 controller.edit('Keep this draft');
 const config:AiExecutionControls={
  value:{confirmationMode:'autonomous',skillIds:[]},
  modeLocale:'zh-CN',disabledModes:['autonomous'],skills:[],
  modes:[
   {value:'autonomous',label:'\u65e7\u6807\u7b7e',description:'\u65e7\u8bf4\u660e'},
   {value:'ask_always',label:'\u65e7\u540d\u79f0',description:'\u65e7\u89c4\u5219'},
  ],
  labels:{mode:'\u65e7\u83dc\u5355',skills:'\u6280\u80fd',search:'\u641c\u7d22\u6280\u80fd',empty:'\u6682\u65e0\u6280\u80fd',clear:'\u6e05\u9664\u9009\u62e9'},
  onChange,
 };
 render(<ThemeProvider><AiPanel controller={controller} execution={config} agentName="Agent" now={1}
  createIntent={()=>'settings-intent'} onSubmit={submit}/></ThemeProvider>);
 expect(screen.getByRole('button',{name:'Send message'})).toBeDisabled();
 await user.click(screen.getByRole('button',{name:'\u786e\u8ba4\u6a21\u5f0f: \u81ea\u4e3b\u6267\u884c'}));
 const choices=await screen.findAllByRole('menuitemradio');
 expect(choices).toHaveLength(3);
 expect(choices[0]).toHaveAccessibleName(/^\u9010\u9879\u786e\u8ba4/);
 expect(choices[1]).toHaveAccessibleName(/^\u98ce\u9669\u786e\u8ba4/);
 expect(choices[2]).toHaveAccessibleName(/^\u81ea\u4e3b\u6267\u884c/);
 expect(choices[1]).toHaveAttribute('aria-disabled','true');
 expect(choices[2]).toHaveAttribute('aria-disabled','true');
 expect(screen.queryByText(/\u65e7/)).not.toBeInTheDocument();
 await user.click(choices[2]);
 expect(onChange).not.toHaveBeenCalled();
 expect(submit).not.toHaveBeenCalled();
 await user.click(choices[0]);
 expect(onChange).toHaveBeenCalledWith({confirmationMode:'ask_always',skillIds:[]});
});
it('workspace projects current task and products without execution and clears all content on revoked access',()=>{
 const controller=createAiController(scope),open=vi.fn();
 const {rerender}=render(<ThemeProvider><AiWorkspace controller={controller} onArtifact={open}/></ThemeProvider>);
 expect(screen.getByText('Your work will stay here')).toBeInTheDocument();
 act(()=>controller.installRun(controller.currentToken(),{schemaVersion:1,scope,conversationId:'c',runId:'r',revision:1,status:'succeeded',lastSeq:0,cursor:null,modelCompleted:true,cancellation:'none',confirmation:null,messages:[{id:'m',revision:1,role:'user',state:'complete',text:'Review current delivery'}],artifacts:[{id:'a',revision:1,state:'ready',title:'Action plan',reference:'plan:r'}]}));
 expect(screen.getByText('Review current delivery')).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:/Action plan/}));expect(open).toHaveBeenCalledWith('plan:r');
 rerender(<ThemeProvider><AiWorkspace controller={controller} artifactContent={<p>Trusted artifact content</p>}/></ThemeProvider>);expect(screen.getByText('Trusted artifact content')).toBeInTheDocument();
 act(()=>controller.setAccess('denied'));expect(screen.queryByText('Trusted artifact content')).not.toBeInTheDocument();expect(screen.queryByText('Review current delivery')).not.toBeInTheDocument();
});
it('compact shared chrome and integrated composer retain IME, newline and unknown-result protection',()=>{
  const controller=createAiController(scope), submit=vi.fn();
  const {container}=render(<ThemeProvider><AiPanel controller={controller} agentName="Agent" now={1} createIntent={()=>'intent'} onSubmit={submit}
    contextLabel="Current record" headerLeadingActions={<Button aria-label="Widen">Width</Button>}/></ThemeProvider>);
  expect(screen.getByRole('heading',{level:2,name:'Agent'}).closest('[data-slot=shell-panel-toolbar]')).toBeTruthy();
  expect(container.querySelector('[data-slot=shell-panel-context]')).toHaveTextContent('Current record');
  const input=screen.getByRole('textbox',{name:'Message'}), send=screen.getByRole('button',{name:'Send message'});
  expect(input.closest('[data-slot=input-group]')).toContainElement(send);
  expect(send).not.toHaveTextContent('Send message');
  fireEvent.change(input,{target:{value:'Keep draft'}});
  fireEvent.compositionStart(input);fireEvent.keyDown(input,{key:'Enter'});expect(submit).not.toHaveBeenCalled();fireEvent.compositionEnd(input);
  fireEvent.keyDown(input,{key:'Enter',shiftKey:true});expect(submit).not.toHaveBeenCalled();
  fireEvent.keyDown(input,{key:'Enter'});expect(submit).toHaveBeenCalledTimes(1);expect(send).toBeDisabled();
  act(()=>controller.unknown(submit.mock.calls[0][0].token,'submit'));
  expect(input).toHaveValue('Keep draft');expect(input).toBeDisabled();fireEvent.click(send);expect(submit).toHaveBeenCalledTimes(1);
});

it('recalls submitted prompts without writing over the draft and preserves native cursor movement', async () => {
  const controller=createAiController(scope), submit=vi.fn(), close=vi.fn();
  controller.installRun(controller.currentToken(),{
    schemaVersion:1,scope,conversationId:'conversation',runId:'run',revision:1,status:'succeeded',lastSeq:0,cursor:null,
    modelCompleted:true,cancellation:'none',confirmation:null,artifacts:[],
    messages:[
      {id:'first',revision:1,role:'user',state:'complete',text:'First prompt'},
      {id:'answer',revision:1,role:'assistant',state:'complete',text:'A reply'},
      {id:'second',revision:1,role:'user',state:'complete',text:'Second prompt\nwith two lines'},
    ],
  });
  controller.edit('Unsent draft');
  render(<ThemeProvider><AiPanel controller={controller} agentName="Agent" now={1} autoFocusComposer onEscape={close}
    createIntent={()=>'keyboard-intent'} onSubmit={submit}/></ThemeProvider>);
  const input=screen.getByRole<HTMLTextAreaElement>('textbox',{name:'Message'});
  await waitFor(()=>expect(input).toHaveFocus());
  input.setSelectionRange(0,2);
  fireEvent.keyDown(input,{key:'ArrowUp'});
  expect(input).toHaveValue('Unsent draft');
  input.setSelectionRange(input.value.length,input.value.length);
  fireEvent.keyDown(input,{key:'ArrowUp',keyCode:229});
  expect(input).toHaveValue('Unsent draft');
  fireEvent.keyDown(input,{key:'ArrowUp'});
  expect(input).toHaveValue('Second prompt\nwith two lines');
  fireEvent.keyDown(input,{key:'ArrowUp',repeat:true});
  expect(input).toHaveValue('First prompt');
  fireEvent.keyDown(input,{key:'ArrowDown'});
  expect(input).toHaveValue('Second prompt\nwith two lines');
  input.setSelectionRange(2,2);
  fireEvent.keyDown(input,{key:'ArrowDown'});
  expect(input).toHaveValue('Second prompt\nwith two lines');
  fireEvent.keyDown(input,{key:'ArrowRight'});
  expect(input).toHaveFocus();
  input.setSelectionRange(input.value.length,input.value.length);
  fireEvent.keyDown(input,{key:'ArrowDown'});
  expect(input).toHaveValue('Unsent draft');
  expect(controller.getSnapshot().draft.text).toBe('Unsent draft');

  const log=screen.getByRole('log');
  log.focus();
  expect(fireEvent.keyDown(log,{key:'ArrowUp'})).toBe(true);
  fireEvent.keyDown(log,{key:'Escape'});
  expect(input).toHaveFocus();
  expect(close).not.toHaveBeenCalled();
  fireEvent.keyDown(input,{key:'Escape'});
  expect(close).toHaveBeenCalledTimes(1);
  expect(fireEvent.keyDown(input,{key:'ArrowRight'})).toBe(true);
  expect(input).toHaveFocus();
  expect(submit).not.toHaveBeenCalled();

  fireEvent.keyDown(input,{key:'ArrowUp'});
  fireEvent.change(input,{target:{value:'Edited recall'}});
  expect(controller.getSnapshot().draft.text).toBe('Edited recall');
  fireEvent.keyDown(input,{key:'Enter',repeat:true});
  fireEvent.keyDown(input,{key:'Enter',keyCode:229});
  expect(submit).not.toHaveBeenCalled();
  fireEvent.keyDown(input,{key:'Enter',ctrlKey:true});
  expect(submit).toHaveBeenCalledTimes(1);
  expect(submit.mock.calls[0][0].command.text).toBe('Edited recall');
  expect(input).toHaveFocus();
  expect(input).toHaveProperty('readOnly',true);
});

it('turns the grey suggestion into an editable draft before Enter can send it', async () => {
  const controller=createAiController(scope), submit=vi.fn(), user=userEvent.setup();
  const suggestedPrompt='Organize these notes';
  render(<ThemeProvider><AiPanel controller={controller} agentName="Agent" now={1}
    suggestedPrompt={suggestedPrompt} createIntent={()=>'suggestion-intent'} onSubmit={submit}/></ThemeProvider>);
  const input=screen.getByRole('textbox',{name:'Message'});
  const send=screen.getByRole('button',{name:'Send message'});
  expect(input).toHaveAttribute('placeholder',suggestedPrompt);
  expect(input).toHaveAttribute('aria-keyshortcuts',expect.stringContaining('ArrowRight'));
  expect(input).toHaveValue('');
  expect(send).toBeDisabled();
  await user.click(input);
  await user.keyboard('{Enter}');
  fireEvent.compositionStart(input);
  fireEvent.keyDown(input,{key:'ArrowRight'});
  fireEvent.compositionEnd(input);
  fireEvent.keyDown(input,{key:'ArrowRight',shiftKey:true});
  expect(input).toHaveValue('');
  expect(submit).not.toHaveBeenCalled();

  await user.type(input,'My own draft');
  await user.keyboard('{ArrowRight}');
  expect(input).toHaveValue('My own draft');
  await user.clear(input);
  await user.click(screen.getByRole('button',{name:'Use suggestion'}));
  expect(input).toHaveValue(suggestedPrompt);
  expect(input).toHaveFocus();
  expect(submit).not.toHaveBeenCalled();

  await user.clear(input);
  await user.keyboard('{ArrowRight}');
  expect(input).toHaveValue(suggestedPrompt);
  expect(input).toHaveFocus();
  expect(send).toBeEnabled();
  expect(submit).not.toHaveBeenCalled();
  await user.type(input,' for tomorrow');
  await user.keyboard('{Enter}');
  expect(submit).toHaveBeenCalledTimes(1);
  expect(submit.mock.calls[0][0].command.text).toBe(suggestedPrompt+' for tomorrow');
});

it('uses a lighter named toolbar and keeps expired operation recovery inside the card', () => {
 const controller=createAiController(scope), confirm=vi.fn(), cancel=vi.fn();
 controller.installRun(controller.currentToken(),{
  schemaVersion:1,scope,conversationId:'c',runId:'r',revision:1,status:'awaiting-confirmation',lastSeq:0,cursor:null,
  modelCompleted:false,cancellation:'none',artifacts:[],
  confirmation:{id:'confirm',operationId:'operation',version:1,intentId:'approval',expiresAt:100,summary:'Change the record owner.',state:'pending'},
  messages:[{id:'m',revision:1,role:'user',state:'complete',text:'Update the record'}],
 });
 const panel=(now:number)=><ThemeProvider><AiPanel controller={controller} agentName="Agent" toolbarTitle="Agent workspace"
   now={now} createIntent={()=>'intent'} onSubmit={vi.fn()} onConfirm={confirm} onCancel={cancel}/></ThemeProvider>;
 const {rerender}=render(panel(1));
 expect(screen.getByRole('heading',{name:'Agent workspace'})).toHaveClass('text-body-default','font-medium');
 expect(screen.getByRole('article',{name:'You'})).toHaveTextContent(/^Update the record$/);
 const operation=screen.getByRole('region',{name:'Review operation'});
 const pendingStatus=screen.getByRole('status');
 expect(pendingStatus).toHaveTextContent('Awaiting confirmation');
 expect(pendingStatus.parentElement).toContainElement(screen.getByRole('heading',{name:'Review operation'}));
 expect(operation).toContainElement(screen.getByRole('button',{name:'Approve'}));
 expect(operation).toContainElement(screen.getByRole('button',{name:'Reject'}));
 rerender(panel(101));
 const expiryNotice=screen.getByRole('status');
 expect(expiryNotice).toHaveTextContent('Confirmation expired');
 expect(operation).toContainElement(expiryNotice);
 expect(expiryNotice.parentElement).not.toBe(pendingStatus.parentElement);
 expect(screen.queryByRole('button',{name:'Approve'})).toBeNull();
 expect(screen.queryByRole('button',{name:'Reject'})).toBeNull();
 const cancelButton=screen.getByRole('button',{name:'Request cancellation'});
 expect(operation).toContainElement(cancelButton);
 fireEvent.click(cancelButton);
 expect(cancel).toHaveBeenCalledTimes(1);
 expect(confirm).not.toHaveBeenCalled();
});

it('updates small execution feedback when a run stalls, advances and fails', () => {
 vi.useFakeTimers();
 try {
  const controller=createAiController(scope);
  const base={schemaVersion:1 as const,scope,conversationId:'c',runId:'r',revision:1,status:'running' as const,
    lastSeq:0,cursor:null,modelCompleted:false,cancellation:'none' as const,confirmation:null,messages:[],artifacts:[]};
  controller.installRun(controller.currentToken(),base);
  const {container,unmount}=render(<ThemeProvider><AiPanel controller={controller} agentName="Agent" now={1}
    createIntent={()=>'intent'} onSubmit={vi.fn()}/></ThemeProvider>);
  const progress=container.querySelector('[data-slot=conversation-progress]');
  expect(progress).toHaveTextContent('Running');
  expect(progress?.querySelector('svg')).toBeTruthy();
  expect(progress).toHaveAttribute('data-state','running');
  act(()=>vi.advanceTimersByTime(30_000));
  expect(progress).toHaveTextContent(/No new progress/);
  expect(progress).toHaveAttribute('data-state','attention');
  act(()=>controller.recover(controller.currentToken(),{...base,revision:2,lastSeq:1,cursor:'response',modelCompleted:true}));
  expect(progress).toHaveTextContent(/Response generated/);
  expect(progress).toHaveAttribute('data-state','running');
  act(()=>controller.recover(controller.currentToken(),{...base,revision:3,lastSeq:2,cursor:'failure',status:'failed'}));
  expect(progress).toHaveTextContent('Failed');
  expect(progress).toHaveAttribute('data-state','attention');
  unmount();
 } finally { vi.useRealTimers(); }
});
