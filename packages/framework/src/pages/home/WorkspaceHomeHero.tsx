"use client";
import * as React from "react";
import {HeroBanner,WorkspaceIllustration,Button,Icon} from "@vxture/design-system";
import {createHeadlineRotation} from "../../client/headline-rotation.js";
import type {WorkspaceHomePageProps} from "./types.js";
import {navigateLink} from "./shared.js";
import {WorkspaceHomeSection} from "./WorkspaceHomeLayout.js";

export function WorkspaceHomeHero({ hero, onNavigate, headlineRotation }: Pick<WorkspaceHomePageProps, "hero" | "onNavigate" | "headlineRotation">) {
  const [rotated, setRotated] = React.useState<string>();
  React.useEffect(() => {
    setRotated(undefined);
    if (!headlineRotation) return;
    return createHeadlineRotation(headlineRotation.settings, headlineRotation.storageKey).watch(setRotated);
  }, [headlineRotation]);
  const { actions, ...banner } = hero;
  return <WorkspaceHomeSection name="introduction" label={"\u9996\u9875\u5f15\u5bfc"}><HeroBanner variant="feature" {...banner} title={rotated ?? hero.title} illustration={hero.illustration === undefined ? <WorkspaceIllustration /> : hero.illustration}
    actions={actions?.map(action => <Button key={action.id} variant={action.secondary ? "outline" : "default"} nativeButton={false} render={<a href={action.href} onClick={navigateLink(onNavigate)} />}>{action.label}<Icon name={action.icon ?? "arrow-right"} size="sm" aria-hidden="true" /></Button>)} /></WorkspaceHomeSection>;
}
