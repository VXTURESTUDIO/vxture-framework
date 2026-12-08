import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ActionMenu } from '@vxture/design-system';
import { createCommonActionMenuItems } from '../../packages/framework/src/actions/react';
it('product bindings keep common order and execute only the chosen host action',async()=>{
 const edit=vi.fn(),deleted=vi.fn(),user=userEvent.setup();
 const items=createCommonActionMenuItems([{action:'delete',danger:true,confirm:{verb:'Delete',target:'Example',consequence:'Permanent',onConfirm:deleted}},{action:'edit',onSelect:edit}]);
 render(<ActionMenu label="Bound actions" items={items}/>);
 await user.click(screen.getByRole('button',{name:'Bound actions'}));
 const rows=await screen.findAllByRole('menuitem');
 expect(rows.map(row=>row.textContent)).toEqual(['Edit','Delete']);
 await user.click(screen.getByRole('menuitem',{name:'Edit'}));
 expect(edit).toHaveBeenCalledOnce();expect(deleted).not.toHaveBeenCalled();
});
