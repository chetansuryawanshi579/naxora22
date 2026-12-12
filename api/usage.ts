import { handleUsageRequest } from "../server/handlers"

export default {
  fetch(request: Request) {
    return handleUsageRequest(request)
  },
}
