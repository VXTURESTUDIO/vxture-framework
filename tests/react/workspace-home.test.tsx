import { render, screen, fireEvent, within, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { WorkspaceHomePage, WorkspaceHomeLayout, WorkspaceMetrics, WorkspaceHomeHero, WorkspaceRecentWork, WorkspaceQuickActions, WorkspaceShortcuts, WorkspaceBusinessPanels, WorkspaceRecommendedAgents } from '../../packages/framework/src/pages/WorkspaceHomePage';
import { parseHeadlineSettings, headlineSlot, createHeadlineRotation } from '../../packages/framework/src/client/headline-rotation';
import type { RecentWorkItem } from '../../packages/framework/src/contracts/workspace-home';
afterEach(cleanup);

function BusinessDraft() {
  const [value,setValue]=useState('');
  return <input aria-label="Business note" value={value} onChange={e=>setValue(e.target.value)}/>;
}

it('composes five named homepage sections and preserves business state when sections are reordered or omitted', async () => {
  const blocks={
    introduction:<WorkspaceHomeHero key="introduction" hero={{title:'Home'}}/>,
    metrics:<WorkspaceMetrics key="metrics" label="Metrics" items={[{id:'total',label:'Total',value:6}]}/>,
    recent:<WorkspaceRecentWork key="recent" recentWork={{status:'ready',items:[]}}/>,
    business:<WorkspaceBusinessPanels key="business" primary={<BusinessDraft/>} secondary={<p>Product attention</p>}/>,
    agents:<WorkspaceRecommendedAgents key="agents" items={[{id:'helper',name:'Helper',description:'Product assistant',href:'/assistant'}]}/>,
  };
  const {container,rerender}=render(<WorkspaceHomeLayout>{blocks.introduction}{blocks.metrics}{blocks.recent}{blocks.business}{blocks.agents}</WorkspaceHomeLayout>);
  const sectionNames=()=>Array.from(container.querySelector('[data-slot=workspace-home]')!.children).map(e=>e.getAttribute('data-home-section'));
  expect(sectionNames()).toEqual(['introduction','metrics','recent-work','business-insights','intelligent-collaboration']);
  expect(container.querySelectorAll('[data-slot=workspace-home] > section')).toHaveLength(5);
  const user=userEvent.setup(),draft=screen.getByRole('textbox',{name:'Business note'});
  await user.type(draft,'Keep my draft');
  rerender(<WorkspaceHomeLayout>{blocks.business}{blocks.introduction}{blocks.agents}</WorkspaceHomeLayout>);
  expect(sectionNames()).toEqual(['business-insights','introduction','intelligent-collaboration']);
  expect(screen.getByRole('textbox',{name:'Business note'})).toBe(draft);
  expect(draft).toHaveValue('Keep my draft');
  expect(screen.queryByRole('region',{name:'Metrics'})).not.toBeInTheDocument();
  expect(screen.getAllByRole('heading',{level:1})).toHaveLength(1);
});

it('composes product business panels and real agent destinations without inventing empty blocks', async () => {
  const navigate=vi.fn(), user=userEvent.setup();
  const {container,rerender}=render(<WorkspaceHomePage hero={{title:'Home'}} businessPanels={{primary:<section aria-label="Goals">Product goals</section>,secondary:<section aria-label="Signals">Product signals</section>}} recommendedAgents={{items:[{id:'helper',name:'Helper',description:'Plan your work',href:'/assistant'}]}} onNavigate={navigate}/>);
  expect(screen.getByRole('region',{name:'Goals'})).toHaveTextContent('Product goals');
  expect(screen.getByRole('region',{name:'Signals'})).toHaveTextContent('Product signals');
  expect(screen.getByRole('heading',{name:'\u76f8\u5173\u667a\u80fd\u4f53'})).toBeInTheDocument();
  expect(screen.getByText('Helper')).toBeInTheDocument();
  const link=screen.getByRole('link',{name:'\u5f00\u59cb\u534f\u4f5c'});
  fireEvent.click(link,{ctrlKey:true});expect(navigate).not.toHaveBeenCalled();
  await user.click(link);expect(navigate).toHaveBeenCalledExactlyOnceWith('/assistant');
  expect(container.querySelectorAll('[data-slot=workspace-home-links]')).toHaveLength(0);
  rerender(<><WorkspaceBusinessPanels/><WorkspaceRecommendedAgents items={[]}/></>);
  expect(container).toBeEmptyDOMElement();
});

it('composes optional home link blocks, routes once and preserves browser modified clicks', async () => {
  const navigate=vi.fn(), custom=vi.fn(), user=userEvent.setup();
  const items=[{id:'start',title:'Start a conversation',icon:'sparkles' as const,href:'/assistant',description:'Work with your assistant'}];
  const {container,rerender}=render(<WorkspaceHomePage hero={{title:'Home'}} onNavigate={navigate} quickActions={{title:'Frequent actions',items}} shortcuts={{title:'Shortcuts',items:[{...items[0]!,id:'settings',title:'Space settings',href:'/settings'}],onNavigate:custom}}/>);
  expect(container.querySelectorAll('[data-slot=workspace-home-links]')).toHaveLength(2);
  const action=screen.getByRole('link',{name:/Start a conversation/});
  expect(action).toHaveAttribute('href','/assistant');
  await user.click(action);expect(navigate).toHaveBeenCalledExactlyOnceWith('/assistant');
  fireEvent.click(action,{ctrlKey:true});expect(navigate).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole('link',{name:/Space settings/}));expect(custom).toHaveBeenCalledExactlyOnceWith('/settings');
  rerender(<><WorkspaceQuickActions items={[]}/><WorkspaceShortcuts items={[]}/></>);
  expect(container).toBeEmptyDOMElement();
});

