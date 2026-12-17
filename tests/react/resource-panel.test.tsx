import {render,screen} from '@testing-library/react';
import {it,expect} from 'vitest';
import {ResourcePanel} from '../../packages/framework/src/resources/react';
const labels={loading:'Loading',unknown:'Unknown',unavailable:'Unavailable',unsupported:'Unsupported',unlimited:'Unlimited',observationUnknown:'Observation missing'};
it('resource UI presents host business descriptions without protocol metadata',()=>{
 const report={schemaVersion:1 as const,plane:'customer' as const,scopeKey:'workspace',receivedAt:'2026-12-09T00:00:00Z',readings:[{metric:'credits',label:'AI Credits',unit:'credits',kind:'counter' as const,state:'ready' as const,value:'12800',limit:null,used:null,remaining:null,reserved:null,unlimited:false,source:'platform:c2',observedAt:null}]};
 const view=render(<ResourcePanel report={report} title="Resources" labels={labels} descriptions={{credits:'Shared workspace allowance'}} icons={{credits:'sparkles'}}/>);
 expect(screen.getByText('Shared workspace allowance')).toBeInTheDocument();
 expect(screen.getByText('12800')).toBeInTheDocument();
 expect(screen.queryByText(/platform:c2|Observation missing/)).not.toBeInTheDocument();
 view.rerender(<ResourcePanel report={report} title="Resources" labels={labels}/>);
 expect(screen.queryByText('Shared workspace allowance')).not.toBeInTheDocument();
 expect(screen.queryByText(/platform:c2|Observation missing/)).not.toBeInTheDocument();
});
