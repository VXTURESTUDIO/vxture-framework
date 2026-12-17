import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DashboardTemplate, DetailPageTemplate, FormPageTemplate, ListPageTemplate, ResultPageTemplate } from '../packages/framework/dist/pages/react.js';
const mark = text => h('span',null,text);
function ordered(html,labels){let last=-1;for(const label of labels){const next=html.indexOf(label);assert.ok(next>last,`${label} must follow previous content`);last=next;}}
test('App pages own ordering and compose public DS layout',()=>{
 ordered(renderToStaticMarkup(h(DashboardTemplate,{header:mark('HEADER'),metrics:mark('METRICS'),entries:mark('ENTRIES')},mark('BODY'))),['HEADER','METRICS','ENTRIES','BODY']);
 ordered(renderToStaticMarkup(h(ListPageTemplate,{header:mark('HEADER'),summary:mark('SUMMARY'),filters:mark('FILTERS'),bulkBar:mark('BULK'),table:mark('TABLE'),footer:mark('FOOTER')})),['HEADER','SUMMARY','FILTERS','BULK','TABLE','FOOTER']);
 ordered(renderToStaticMarkup(h(DetailPageTemplate,{header:mark('HEADER'),aside:mark('ASIDE')},mark('BODY'))),['HEADER','BODY','ASIDE']);
 ordered(renderToStaticMarkup(h(FormPageTemplate,{header:mark('HEADER'),footer:mark('ACTIONS')},mark('FIELDS'))),['HEADER','FIELDS','ACTIONS']);
 assert.match(renderToStaticMarkup(h(ResultPageTemplate,{title:'RESULT',description:'DETAIL',actions:mark('RETURN')})),/RESULT[\s\S]*DETAIL[\s\S]*RETURN/);
});
test('optional page slots leave no phantom content',()=>{assert.equal(renderToStaticMarkup(h(DashboardTemplate)),renderToStaticMarkup(h(DashboardTemplate,{header:null,metrics:null,entries:null,children:null})));});
