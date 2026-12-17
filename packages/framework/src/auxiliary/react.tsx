"use client";
import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button, Drawer, Icon, ShellPanelDock, ShellPanelToolbar, WorkbenchLayout, Stack, SegmentedControl, ContentWidthContainer, ContentWidthProvider, useOptionalContentWidth } from '@vxture/design-system';
import { ShellRegionContext } from '../shell/inspector-context.js';
import { ProtectedInteractionContext } from '../gates/session-context.js';
import { shellAuxiliaryLayout } from '../shell/layout.js';

export type AuxiliaryPresentation='dock'|'drawer'|'page'|'embedded';
const renderWorkspaceRegion=(children:ReactNode,region:'header'|'body')=><ContentWidthContainer gutter="page" blockInset={region==='header'?'none':'content'}>{children}</ContentWidthContainer>;
/** Reuse shell preferences; standalone consumers receive one shared default boundary. */
function WorkspacePageBoundary({children}:{readonly children:ReactNode}){
  const width=useOptionalContentWidth();
  return width?children:<ContentWidthProvider>{children}</ContentWidthProvider>;
}
export interface AuxiliaryHostProps {
  readonly open:boolean; readonly presentation:AuxiliaryPresentation; readonly title:string; readonly description:string;
  readonly closeLabel:string; readonly onOpenChange:(open:boolean)=>void; readonly content:ReactNode;
  readonly children:ReactNode; readonly returnFocus?:()=>HTMLElement|null;
  readonly showHeading?:boolean;
  readonly width?:'narrow'|'wide';
  readonly preserveInspector?:boolean;
  readonly primaryLabel?:string;
  readonly viewLabel?:string;
  /** An independent page may pair a persistent work surface with the same auxiliary view. */
  readonly pageWorkspace?:{readonly title:string;readonly header?:ReactNode;readonly content:ReactNode;readonly switchLabel:string;readonly panelLabel:string};
}
/** Generic application region: no AI import, model, transport or implicit cancellation. */
export function AuxiliaryHost(props:AuxiliaryHostProps) {
  const regions = useContext(ShellRegionContext), blocked = useContext(ProtectedInteractionContext);
  const [budget, setBudget] = useState({ available: 0, narrowWidth:448,wideWidth:672, minimumMain: 640 });
  const [mount, setMount] = useState<HTMLDivElement | null>(null), [target, setTarget] = useState<HTMLDivElement | null>(null);
  useEffect(() => { const node = document.createElement('div'); node.className = 'vx-auxiliary-content-mount'; setMount(node); return () => node.remove(); }, []);
  useEffect(() => {
    const read = () => {
      const styles = getComputedStyle(document.documentElement), rem = parseFloat(styles.fontSize);
      const length = (key: string, fallback: number) => { const raw = styles.getPropertyValue(key).trim(); const value = parseFloat(raw); return Number.isFinite(value) ? value * (raw.endsWith('rem') ? rem : 1) : fallback; };
      setBudget({ available: regions?.available ?? window.innerWidth, narrowWidth:length('--container-panel-sm',448),wideWidth:length('--container-panel-lg',672), minimumMain: length('--container-page-sm', 640) });
    };
    read(); window.addEventListener('resize', read); return () => window.removeEventListener('resize', read);
  }, [regions?.available, props.width]);
  const layout = shellAuxiliaryLayout({ ...budget,width:props.width??"narrow", requested: props.presentation, preserveInspector:props.preserveInspector??false, inspector: regions?.inspector ?? false }),presentation=layout.presentation;
  const open = props.open && !blocked;
  const compactInspector=open&&props.preserveInspector&&regions?.inspector&&regions.inspectorDocked===false&&presentation==='page';
  const [pane,setPane]=useState<'primary'|'auxiliary'>('auxiliary');
  useEffect(()=>{if(props.open)setPane('auxiliary');},[props.open]);
  const panelOpen=open&&(!compactInspector||pane==='auxiliary');
  useLayoutEffect(() => { if (!mount || !target) return; target.appendChild(mount); return () => mount.remove(); }, [mount, target]);
  const previous=useRef(props.open),anchor=useRef<HTMLElement|null>(null),fallback=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(props.open&&!previous.current)anchor.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    if(!props.open&&previous.current){const target=props.returnFocus?.()??anchor.current;requestAnimationFrame(()=>{if(target?.isConnected&&!target.closest('[inert]'))target.focus();else fallback.current?.focus();});}
    previous.current=props.open;
  },[props.open,props.returnFocus]);
  const close=<Button variant="ghost" size="icon-default" aria-label={props.closeLabel} onClick={()=>props.onOpenChange(false)}><Icon name="x" size="sm"/></Button>;
  const region=<>{props.showHeading!==false&&<ShellPanelToolbar title={props.title} actions={close}/>}<div ref={setTarget} className="vx-auxiliary-content" /></>;
  const primaryHidden=open&&presentation==='page'&&(!compactInspector||pane==='auxiliary');
  const panel=<ShellPanelDock key="auxiliary" data-shell-auxiliary aria-label={props.title} open={panelOpen} hidden={!!compactInspector&&pane==='primary'} width={presentation==='page'?'full':layout.width==='wide'?'lg':'sm'} className="vx-auxiliary-region" data-width={layout.width}>{region}</ShellPanelDock>;
  return <Stack ref={fallback} gap="xs" tabIndex={-1} className={'vx-auxiliary-host gap-0'+(compactInspector?'':' flex-row')} data-inspector-switch={compactInspector||undefined} data-presentation={presentation} data-requested={props.presentation} data-width={layout.width} data-open={open} data-placement-reason={layout.reason}>
    {compactInspector&&<SegmentedControl key="view-switch" value={pane} onChange={setPane} fill className="m-sm w-auto shrink-0" ariaLabel={props.viewLabel??'Workspace view'} items={[{value:'primary',label:props.primaryLabel??'Work and progress',icon:'list-checks'},{value:'auxiliary',label:props.title,icon:'chat-circle'}]}/>}
    <div key="primary" className="vx-auxiliary-primary" hidden={primaryHidden} inert={primaryHidden}>{props.children}</div>
    {presentation==='page'&&open&&props.pageWorkspace?<WorkspacePageBoundary><WorkbenchLayout variant="canvas" renderMainRegion={renderWorkspaceRegion} main={props.pageWorkspace.content} mainHeader={props.pageWorkspace.header} mainLabel={props.pageWorkspace.title} inspector={region} inspectorLabel={props.pageWorkspace.panelLabel} switchLabel={props.pageWorkspace.switchLabel} panelWidth={layout.width}/></WorkspacePageBoundary>:presentation==='drawer'?<Drawer open={open} onClose={() => props.onOpenChange(false)} width={layout.width==='wide'?'lg':'sm'} bodyLayout={props.showHeading===false?'panel':'default'} title={props.showHeading===false?undefined:props.title} fallbackTitle={props.title} description={props.description} closeLabel={props.closeLabel}><div ref={setTarget} className="vx-auxiliary-content" /></Drawer>
      : presentation==='dock'&&regions?.auxiliaryTarget?createPortal(panel,regions.auxiliaryTarget):panel}
    {mount && createPortal(props.content, mount)}
  </Stack>;
}
