import {useState} from 'react';
import {render,screen,fireEvent,act,waitFor} from '@testing-library/react';
import {it,expect,vi} from 'vitest';
import {CapabilityVerificationWorkspace} from '../../packages/framework/src/pages/CapabilityVerificationWorkspace';
const original={id:'atlas.model',requestId:'original-request',state:'unknown' as const,observedAt:null,detail:'original_request_recovery_required'};
function Harness({adapter,initial=original}:any){
 const [observations,setObservations]=useState(new Map(initial?[[initial.id,initial]]:[])),[busy,setBusy]=useState(false);
 return <CapabilityVerificationWorkspace workbench="models" checkId="atlas.model" adapter={adapter} scopeKey="scope" generation={1} busy={busy} onBusy={setBusy} observations={observations} onResult={value=>setObservations(previous=>new Map(previous).set(value.id,value))} onSelect={()=>{}}/>;
}
it('bounds 404 recovery to six reads, retains original intent and never executes again',async()=>{
 vi.useFakeTimers();
 const adapter={recover:vi.fn(async()=>null),run:vi.fn(),pendingRecovery:()=>[]};
 try{
  render(<Harness adapter={adapter}/>);
  await act(async()=>{await vi.advanceTimersByTimeAsync(22000);});
  expect(adapter.recover).toHaveBeenCalledTimes(6);expect(adapter.run).not.toHaveBeenCalled();
  for(const call of adapter.recover.mock.calls as any[])expect(call.slice(0,2)).toEqual(['atlas.model','original-request']);
  expect(screen.getByRole('button',{name:'\u6267\u884c\u9a8c\u8bc1'})).toBeDisabled();
 }finally{vi.useRealTimers();}
});
it('recovery read failure blocks new commands rather than inventing an empty journal',()=>{
 const adapter={pendingRecovery:()=>{throw Error('blocked storage');},run:vi.fn()};
 render(<Harness adapter={adapter} initial={null}/>);
 expect(screen.getByText(/\u539f\u8bf7\u6c42\u8bb0\u5f55\u6682\u4e0d\u53ef\u8bfb/)).toBeInTheDocument();
 expect(screen.getByRole('button',{name:'\u6267\u884c\u9a8c\u8bc1'})).toBeDisabled();expect(adapter.run).not.toHaveBeenCalled();
});
it('cancelled confirmation dispatches nothing; same-tick duplicate submit creates one command',async()=>{
 let resolveRun:any;
 const adapter={prepare:async()=>({ready:true,scopeKey:'scope',generation:1,scopeLabel:'Isolated scope',budgetLabel:'Approved test budget',options:[{id:'target',label:'Model'}]}),pendingRecovery:()=>[],run:vi.fn(()=>new Promise(resolve=>{resolveRun=resolve;}))};
 render(<Harness adapter={adapter} initial={null}/>);
 fireEvent.click(screen.getByRole('button',{name:'\u8bfb\u53d6\u9a8c\u6536\u8303\u56f4'}));
 await screen.findByText('Isolated scope',{selector:'p'});
 fireEvent.change(screen.getByLabelText('\u9a8c\u6536\u63d0\u793a\u8bcd'),{target:{value:'Test prompt'}});
 const execute=screen.getByRole('button',{name:'\u6267\u884c\u9a8c\u8bc1'});
 await waitFor(()=>expect(execute).toBeEnabled());fireEvent.click(execute);
 fireEvent.click(await screen.findByRole('button',{name:'\u53d6\u6d88'}));expect(adapter.run).not.toHaveBeenCalled();
 fireEvent.click(execute);const confirm=await screen.findByRole('button',{name:'\u786e\u8ba4\u6267\u884c',exact:true});
 act(()=>{fireEvent.click(confirm);fireEvent.click(confirm);});
 expect(adapter.run).toHaveBeenCalledOnce();
 const args=adapter.run.mock.calls[0] as any;await act(async()=>resolveRun({...original,requestId:args[3],state:'passed',observedAt:new Date().toISOString(),detail:'verified'}));
});
