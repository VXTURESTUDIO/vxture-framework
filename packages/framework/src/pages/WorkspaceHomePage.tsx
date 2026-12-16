"use client";
/** Homepage convenience assembly; section implementations are independent and homepage-scoped. */
import { WorkspaceHomeLayout, WorkspaceHomeSection } from "./home/WorkspaceHomeLayout.js";
import { WorkspaceHomeHero } from "./home/WorkspaceHomeHero.js";
import { WorkspaceMetrics } from "./home/WorkspaceMetrics.js";
import { WorkspaceRecentWork } from "./home/WorkspaceRecentWork.js";
import { WorkspaceBusinessPanels } from "./home/WorkspaceBusinessPanels.js";
import { WorkspaceRecommendedAgents } from "./home/WorkspaceRecommendedAgents.js";
import { WorkspaceQuickActions, WorkspaceShortcuts } from "./home/WorkspaceHomeLinks.js";
import type { WorkspaceHomePageProps } from "./home/types.js";
export * from "./home/types.js";
export * from "./home/WorkspaceHomeLayout.js";
export * from "./home/WorkspaceHomeHero.js";
export * from "./home/WorkspaceMetrics.js";
export * from "./home/WorkspaceRecentWork.js";
export * from "./home/WorkspaceBusinessPanels.js";
export * from "./home/WorkspaceRecommendedAgents.js";
export * from "./home/WorkspaceHomeLinks.js";

/** Convenience assembly. Products may instead compose exported blocks in any order. */
export function WorkspaceHomePage({ hero, recentWork, metrics, quickActions, shortcuts, businessPanels, recommendedAgents, allWorkHref, locale, timeZone, copy, onNavigate, workMenu, headlineRotation, summary, children }: WorkspaceHomePageProps) {
  const metricNavigate = metrics?.onNavigate ?? onNavigate;
  const quickNavigate = quickActions?.onNavigate ?? onNavigate;
  const shortcutNavigate = shortcuts?.onNavigate ?? onNavigate;
  const agentNavigate = recommendedAgents?.onNavigate ?? onNavigate;
  return <WorkspaceHomeLayout>
    <WorkspaceHomeHero hero={hero} {...(onNavigate ? { onNavigate } : {})} {...(headlineRotation ? { headlineRotation } : {})} />
    {metrics && <WorkspaceMetrics {...metrics} {...(metricNavigate ? {onNavigate: metricNavigate} : {})} />}
    {summary && <WorkspaceHomeSection name="supplement" label="Summary">{summary}</WorkspaceHomeSection>}
    {recentWork && <WorkspaceRecentWork recentWork={recentWork} {...(allWorkHref ? {allWorkHref} : {})} {...(locale ? {locale} : {})} {...(timeZone ? {timeZone} : {})} {...(copy ? {copy} : {})} {...(onNavigate ? {onNavigate} : {})} {...(workMenu ? {workMenu} : {})} />}
    {businessPanels && <WorkspaceBusinessPanels {...businessPanels}/>}
    {(quickActions || shortcuts) && <WorkspaceBusinessPanels
      {...(quickActions ? {primary:<WorkspaceQuickActions {...quickActions} {...(quickNavigate ? {onNavigate:quickNavigate} : {})}/>} : {})}
      {...(shortcuts ? {secondary:<WorkspaceShortcuts {...shortcuts} {...(shortcutNavigate ? {onNavigate:shortcutNavigate} : {})}/>} : {})}/>}
    {recommendedAgents && <WorkspaceRecommendedAgents {...recommendedAgents} {...(agentNavigate ? {onNavigate:agentNavigate} : {})}/>}
    {children && <WorkspaceHomeSection name="supplement" label="Additional content">{children}</WorkspaceHomeSection>}
  </WorkspaceHomeLayout>;
}
