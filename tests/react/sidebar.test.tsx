import { render,screen,waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it,expect } from 'vitest';
import { AppSidebarNav } from '../../packages/framework/src/shell/sidebar-react';
const props={sections:[{id:'group',title:'Group',items:[{href:'/a',label:'Page',icon:'home' as const}]}],collapsed:false,onToggleCollapsed:()=>{},isActive:()=>false};
it('scope changes do not leak saved groups and invalid storage stays open',async()=>{
 const user=userEvent.setup(),values=new Map([['product:a',JSON.stringify(['group'])],['product:b','{"bad":true}']]);
 const storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};
 const view=render(<AppSidebarNav {...props} namespace="product:a" storage={storage}/>);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Group'})).toHaveAttribute('aria-expanded','false'));
 view.rerender(<AppSidebarNav {...props} namespace="product:b" storage={storage}/>);
 await waitFor(()=>expect(screen.getByRole('button',{name:'Group'})).toHaveAttribute('aria-expanded','true'));
 await user.click(screen.getByRole('button',{name:'Group'}));expect(JSON.parse(values.get('product:b')!)).toEqual(['group']);expect(JSON.parse(values.get('product:a')!)).toEqual(['group']);
});
