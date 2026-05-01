import { userResource } from "@/data/user"
import { createRouter, createWebHistory } from "vue-router"
import { session } from "./data/session"

const routes = [
  {
    path: "/home",
    name: "Home",
    component: () => import("@/pages/Home.vue"),
  },
  {
    path: "/account/login",
    name: "Login",
    component: () => import("@/pages/Login.vue"),
  },
  {
    path: "/tree-cutting-app",
    name: "TreeCuttingApp",
    component: () => import("@/pages/tree_cutting/TreeCuttingApp.vue"),
  },
]

// Always align this with the path from which Frappe serves your Vue app
const routerBase = "/citizen_services_frontend"

const router = createRouter({
  history: createWebHistory(routerBase),
  routes,
})

router.beforeEach(async (to, from, next) => {
  let isLoggedIn = session.isLoggedIn
  try {
    await userResource.promise
  } catch (error) {
    isLoggedIn = false
  }

  if (to.name === "Login" && isLoggedIn) {
    next({ name: "Home" })
  } else if (to.name !== "Login" && !isLoggedIn) {
    next({ name: "Login" })
  } else {
    next()
  }
})

export default router
