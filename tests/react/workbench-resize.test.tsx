import {useState} from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import {it,expect} from 'vitest';
import {WorkbenchLayout} from '@vxture/design-system';
function Form(){const [value,setValue]=useState('');return <input aria-label="Draft" value={value} onChange={e=>setValue(e.target.value)}/>;}
it('dock mode changes preserve the same form node and local draft',()=>{
 const dock=document.createElement('div');document.body.append(dock);
 const props={mainLabel:'Main',inspectorLabel:'Progress',main:<Form/>,inspector:<p>Receipt</p>};
 const {rerender,unmount}=render(<WorkbenchLayout {...props} inspectorTarget={dock}/>);
 const input=screen.getByRole('textbox',{name:'Draft'});fireEvent.change(input,{target:{value:'Preserved draft'}});
 rerender(<WorkbenchLayout {...props}/>);expect(screen.getByRole('textbox',{name:'Draft'})).toBe(input);expect(input).toHaveValue('Preserved draft');
 rerender(<WorkbenchLayout {...props} inspectorTarget={dock}/>);expect(screen.getByRole('textbox',{name:'Draft'})).toBe(input);expect(input).toHaveValue('Preserved draft');
 unmount();dock.remove();
});