it('allows independent home blocks, ordering, omission and product-specific metrics', async () => {
  const navigate = vi.fn(), user = userEvent.setup();
  const { container, rerender } = render(<>
    <WorkspaceMetrics label="Sales summary" items={[{id:'revenue',label:'Revenue',value:'182',unit:'CNY',href:'/revenue'}]} onNavigate={navigate}/>
    <WorkspaceHomeHero hero={{title:'Product home'}}/>
    <WorkspaceRecentWork recentWork={{status:'ready',items:[]}}/>
  </>);
  expect(container.firstElementChild).toHaveAttribute('data-slot','workspace-metrics');
  await user.click(screen.getByRole('link',{name:'Revenue'}));
  expect(navigate).toHaveBeenCalledWith('/revenue');
  const calls=navigate.mock.calls.length;
  fireEvent.click(screen.getByRole('link',{name:'Revenue'}),{ctrlKey:true});
  expect(navigate).toHaveBeenCalledTimes(calls);
  rerender(<WorkspaceHomePage hero={{title:'Hero only'}}/>);
  expect(container.querySelector('[data-slot=workspace-metrics]')).toBeNull();
  expect(container.querySelector('[data-slot=workspace-recent-work]')).toBeNull();
});

it('keeps zero distinct from unknown and removes old metrics and destinations on loss of access', () => {
  const items=[{id:'zero',label:'Completed',value:0,unit:'tasks',href:'/done'},{id:'unknown',label:'Target',value:null,unit:'CNY'}];
  const {container,rerender}=render(<WorkspaceMetrics items={items}/>);
  expect(screen.getByText('0')).toBeInTheDocument();
  expect(screen.getByText('\u2014')).toBeInTheDocument();
  expect(screen.queryByText('CNY')).not.toBeInTheDocument();
  rerender(<WorkspaceMetrics items={items} status="loading"/>);
  expect(screen.queryByText('0')).not.toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(container.firstElementChild).toHaveAttribute('aria-busy','true');
  rerender(<WorkspaceMetrics items={items} status="locked"/>);
  expect(container.querySelector('[data-slot=metric-card]')).toBeNull();
  expect(screen.queryByText('Completed')).not.toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});

it('allows a product label link and keeps its supplied icon without a separate arrow action', async () => {
  const navigate=vi.fn(), user=userEvent.setup();
  const {container}=render(<WorkspaceMetrics items={[{id:'all',label:'All work',value:6,icon:'folder',href:'/work',linkTarget:'label'}]} onNavigate={navigate}/>);
  const link=screen.getByRole('link',{name:'All work'});
  expect(link.textContent).toBe('All work');
  expect(container.querySelectorAll('[data-slot=metric-card] svg')).toHaveLength(1);
  expect(container.querySelector('[data-slot=metric-card] button')).toBeNull();
  await user.click(link);expect(navigate).toHaveBeenCalledWith('/work');
});

