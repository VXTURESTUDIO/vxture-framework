"use client";
import { useMemo } from "react";
import {
  ProductActivityPage,
  ProductHelpPage,
  type ProductActivityAdapter,
  type ProductHelpTopic,
} from "@vxturestudio/app-framework/pages/react";
import type { Plane } from "@vxturestudio/app-framework/contracts";
import { useShowcaseProductState } from "./product-shell";
import { createWorkSampleClient } from "./work-client";
import { workModel, statusLabels } from "./work-model";
const userTopics: readonly ProductHelpTopic[] = [
  {
    id: "work",
    title: "\u4ece\u8349\u7a3f\u5230\u6267\u884c\u7ed3\u679c",
    category: "\u5de5\u4f5c\u6d41\u7a0b",
    paragraphs: [
      "\u5728\u5168\u90e8\u5de5\u4f5c\u4e2d\u9009\u62e9\u4e00\u9879\u5de5\u4f5c\uff0c\u5148\u5b8c\u5584\u76ee\u6807\u548c\u884c\u52a8\u3002\u4fdd\u5b58\u540e\u663e\u5f0f\u6267\u884c\uff0c\u53ef\u5728\u8fdb\u5c55\u548c\u7ed3\u679c\u9875\u7ee7\u7eed\u67e5\u770b\u3002",
      "\u6267\u884c\u4f1a\u4f7f\u7528\u5f53\u524d\u751f\u6548\u7684\u5e76\u884c\u9650\u5236\u4e0e\u590d\u6838\u89c4\u5219\u3002",
    ],
    actions: [
      { label: "\u67e5\u770b\u5168\u90e8\u5de5\u4f5c", href: "/frame/work" },
    ],
  },
  {
    id: "recovery",
    title: "\u6267\u884c\u7ed3\u679c\u672a\u77e5\u65f6\u600e\u4e48\u529e",
    category: "\u5f02\u5e38\u6062\u590d",
    paragraphs: [
      "\u7f51\u7edc\u4e2d\u65ad\u4e0d\u4ee3\u8868\u6267\u884c\u5931\u8d25\u3002\u91cd\u65b0\u6253\u5f00\u539f\u5de5\u4f5c\uff0c\u6309\u539f\u8bf7\u6c42\u67e5\u8be2\u56de\u6267\uff0c\u4e0d\u8981\u53cd\u590d\u53d1\u8d77\u65b0\u6267\u884c\u3002",
    ],
    actions: [
      {
        label: "\u8fd4\u56de\u6700\u8fd1\u6d3b\u52a8",
        href: "/frame/activity",
      },
    ],
  },
  {
    id: "settings",
    title: "\u7a7a\u95f4\u89c4\u5219\u4e0e\u4e2a\u4eba\u504f\u597d",
    category: "\u7a7a\u95f4\u7ba1\u7406",
    paragraphs: [
      "\u7a7a\u95f4\u8bbe\u7f6e\u7ba1\u7406\u4e1a\u52a1\u89c4\u5219\uff1b\u4e3b\u9898\u3001\u5bc6\u5ea6\u3001\u5b57\u53f7\u548c\u5185\u5bb9\u533a\u5bbd\u5ea6\u7edf\u4e00\u5728\u8d26\u53f7\u9762\u677f\u7684\u4e2a\u4eba\u504f\u597d\u4e2d\u8c03\u6574\u3002",
    ],
    actions: [
      {
        label: "\u6253\u5f00\u7a7a\u95f4\u8bbe\u7f6e",
        href: "/frame/settings",
      },
    ],
  },
];
const opsTopics: readonly ProductHelpTopic[] = [
  {
    id: "configuration",
    title: "\u8c03\u6574\u80fd\u529b\u4e0e\u53d1\u5e03\u914d\u7f6e",
    category: "\u4ea7\u54c1\u8fd0\u8425",
    paragraphs: [
      "\u80fd\u529b\u76ee\u5f55\u662f\u4ea7\u54c1\u4e1a\u52a1\u5b9a\u4e49\u3002\u901a\u8fc7\u80fd\u529b\u914d\u7f6e\u4fee\u6539\u8fd0\u884c\u503c\uff0c\u586b\u5199\u53d8\u66f4\u8bf4\u660e\u3001\u9884\u89c8\u5dee\u5f02\u540e\u786e\u8ba4\u53d1\u5e03\u3002\u4e0d\u8981\u628a\u4ea7\u54c1\u542f\u7528\u72b6\u6001\u5f53\u6210\u5e73\u53f0\u6743\u76ca\u6388\u6743\u3002",
    ],
    actions: [
      {
        label: "\u67e5\u770b\u4ea7\u54c1\u80fd\u529b",
        href: "/operations/frame/capabilities",
      },
    ],
  },
  {
    id: "content",
    title: "\u5185\u5bb9\u8349\u7a3f\u3001\u53d1\u5e03\u4e0e\u6062\u590d",
    category: "\u5185\u5bb9\u7ba1\u7406",
    paragraphs: [
      "\u4fdd\u5b58\u8349\u7a3f\u540e\u9884\u89c8\u5185\u5bb9\uff0c\u786e\u8ba4\u65e0\u8bef\u518d\u53d1\u5e03\u3002\u7ee7\u7eed\u7f16\u8f91\u4e0d\u8986\u76d6\u5df2\u53d1\u5e03\u7248\u672c\uff0c\u6062\u590d\u5386\u53f2\u4f1a\u751f\u6210\u65b0\u8349\u7a3f\u3002",
    ],
    actions: [
      {
        label: "\u7ba1\u7406\u4ea7\u54c1\u5185\u5bb9",
        href: "/operations/frame/content",
      },
    ],
  },
  {
    id: "monitoring",
    title: "\u533a\u5206\u8fd0\u884c\u89c2\u6d4b\u4e0e\u63a5\u5165\u9a8c\u6536",
    category: "\u8fd0\u884c\u4fdd\u969c",
    paragraphs: [
      "\u8fd0\u884c\u72b6\u6001\u6309\u72ec\u7acb\u5065\u5eb7\u63a2\u9488\u53cd\u6620\u5f53\u524d\u8fd0\u884c\u3002\u5e73\u53f0\u63a5\u5165\u7528\u4e8e\u6309\u534f\u8bae\u9884\u68c0\u4e0e\u9a8c\u6536\uff0c\u4e00\u6b21\u9a8c\u6536\u901a\u8fc7\u4e0d\u4ee3\u8868\u6301\u7eed\u5065\u5eb7\u3002",
      "\u672a\u63a5\u5165\u3001\u5df2\u8fc7\u671f\u548c\u65e0\u6743\u9650\u5747\u4e0d\u4ee3\u8868\u6b63\u5e38\u3002\u914d\u7f6e\u3001\u89d2\u8272\u4e0e\u5185\u5bb9\u53d8\u66f4\u53ef\u5230\u64cd\u4f5c\u5ba1\u8ba1\u67e5\u8be2\u3002",
    ],
    actions: [
      {
        label: "\u67e5\u770b\u8fd0\u884c\u72b6\u6001",
        href: "/operations/frame/runtime",
      },
      {
        label: "\u67e5\u8be2\u64cd\u4f5c\u5ba1\u8ba1",
        href: "/operations/frame/audit",
      },
    ],
  },
];
export function FrameProductSupport({
  plane,
  view,
  navigate,
}: {
  plane: Plane;
  view: "activity" | "help";
  navigate: (href: string) => void;
}) {
  const { workspaceKey } = useShowcaseProductState(plane);
  const adapter = useMemo<ProductActivityAdapter>(() => {
    const client = createWorkSampleClient(workspaceKey, "normal", 6);
    return {
      async read(signal) {
        const boot = await client.bootstrap(signal),
          page = await client.adapter.list(
            boot.context,
            { q: "", status: "all", sort: "updated", page: 1 },
            signal,
          );
        return page.items.map((raw: unknown) => {
          const r = workModel.parseRecord(raw);
          return {
            id: r.id,
            title: r.title,
            description: r.description,
            occurredAt: r.updatedAt,
            status: statusLabels[r.status],
            href:
              "/frame/work" +
              (r.status === "running"
                ? "/execution"
                : r.status === "completed"
                  ? "/result"
                  : "") +
              "?record=" +
              encodeURIComponent(r.id),
          };
        });
      },
    };
  }, [workspaceKey]);
  return view === "help" ? (
    <ProductHelpPage
      topics={plane === "workforce" ? opsTopics : userTopics}
      onNavigate={navigate}
    />
  ) : (
    <ProductActivityPage adapter={adapter} onNavigate={navigate} />
  );
}
