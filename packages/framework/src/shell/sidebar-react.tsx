"use client";
import { useEffect, useState, type ComponentProps } from 'react';
import { ShellSidebarNav } from '@vxture/design-system';
import type { PreferenceStoragePort } from './preferences.js';
export interface AppSidebarNavProps extends ComponentProps<typeof ShellSidebarNav> {
  readonly namespace: string;
  readonly storage?: PreferenceStoragePort;
}
/** Persistence adapter around the single DS navigation implementation. */
export function AppSidebarNav({namespace,storage,closedGroupIds,onClosedGroupIdsChange,...props}:AppSidebarNavProps) {
  if(!/^[A-Za-z0-9][A-Za-z0-9:_.-]{0,255}$/.test(namespace))throw Error('Invalid sidebar namespace');
  const [saved,setSaved]=useState<{key:string;ids:readonly string[]}>({key:namespace,ids:[]});
  useEffect(()=>{
    if(closedGroupIds!==undefined)return;
    let ids:readonly string[]=[];
    try{const raw=(storage??window.localStorage).getItem(namespace);const parsed=raw&&raw.length<=16384?JSON.parse(raw):[];
      if(Array.isArray(parsed)&&parsed.length<=256&&parsed.every(id=>typeof id==='string'&&id.length<=256))ids=[...new Set(parsed)];
    }catch{/* Storage is optional. */}
    setSaved({key:namespace,ids});
  },[namespace,storage,closedGroupIds]);
  return <ShellSidebarNav {...props} closedGroupIds={closedGroupIds??(saved.key===namespace?saved.ids:[])} onClosedGroupIdsChange={ids=>{
    onClosedGroupIdsChange?.(ids);if(closedGroupIds!==undefined)return;
    setSaved({key:namespace,ids});try{(storage??window.localStorage).setItem(namespace,JSON.stringify(ids));}catch{/* Session state remains usable. */}
  }}/>;
}
