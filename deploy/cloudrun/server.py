"""Cloud Run entrypoint binding FastAPI (with mounted SPA) to 0.0.0.0:$PORT."""

import os
import uvicorn

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    host = "0.0.0.0" if os.environ.get("K_SERVICE") else "127.0.0.1"
    uvicorn.run("app.main:app", host=host, port=port)
