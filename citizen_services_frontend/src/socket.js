import { io } from "socket.io-client"

let socket = null

export function initSocket() {
  const host = window.location.hostname
  const protocol = window.location.protocol
  const port = window.location.port ? `:${window.location.port}` : ""

  const url = `${protocol}//${host}${port}`

  console.log("Connecting to socket.io at:", url)

  socket = io(url, {
    path: "/socket.io",
    withCredentials: true,
    transports: ["websocket", "polling"],
    reconnectionAttempts: 5,
  })

  return socket
}

export function useSocket() {
  return socket
}
