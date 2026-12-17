import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.use({
  baseURL: "http://127.0.0.1:5173",
  viewport: { width: 1440, height: 1000 },
  reducedMotion: "reduce",
  actionTimeout: 7000,
});

test.beforeEach(async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(
    page.getByRole("heading", { name: "店员菜单权限", exact: true }),
  ).toBeVisible();
});

test("renders all menus and protects required system access", async ({
  page,
}) => {
  await expect(page.locator(".employee-item")).toHaveCount(5);
  await expect(page.locator(".permission-row")).toHaveCount(11);
  await expect(page.getByRole("switch", { checked: true })).toHaveCount(11);
  await expect(
    page.getByRole("switch", { name: "我的门店菜单可见" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("switch", { name: "AI 履约助手菜单可见" }),
  ).toBeDisabled();
  await expect(page.locator(".sync-state")).toContainText("配置已保存");
});

test("saves changed permissions, restores them on reload, and records an audit event", async ({
  page,
}) => {
  const toggle = page.getByRole("switch", {
    name: "商品管理菜单可见",
    exact: true,
  });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(page.getByLabel("商品管理权限范围")).toBeDisabled();
  await expect(page.locator(".sync-state")).toContainText("未保存");
  await page.getByRole("button", { name: "保存配置", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "花艺店员的权限配置已保存",
  );
  await expect(page.locator(".sync-state")).toContainText("配置已保存");
  await page.reload({ waitUntil: "networkidle" });
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await page.getByRole("tab", { name: "操作记录", exact: true }).click();
  await expect(page.locator(".activity-entry")).toHaveCount(4);
  await expect(page.locator(".activity-entry").first()).toContainText(
    "调整了 1 项菜单配置",
  );
});

test("resets only the current employees unsaved changes after confirmation", async ({
  page,
}) => {
  const toggle = page.getByRole("switch", {
    name: "商品管理菜单可见",
    exact: true,
  });
  await toggle.click();
  await page.getByRole("button", { name: "重置", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "继续编辑" }).click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await page.getByRole("button", { name: "重置", exact: true }).click();
  await page.getByRole("button", { name: "确认重置" }).click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(page.locator(".sync-state")).toContainText("配置已保存");
});

test("keeps independent drafts when switching employees", async ({ page }) => {
  const toggle = page.getByRole("switch", {
    name: "商品管理菜单可见",
    exact: true,
  });
  await toggle.click();
  await page
    .locator(".employee-list")
    .getByRole("button", { name: /林小满/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "林小满", exact: true }),
  ).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await page
    .locator(".employee-list")
    .getByRole("button", { name: /花艺店员/ })
    .click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(page.locator(".employee-name .unsaved-dot")).toHaveCount(1);
});

test("updates available actions when the permission scope changes", async ({
  page,
}) => {
  await page
    .getByLabel("商品管理权限范围", { exact: true })
    .selectOption("read");
  await expect(
    page
      .locator(".permission-row")
      .filter({ has: page.getByLabel("商品管理权限范围", { exact: true }) })
      .locator(".action-list"),
  ).toHaveText("查看");
  await page
    .locator(".category-tabs")
    .getByRole("button", { name: "客户经营", exact: true })
    .click();
  await page
    .getByLabel("优惠券发放权限范围", { exact: true })
    .selectOption("edit");
  const couponRow = page
    .locator(".permission-row")
    .filter({ has: page.getByLabel("优惠券发放权限范围") });
  await expect(couponRow.locator(".action-list")).toHaveText("查看发放");
  await expect(couponRow.locator(".action-list")).not.toContainText("删除");
});

test("searches staff names and accounts, handles empty results, and filters stores", async ({
  page,
}) => {
  await page.getByRole("textbox", { name: "搜索店员" }).fill("不存在");
  await expect(page.getByText("没有找到这位店员")).toBeVisible();
  await page.getByRole("button", { name: "清空筛选", exact: true }).click();
  await page.getByLabel("按门店筛选店员").selectOption("jingan");
  await expect(page.locator(".employee-item")).toHaveCount(1);
  await expect(
    page.getByRole("heading", { name: "许知夏", exact: true }),
  ).toBeVisible();
  await page.getByLabel("按门店筛选店员").selectOption("all");
  await page.getByRole("textbox", { name: "搜索店员" }).fill("chenyiran");
  await expect(page.locator(".employee-item")).toHaveCount(1);
  await expect(page.locator(".employee-item")).toContainText("陈亦然");
});

test("searches menus and clears empty results", async ({ page }) => {
  await page.getByRole("button", { name: "搜索菜单", exact: true }).click();
  await page
    .getByRole("textbox", { name: "搜索菜单", exact: true })
    .fill("花材");
  await expect(page.locator(".permission-row")).toHaveCount(1);
  await page
    .getByRole("textbox", { name: "搜索菜单", exact: true })
    .fill("不存在");
  await expect(
    page.getByRole("heading", { name: "没有找到相关菜单" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "查看全部菜单", exact: true }).click();
  await expect(page.locator(".permission-row")).toHaveCount(11);
});

test("bulk changes preserve required menus and stay within the selected group", async ({
  page,
}) => {
  await page.getByRole("button", { name: "批量设置权限" }).click();
  await page.getByRole("button", { name: "关闭可选菜单", exact: true }).click();
  await expect(page.getByRole("switch", { checked: true })).toHaveCount(2);
  await expect(
    page.getByRole("switch", { name: "我的门店菜单可见" }),
  ).toHaveAttribute("aria-checked", "true");
  await page
    .locator(".category-tabs")
    .getByRole("button", { name: "商品运营", exact: true })
    .click();
  await page.getByRole("button", { name: "批量设置权限" }).click();
  await page.getByRole("button", { name: "全部开启", exact: true }).click();
  await expect(page.getByRole("switch", { checked: true })).toHaveCount(4);
  await page.getByRole("button", { name: "批量设置权限" }).click();
  await page.getByRole("button", { name: "全部设为只读", exact: true }).click();
  for (const select of await page.locator(".permission-row select").all())
    await expect(select).toHaveValue("read");
  await page
    .locator(".category-tabs")
    .getByRole("button", { name: /全部菜单/ })
    .click();
  await expect(page.getByRole("switch", { checked: true })).toHaveCount(6);
  await expect(page.getByLabel("履约工作台权限范围")).toHaveValue("edit");
});

test("previews and applies role templates without changing employee identity", async ({
  page,
}) => {
  await page.getByRole("tab", { name: "角色模板" }).click();
  const template = page
    .locator(".template-row")
    .filter({ has: page.getByRole("heading", { name: /配送专员/ }) });
  await template.getByRole("button", { name: "查看权限明细" }).click();
  await expect(page.getByRole("dialog")).toContainText("默认开启 4 项菜单");
  await page.getByRole("button", { name: "为花艺店员应用" }).click();
  await expect(page.getByRole("tab", { name: /店员权限/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("switch", { checked: true })).toHaveCount(4);
  await expect(page.locator(".selected-employee-description")).toContainText(
    "花艺师",
  );
  await expect(page.locator(".sync-state")).toContainText("未保存");
});

test("validates duplicate accounts and adds a persisted employee with role defaults", async ({
  page,
}) => {
  await page.getByRole("button", { name: "添加店员", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("店员姓名").fill("苏禾");
  await dialog.getByPlaceholder("例如 linxiaoman").fill("staff");
  await dialog.getByRole("button", { name: "添加店员", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("此账号已被使用");
  await dialog.getByPlaceholder("例如 linxiaoman").fill("suhe");
  await dialog.getByLabel("所属门店").selectOption("jingan");
  await dialog.getByLabel("初始角色").selectOption("service");
  await dialog.getByRole("button", { name: "添加店员", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "苏禾", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".employee-item")).toHaveCount(6);
  await expect(page.getByRole("switch", { checked: true })).toHaveCount(6);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator(".employee-item")).toHaveCount(6);
  await page
    .locator(".employee-list")
    .getByRole("button", { name: /苏禾/ })
    .click();
  await expect(page.locator(".selected-employee-description")).toContainText(
    "静安花园店",
  );
});

test("exports audit records as a CSV download", async ({ page }) => {
  await page.getByRole("tab", { name: "操作记录" }).click();
  await expect(page.locator(".activity-entry")).toHaveCount(3);
  await page.getByRole("button", { name: "仅看花艺店员" }).click();
  await expect(page.locator(".activity-entry")).toHaveCount(1);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出记录" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain("huajianji-permission-audit-");
  expect(await download.failure()).toBeNull();
});

test("supports tab keyboard navigation, save shortcut, and dialog focus restoration", async ({
  page,
}) => {
  await page.getByRole("tab", { name: /店员权限/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "角色模板" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByRole("tab", { name: "操作记录" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.keyboard.press("Home");
  await page
    .getByRole("switch", { name: "商品管理菜单可见", exact: true })
    .click();
  await page.keyboard.press("Control+s");
  await expect(page.locator(".sync-state")).toContainText("配置已保存");
  const guide = page.getByRole("button", { name: "权限配置指南", exact: true });
  await guide.click();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "关闭弹窗" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "了解了" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(guide).toBeFocused();
});

test("previews sidebar modules and navigates to the corresponding permissions", async ({
  page,
}) => {
  await page
    .getByRole("navigation", { name: "主导航" })
    .getByRole("button", { name: "商品管理", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("商品运营 · 访问预览");
  await expect(page.locator(".module-preview-list > div")).toHaveCount(4);
  await page.getByRole("button", { name: "配置此模块权限" }).click();
  await expect(page.locator(".category-active")).toHaveText("商品运营");
  await expect(page.locator(".permission-row")).toHaveCount(4);
});

test("updates the local administrator profile", async ({ page }) => {
  await page.getByRole("button", { name: "账户菜单" }).click();
  await page.getByRole("button", { name: "个人设置", exact: true }).click();
  await page.getByLabel("显示名称").fill("顾青");
  await page.getByRole("button", { name: "保存设置", exact: true }).click();
  await expect(page.locator(".account-avatar")).toHaveText("青");
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator(".account-avatar")).toHaveText("青");
});

test("mobile navigation is hidden until opened and is keyboard dismissible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".sidebar")).toBeHidden();
  const opener = page.getByRole("button", { name: "打开导航" });
  await opener.click();
  await expect(page.locator(".sidebar")).toBeVisible();
  await expect(page.getByRole("button", { name: "关闭导航" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator(".sidebar")).toBeHidden();
  await expect(opener).toBeFocused();
  await page
    .locator(".category-tabs")
    .getByRole("button", { name: "门店", exact: true })
    .click();
  await expect(page.locator(".permission-row")).toHaveCount(2);
  await expect(page.getByRole("switch", { checked: true })).toHaveCount(2);
});

test("keeps content within phone, tablet, and desktop viewports", async ({
  page,
}) => {
  for (const width of [360, 390, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    const bounds = await page.locator(".permissions-panel").boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
  }
});

test("has no automated accessibility violations in tabs and help dialog", async ({
  page,
}) => {
  for (const name of [/店员权限/, /角色模板/, /操作记录/]) {
    await page.getByRole("tab", { name }).click();
    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations.map(
        (v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`,
      ),
    ).toEqual([]);
  }
  await page.getByRole("button", { name: "权限配置指南", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCSS("opacity", "1");
  const results = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .analyze();
  expect(results.violations).toEqual([]);
});

test("mobile interface and disabled permission states remain accessible", async ({
  page,
}) => {
  await page
    .getByRole("switch", { name: "商品管理菜单可见", exact: true })
    .click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".sidebar")).toBeHidden();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});

test("reports unavailable browser storage without losing the draft", async ({
  page,
}) => {
  await page.evaluate(() => {
    Object.defineProperty(Storage.prototype, "setItem", {
      value: () => {
        throw new DOMException("Storage quota exceeded", "QuotaExceededError");
      },
    });
  });
  await page
    .getByRole("switch", { name: "商品管理菜单可见", exact: true })
    .click();
  await page.getByRole("button", { name: "保存配置", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("浏览器存储空间不可用");
  await expect(page.locator(".sync-state")).toContainText("未保存");
});

test("recovers safely from malformed saved browser data", async ({ page }) => {
  await page.evaluate(() =>
    localStorage.setItem("huajianji-access-v1", "{invalid data"),
  );
  await page.reload({ waitUntil: "networkidle" });
  await expect(
    page.getByRole("heading", { name: "店员菜单权限", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".employee-item")).toHaveCount(5);
  await expect(page.locator(".permission-row")).toHaveCount(11);
});

test("long staff names and usernames do not overlap the mobile status", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "添加店员", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("店员姓名").fill("春日花间集门店管理协作员");
  await dialog
    .getByPlaceholder("例如 linxiaoman")
    .fill("spring_flower_manager");
  await dialog.getByRole("button", { name: "添加店员", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "春日花间集门店管理协作员",
      exact: true,
    }),
  ).toBeVisible();
  const identity = await page.locator(".selected-employee-info").boundingBox();
  const status = await page.locator(".sync-state").boundingBox();
  expect(identity!.x + identity!.width).toBeLessThanOrEqual(status!.x);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
