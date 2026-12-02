export default {
  path: "/tool",
  redirect: "/tool/index",
  meta: {
    icon: "ri:tools-fill",
    title: "工具与模型",
    rank: 5
  },
  children: [
    {
      path: "/tool/index",
      name: "ToolManagement",
      component: () => import("@/views/tool/index.vue"),
      meta: {
        title: "工具与模型"
      }
    }
  ]
} satisfies RouteConfigsTable;
