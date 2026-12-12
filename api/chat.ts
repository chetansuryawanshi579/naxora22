import { handleChatRequest } from "../server/handlers"

export default {
  fetch(request: Request) {
    return handleChatRequest(request)
  },
}
