import { createApp } from "vue"
import App from "./App.vue"
import router from "./router"
import { initSocket } from "./socket"

import {
  Alert,
  Badge,
  Button,
  Dialog,
  ErrorMessage,
  FormControl,
  Input,
  TextInput,
  frappeRequest,
  pageMetaPlugin,
  resourcesPlugin,
  setConfig,
} from "frappe-ui"

import "./index.css"

const globalComponents = {
  Button,
  TextInput,
  Input,
  FormControl,
  ErrorMessage,
  Dialog,
  Alert,
  Badge,
}

const app = createApp(App)

// Configure Frappe resource fetcher
setConfig("resourceFetcher", frappeRequest)

// Register plugins
app.use(router)
app.use(resourcesPlugin)
app.use(pageMetaPlugin)

// Initialize Socket.io and attach to global properties
const socket = initSocket()
app.config.globalProperties.$socket = socket

// Register global components
for (const key in globalComponents) {
  app.component(key, globalComponents[key])
}

// Mount Vue app
app.mount("#app")
