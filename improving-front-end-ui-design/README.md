# 花间集 · 店员权限管理

基于 React、TypeScript、Vite 与 Tailwind CSS v4 的花店权限管理前端，使用 Framer Motion 实现轻量交互动画。

## 本地运行

```bash
npm install
npm run dev
```

## 功能

- 店员搜索、门店筛选、新增店员与独立编辑草稿。
- 菜单分组、搜索、可见性开关、操作范围与批量配置。
- 系统必选菜单保护、角色模板预览与套用。
- 保存、重置、未保存提醒与 Ctrl/Cmd + S 快捷保存。
- 本地操作记录、CSV 导出与管理员显示名称设置。
- 响应式布局、键盘导航、弹窗焦点管理与减少动态效果支持。

## 验证

```bash
npm run build
npx tsc --noEmit
```

在开发服务器运行于 5173 端口时执行端到端测试：

```bash
npx playwright install --with-deps chromium
npx playwright test tests/access.spec.ts
```

## 数据说明

当前为可交互的本地演示工作区，使用浏览器 localStorage 保存配置与操作记录。未连接实际门店、身份认证或后端权限服务，不会跨浏览器或设备同步。

实际部署时应接入后端接口，并在服务端进行身份校验与操作权限验证。前端菜单开关本身不能替代服务端访问控制。
