export default {
  path: "/upload",
  redirect: "/upload/index",
  meta: {
    icon: "ep:upload",
    title: "上传中心",
    rank: 4
  },
  children: [
    {
      path: "/upload/index",
      name: "UploadCenter",
      component: () => import("@/views/upload/index.vue"),
      meta: {
        title: "上传中心"
      }
    }
  ]
} satisfies RouteConfigsTable;
