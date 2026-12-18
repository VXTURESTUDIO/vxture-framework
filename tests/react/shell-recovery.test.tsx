import { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ThemeProvider } from '@vxture/design-system';
import { GateSessionBoundary } from '../../packages/framework/src/gates/react';
import { AuxiliaryHost } from '../../packages/framework/src/auxiliary/react';
import type { AccessDecision } from '../../packages/framework/src/contracts';

function Draft() { const [value, setValue] = useState(''); return <input aria-label="Private draft" value={value} onChange={e => setValue(e.target.value)} />; }
const allowed = (generation = 1): AccessDecision => ({ state: 'allowed', plane: 'customer', scopeKey: 'scope', generation, authorityRevision: null });

it('locks recovery without Escape bypass, retains the same-scope draft and drops a changed scope', async () => {
  const user = userEvent.setup(), recheck = vi.fn(), availability = vi.fn();
  const tree = (decision: AccessDecision, generation = 1) => <ThemeProvider><GateSessionBoundary plane="customer" context={{ scopeKey: 'scope', generation }} decision={decision} productName="Product" locale="en-US" onRecheck={recheck} onAvailabilityChange={availability}><Draft /></GateSessionBoundary></ThemeProvider>;
  const { rerender } = render(tree(allowed()));
  const input = screen.getByRole('textbox', { name: 'Private draft' });
  fireEvent.change(input, { target: { value: 'Saved local draft' } });
  rerender(tree({ state: 'reauthentication-required', plane: 'customer', reason: 'reauthentication-required' }));
  expect(screen.queryByRole('textbox', { name: 'Private draft' })).toBeNull();
  expect(input).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Close', exact: true })).toBeNull();
  await user.keyboard('{Escape}'); expect(screen.getByRole('dialog')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Check again' })); expect(recheck).toHaveBeenCalledOnce();
  rerender(tree(allowed()));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByRole('textbox', { name: 'Private draft' })).toBe(input); expect(input).toHaveValue('Saved local draft');
  rerender(tree(allowed(2), 2));
  expect(screen.getByRole('textbox', { name: 'Private draft' })).not.toBe(input);
  expect(screen.getByRole('textbox', { name: 'Private draft' })).toHaveValue('');
  expect(availability).toHaveBeenCalledWith(false);
});

it('clears protected content on business denial and never accepts a late allowed decision from another generation', async () => {
  const tree = (decision: AccessDecision, generation: number) => <ThemeProvider><GateSessionBoundary plane="customer" context={{ scopeKey: 'scope', generation }} decision={decision} productName="Product" locale="en-US" onRecheck={vi.fn()}><Draft /></GateSessionBoundary></ThemeProvider>;
  const { rerender, container } = render(tree(allowed(), 1));
  const input = screen.getByRole('textbox');
  rerender(tree({ state: 'denied', plane: 'customer', reason: 'product-access' }, 1));
  expect(input).not.toBeInTheDocument();
  rerender(tree(allowed(1), 2)); expect(container.querySelector('[data-protected-content]')).toBeEmptyDOMElement();
});

it('keeps auxiliary draft mounted through dock, real drawer, page and close transitions', async () => {
  const change = vi.fn();
  const tree = (presentation: 'dock' | 'drawer' | 'page', open = true) => <ThemeProvider><AuxiliaryHost open={open} presentation={presentation} title="Assistant" description="Supporting content" closeLabel="Close assistant" onOpenChange={change} content={<Draft />}><p>Primary content</p></AuxiliaryHost></ThemeProvider>;
  const { rerender } = render(tree('dock'));
  const input = await screen.findByRole('textbox', { name: 'Private draft' }); fireEvent.change(input, { target: { value: 'Auxiliary local draft' } });
  rerender(tree('drawer')); expect(await screen.findByRole('dialog')).toBeInTheDocument();
  expect(screen.getByRole('textbox')).toBe(input); expect(input).toHaveValue('Auxiliary local draft');
  rerender(tree('page')); await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByRole('textbox')).toBe(input); expect(input).toHaveValue('Auxiliary local draft');
  rerender(tree('page', false)); expect(screen.queryByRole('textbox')).toBeNull();
  rerender(tree('dock')); expect(await screen.findByRole('textbox')).toBe(input);
});
