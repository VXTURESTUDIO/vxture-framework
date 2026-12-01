"use client";
import { useEffect, useRef, type ReactNode } from 'react';
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle, Icon } from '@vxture/design-system';

export type AuxiliaryPresentation='dock'|'drawer'|'page';
export interface AuxiliaryHostProps {
  readonly open:boolean; readonly presentation:AuxiliaryPresentation; readonly title:string; readonly description:string;
  readonly closeLabel:string; readonly onOpenChange:(open:boolean)=>void; readonly content:ReactNode;
  readonly children:ReactNode; readonly returnFocus?:()=>HTMLElement|null;
  readonly showHeading?:boolean;
  readonly width?:'narrow'|'wide';
}
/** Generic application region: no AI import, model, transport or implicit cancellation. */
export function AuxiliaryHost(props:AuxiliaryHostProps) {
  const previous=useRef(props.open),anchor=useRef<HTMLElement|null>(null),fallback=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(props.open&&!previous.current)anchor.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    if(!props.open&&previous.current){const target=props.returnFocus?.()??anchor.current;requestAnimationFrame(()=>{if(target?.isConnected&&!target.closest('[inert]'))target.focus();else fallback.current?.focus();});}
    previous.current=props.open;
  },[props.open,props.returnFocus]);
  const close=<Button variant="ghost" size="icon-default" aria-label={props.closeLabel} onClick={()=>props.onOpenChange(false)}><Icon name="x" size="sm"/></Button>;
  const region=<>{props.showHeading!==false&&<div className="vx-auxiliary-heading"><span className="text-label-medium">{props.title}</span>{close}</div>}<div className="vx-auxiliary-content">{props.content}</div></>;
  return <div ref={fallback} tabIndex={-1} className="vx-auxiliary-host" data-presentation={props.presentation} data-width={props.width??'narrow'} data-open={props.open}>
    <div className="vx-auxiliary-primary" hidden={props.open&&props.presentation==='page'} inert={props.open&&props.presentation==='page'}>{props.children}</div>
    {props.presentation==='drawer'?<Dialog open={props.open} onOpenChange={props.onOpenChange}><DialogContent width={props.width==='wide'?'lg':'sm'}>
      <DialogTitle className={props.showHeading===false?'sr-only':undefined}>{props.title}</DialogTitle><DialogDescription className={props.showHeading===false?'sr-only':undefined}>{props.description}</DialogDescription>
      <div className="vx-auxiliary-dialog">{region}</div>
    </DialogContent></Dialog>:<aside aria-label={props.title} hidden={!props.open} inert={!props.open} className="vx-auxiliary-region">{region}</aside>}
  </div>;
}
