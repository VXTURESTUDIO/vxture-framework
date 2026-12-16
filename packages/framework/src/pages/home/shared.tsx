"use client";
import type * as React from "react";

export const defaultCopy = {
  recentTitle: "\u6700\u8fd1\u5de5\u4f5c", recentDescription: "\u63a5\u7740\u4e0a\u6b21\u7684\u8fdb\u5ea6\uff0c\u7ee7\u7eed\u5411\u524d\u3002",
  allWork: "\u5168\u90e8\u5de5\u4f5c", open: "\u8fdb\u5165", menu: "\u5de5\u4f5c\u64cd\u4f5c",
  empty: "\u4ece\u4e00\u6b21\u5bf9\u8bdd\u5f00\u59cb", emptyDescription: "\u5f00\u59cb\u5de5\u4f5c\u540e\uff0c\u53ef\u4ee5\u5728\u8fd9\u91cc\u7ee7\u7eed\u8ddf\u8fdb\u3002",
  loading: "\u6b63\u5728\u8bfb\u53d6\u6700\u8fd1\u5de5\u4f5c", loadingDescription: "\u8bf7\u7a0d\u5019\u3002",
  anonymous: "\u767b\u5f55\u540e\u67e5\u770b\u6700\u8fd1\u5de5\u4f5c", anonymousDescription: "\u4f7f\u7528\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4\u7684\u6388\u6743\u8d26\u53f7\u7ee7\u7eed\u3002",
  locked: "\u5f53\u524d\u8303\u56f4\u65e0\u6cd5\u67e5\u770b", lockedDescription: "\u8bf7\u786e\u8ba4\u5de5\u4f5c\u7a7a\u95f4\u4e0e\u8bbf\u95ee\u6743\u9650\u3002",
  unavailable: "\u6700\u8fd1\u5de5\u4f5c\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6", unavailableDescription: "\u7a0d\u540e\u91cd\u8bd5\uff0c\u73b0\u6709\u5de5\u4f5c\u4e0d\u4f1a\u4e22\u5931\u3002",
};
export function navigateLink(onNavigate?: (href: string) => void): React.MouseEventHandler<HTMLAnchorElement> {
  return event => {
    if (!onNavigate || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.currentTarget.target === "_blank") return;
    event.preventDefault(); onNavigate(event.currentTarget.getAttribute("href")!);
  };
}
