async (page) => {
  const origin = "http://127.0.0.1:4117",
    checks = [],
    errors = [],
    http = [];
  const error = (e) => errors.push(String(e)),
    response = (r) => {
      if (r.status() >= 400) http.push({ url: r.url(), status: r.status() });
    };
  page.on("pageerror", error);
  page.on("response", response);
  const confirm = async () => {
    const dialog = page.getByRole("dialog", {
      name: "\u786e\u8ba4\u5185\u5bb9\u53d8\u66f4",
    });
    await dialog
      .getByRole("button", { name: "\u786e\u8ba4\u53d8\u66f4" })
      .click();
    await dialog.waitFor({ state: "hidden" });
    await page
      .getByRole("button", { name: "\u65b0\u5efa\u5185\u5bb9" })
      .waitFor({ state: "visible" });
  };
  try {
    await page.setViewportSize({ width: 1868, height: 893 });
    await page.goto(origin + "/operations/frame/content", {
      waitUntil: "networkidle",
      timeout: 90000,
    });
    await page
      .getByRole("button", { name: "\u65b0\u5efa\u5185\u5bb9" })
      .click();
    const title = "FW \u5185\u5bb9\u9a8c\u6536 " + Date.now();
    await page
      .getByRole("textbox", { name: "\u5185\u5bb9\u6807\u9898", exact: true })
      .fill(title);
    await page
      .getByRole("textbox", { name: "\u5185\u5bb9\u8bf4\u660e", exact: true })
      .fill(
        "\u9a8c\u8bc1\u8349\u7a3f\u3001\u9884\u89c8\u3001\u53d1\u5e03\u3001\u5ba1\u8ba1\u4e0e\u6982\u89c8\u8054\u52a8",
      );
    await page
      .getByRole("textbox", { name: "\u6b63\u6587\u5185\u5bb9", exact: true })
      .fill(
        "\u4fdd\u5b58\u8349\u7a3f\u4e0d\u4f1a\u8986\u76d6\u5df2\u53d1\u5e03\u7248\u672c\u3002",
      );
    await page
      .getByRole("textbox", { name: "\u53d8\u66f4\u8bf4\u660e", exact: true })
      .fill("R03 \u6d4f\u89c8\u5668\u529f\u80fd\u9a8c\u6536");
    await page
      .getByRole("button", { name: "\u4fdd\u5b58\u8349\u7a3f", exact: true })
      .click();
    await confirm();
    await page
      .getByRole("button", { name: "\u53d1\u5e03\u7248\u672c", exact: true })
      .waitFor({ state: "visible" });
    if (
      await page
        .getByRole("button", { name: "\u53d1\u5e03\u7248\u672c", exact: true })
        .isDisabled()
    )
      throw Error("Saved draft cannot publish");
    await page
      .getByRole("button", { name: "\u9884\u89c8\u5185\u5bb9", exact: true })
      .click();
    await page
      .getByRole("dialog", { name: "\u5185\u5bb9\u9884\u89c8" })
      .getByText(title, { exact: true })
      .waitFor();
    await page.keyboard.press("Escape");
    await page
      .getByRole("dialog", { name: "\u5185\u5bb9\u9884\u89c8" })
      .waitFor({ state: "hidden" });
    await page
      .getByRole("button", { name: "\u53d1\u5e03\u7248\u672c", exact: true })
      .click();
    await confirm();
    await page
      .getByRole("row")
      .filter({ has: page.getByRole("button", { name: title, exact: true }) })
      .getByText("\u5df2\u53d1\u5e03", { exact: true })
      .waitFor();
    checks.push({ name: "content-save-preview-publish", passed: true });
    await page.screenshot({
      path: "output/playwright/r06-content-published.png",
    });
    await page.goto(origin + "/operations/frame/overview", {
      waitUntil: "networkidle",
    });
    await page
      .getByRole("button", {
        name: "\u5185\u5bb9\u7248\u672c v2 \u5df2\u66f4\u65b0",
      })
      .first()
      .waitFor();
    const published = await page
      .getByRole("link", { name: "\u53d1\u5e03\u5185\u5bb9", exact: true })
      .textContent();
    if (Number(published) < 1)
      throw Error("Overview did not consume published content");
    checks.push({
      name: "overview-content-and-audit-same-source",
      published,
      passed: true,
    });
    await page.goto(origin + "/operations/frame/audit", {
      waitUntil: "networkidle",
    });
    await page
      .getByRole("button", { name: "content.publish", exact: true })
      .first()
      .waitFor();
    await page
      .getByRole("button", { name: "content.publish", exact: true })
      .first()
      .click();
    const audit = page.getByRole("dialog", {
      name: "\u5ba1\u8ba1\u8be6\u60c5",
    });
    await audit.waitFor();
    if (!(await audit.textContent()).includes("\u5173\u8054\u8bf7\u6c42"))
      throw Error("Missing audit correlation");
    await page.keyboard.press("Escape");
    await audit.waitFor({ state: "hidden" });
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "\u5bfc\u51fa\u8bb0\u5f55" })
      .click();
    const exported = await download;
    checks.push({
      name: "audit-details-and-authorized-export",
      filename: exported.suggestedFilename(),
      passed: true,
    });
    const routes = [
      ["/operations/frame/overview", "\u8fd0\u8425\u6982\u89c8"],
      ["/operations/frame/capabilities", "\u4ea7\u54c1\u80fd\u529b"],
      ["/operations/frame/content", "\u4ea7\u54c1\u5185\u5bb9"],
      ["/operations/frame/runtime", "\u8fd0\u884c\u72b6\u6001"],
      ["/operations/frame/audit", "\u64cd\u4f5c\u5ba1\u8ba1"],
      ["/operations/frame/help", "\u5e2e\u52a9\u4e2d\u5fc3"],
      ["/frame/activity", "\u6700\u8fd1\u6d3b\u52a8"],
      ["/frame/help", "\u5e2e\u52a9\u4e2d\u5fc3"],
    ];
    for (const width of [1868, 390]) {
      await page.setViewportSize({ width, height: 893 });
      for (const [href, heading] of routes) {
        const result = await page.goto(origin + href, {
          waitUntil: "networkidle",
          timeout: 90000,
        });
        await page
          .getByRole("heading", { level: 1, name: heading, exact: true })
          .waitFor();
        if (width === 390)
          await page.waitForFunction(() => {
            const f = document.querySelector("[data-slot=shell-sidebar-frame]");
            return !f || f.getBoundingClientRect().width <= 64;
          });
        await page.evaluate(() => document.fonts.ready);
        const geometry = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth > innerWidth,
          header: document
            .querySelector(".vx-product-shell>header")
            ?.getBoundingClientRect().height,
          footers: document.querySelectorAll(".vx-product-shell footer").length,
          h1: document.querySelectorAll("main h1").length,
          content: document
            .querySelector(".vx-shell-content")
            ?.getBoundingClientRect().width,
        }));
        if (
          result.status() !== 200 ||
          geometry.overflow ||
          geometry.header !== 48 ||
          geometry.footers !== 0 ||
          geometry.h1 !== 1 ||
          (width === 390 && geometry.content < 290)
        )
          throw Error(
            "Layout failed: " + JSON.stringify({ href, width, geometry }),
          );
        checks.push({
          name: "page-layout",
          href,
          width,
          ...geometry,
          passed: true,
        });
        if (
          width === 390 &&
          [
            "/operations/frame/content",
            "/operations/frame/audit",
            "/frame/help",
          ].includes(href)
        )
          await page.screenshot({
            path:
              "output/playwright/r06-" +
              href.slice(1).replaceAll("/", "-") +
              "-390.png",
          });
      }
    }
    await page.setViewportSize({ width: 1868, height: 893 });
    await page.goto(origin + "/operations/frame/overview", {
      waitUntil: "networkidle",
    });
    await page.screenshot({
      path: "output/playwright/r06-overview-desktop-final.png",
    });
    return {
      scope: "local development samples; no live platform writes",
      checks,
      errors,
      http,
      passed: !errors.length && !http.length,
    };
  } finally {
    page.off("pageerror", error);
    page.off("response", response);
  }
};
