import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {it,expect,vi} from 'vitest';
import {VerificationSampleFields} from '../../packages/framework/src/pages/VerificationSampleFields';
it('dynamic tool contract generates typed arguments and preserves JSON fallback',async()=>{
 const onChange=vi.fn();
 render(<VerificationSampleFields id="runos.execution" disabled={false} onChange={onChange} inputSchema={{type:'object',properties:{count:{type:'integer'},enabled:{type:'boolean'}},required:['count','enabled']}}/>);
 fireEvent.change(screen.getByLabelText('count *'),{target:{value:'2'}});
 fireEvent.change(screen.getByLabelText('enabled *'),{target:{value:'true'}});
 await waitFor(()=>expect(JSON.parse(onChange.mock.calls.at(-1)![0])).toEqual({arguments:{count:2,enabled:true}}));
 fireEvent.change(screen.getByLabelText('\u53c2\u6570\u586b\u5199\u65b9\u5f0f'),{target:{value:'json'}});
 fireEvent.change(screen.getByLabelText('\u5de5\u5177\u53c2\u6570JSON'),{target:{value:'{"count":3,"enabled":false}'}});
 await waitFor(()=>expect(JSON.parse(onChange.mock.calls.at(-1)![0]).arguments.count).toEqual(3));
});
it('unsupported upload clears old image sample without network dispatch',async()=>{
 const onChange=vi.fn();render(<VerificationSampleFields id="atlas.data" disabled={false} onChange={onChange}/>);
 fireEvent.change(screen.getByLabelText('\u5904\u7406\u80fd\u529b'),{target:{value:'parse'}});
 const file=new File(['unsupported'],'document.pdf',{type:'application/pdf'});
 fireEvent.change(screen.getByLabelText('\u9a8c\u6536\u9875\u9762\u56fe\u7247'),{target:{files:[file]}});
 await screen.findByText(/1\u20134.*PNG/);expect(onChange.mock.calls.at(-1)![0]).toEqual('');
});