it('omits an empty metrics block and uses a real placeholder for unavailable aggregates', () => {
  const {container,rerender}=render(<WorkspaceMetrics items={[]}/>);
  expect(container).toBeEmptyDOMElement();
  rerender(<WorkspaceMetrics status="unavailable" items={[{id:'old',label:'Revenue',value:182,unit:'CNY',description:'Private target 100',href:'/sales'}]}/>);
  expect(screen.queryByText('182')).not.toBeInTheDocument();
  expect(screen.queryByText('Private target 100')).not.toBeInTheDocument();
  expect(screen.queryByText('CNY')).not.toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
const item: RecentWorkItem = { id: 'one', title: 'Draft plan', kind: 'Planning', description: 'Review next steps', updatedAt: '2026-12-11T01:00:00Z', href: '/work/one', owner: { name: 'Member' }, assistant: { name: 'Assistant', state: 'working', label: 'Working' }, status: { label: 'In progress', tone: 'brand' }, progress: { label: 'Execution', percent: 40, stages: [{ id: 'a', label: 'Plan', state: 'complete' }, { id: 'b', label: 'Execute', state: 'current' }, { id: 'c', label: 'Review', state: 'pending' }] } };
const hero = { title: 'Today', eyebrow: 'Workspace', actions: [{ id: 'start', label: 'Start', href: '/assistant' }] };
const copy = { recentTitle: 'Recent work', recentDescription: 'Continue', allWork: 'All work', open: 'Open', menu: 'Work actions' };

it('routes primary, all-work and task links while preserving modified-click navigation', async () => {
  const navigate = vi.fn(), user = userEvent.setup();
  const { container } = render(<WorkspaceHomePage hero={hero} recentWork={{ status: 'ready', items: [item] }} allWorkHref="/work" copy={copy} locale="en-US" onNavigate={navigate} />);
  expect(screen.getByRole('heading', { level: 1, name: 'Today' })).toBeInTheDocument();
  await user.click(screen.getByRole('link', { name: 'Start' }));
  expect(navigate).toHaveBeenLastCalledWith('/assistant');
  await user.click(screen.getByRole('link', { name: 'All work' }));
  expect(navigate).toHaveBeenLastCalledWith('/work');
  await user.click(screen.getByRole('link', { name: 'Draft plan' }));
  expect(navigate).toHaveBeenLastCalledWith('/work/one');
  const count = navigate.mock.calls.length;
  fireEvent.click(screen.getByRole('link', { name: 'Draft plan' }), { ctrlKey: true });
  expect(navigate).toHaveBeenCalledTimes(count);
  expect(screen.getByRole('progressbar', { name: 'Execution' })).toHaveAttribute('aria-valuenow', '40');
  expect(screen.getByText('Execute')).toHaveAttribute('aria-current', 'step');
  expect(container.querySelector('[data-agent-state="working"]')).toBeInTheDocument();
  expect(container.querySelector('[data-slot="hero-banner"] svg')).toBeInTheDocument();
});

it('uses static completed/paused agent states and keeps menus outside the task link', async () => {
  const onSelect = vi.fn(), user = userEvent.setup();
  const { container } = render(<WorkspaceHomePage hero={hero} recentWork={{ status: 'ready', items: [{ ...item, assistant: { name: 'Assistant', state: 'paused', label: 'Paused' } }] }} copy={copy} workMenu={() => [{ id: 'details', label: 'Details', onSelect }]} />);
  expect(container.querySelector('[data-agent-state="paused"]')).toHaveAttribute('data-agent-motion', 'static');
  expect(container.querySelector('[data-slot="stage-progress"]')).toHaveAttribute('data-running', 'false');
  await user.click(screen.getByRole('button', { name: 'Work actions' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Details' }));
  expect(onSelect).toHaveBeenCalledOnce();
  expect(container.querySelector('a button, a a')).toBeNull();
});

it.each(['loading', 'anonymous', 'locked', 'unavailable'] as const)('clears previous task data when the collection becomes %s', status => {
  const { rerender, container } = render(<WorkspaceHomePage hero={hero} recentWork={{ status: 'ready', items: [item] }} allWorkHref="/work" copy={copy} />);
  expect(screen.getByText('Draft plan')).toBeInTheDocument();
  rerender(<WorkspaceHomePage hero={hero} recentWork={{ status }} allWorkHref="/work" copy={copy} />);
  expect(screen.queryByText('Draft plan')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'All work' })).not.toBeInTheDocument();
  expect(within(screen.getByRole('status')).getByRole('heading', { level: 3 })).toBeInTheDocument();
  expect(container.querySelector('[data-slot=workspace-recent-work]')).toHaveAttribute('aria-busy', String(status === 'loading'));
});

it('shows an empty state and bounds the recent collection to six without inventing records', () => {
  const { rerender, container } = render(<WorkspaceHomePage hero={hero} recentWork={{ status: 'ready', items: [] }} copy={copy} />);
  expect(screen.getByRole('status')).toBeInTheDocument();
  expect(container.querySelector('[data-slot="work-card"]')).toBeNull();
  rerender(<WorkspaceHomePage hero={hero} recentWork={{ status: 'ready', items: Array.from({ length: 9 }, (_, index) => ({ ...item, id: String(index), title: 'Task ' + index })) }} copy={copy} />);
  expect(container.querySelectorAll('[data-slot="work-card"]')).toHaveLength(6);
});

it('retains the daily rotation, survives disabled storage and releases subscriptions', () => {
  const settings = parseHeadlineSettings();
  expect(() => parseHeadlineSettings({ intervalMinutes: 0 })).toThrow();
  expect(() => parseHeadlineSettings({ pool: ['Same', 'Same'] })).toThrow();
  const before = new Date(2026, 11, 11, 23, 59, 59), after = new Date(2026, 11, 12, 0, 0, 0);
  expect(headlineSlot(settings, before).nextAt).toBe(after.getTime());
  expect(headlineSlot(settings, before).index).not.toBe(headlineSlot(settings, after).index);
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw Error('Disabled'); });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Error('Disabled'); });
  const rotation = createHeadlineRotation(settings, 'test:home:rotation'), onTitle = vi.fn();
  const remove = vi.spyOn(window, 'removeEventListener');
  const stop = rotation.watch(onTitle);
  expect(onTitle).toHaveBeenCalledWith(expect.any(String));
  stop();
  const count = onTitle.mock.calls.length;
  window.dispatchEvent(new Event('focus'));
  expect(onTitle).toHaveBeenCalledTimes(count);
  expect(remove).toHaveBeenCalledWith('focus', expect.any(Function));
});
