"""Caps the size of every request body as it arrives, not only by its Content-Length header
(a chunked request has none): file uploads may be up to the upload limit, everything else is
small. Over the cap, the app is told the client went away (so it stops reading) and whatever it
answers is replaced by a 413."""

from collections.abc import Callable

from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.errors import problem_response


class BodyLimit:
    def __init__(
        self, app: ASGIApp, *, small: int, large: int, allows_large: Callable[[Scope], bool]
    ) -> None:
        self.app, self.small, self.large, self.allows_large = app, small, large, allows_large

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        upload = self.allows_large(scope)
        limit = self.large if upload else self.small
        refuse = (
            problem_response(413, "file_too_big", "That file is over 20 MB. Choose a smaller one.")
            if upload
            else problem_response(413, "too_large", "This request is too large.")
        )
        size = dict(scope["headers"]).get(b"content-length")
        if size is not None and (not size.isdigit() or int(size) > limit):
            await refuse(scope, receive, send)
            return

        received = 0
        over = False
        started = False

        async def counted() -> Message:
            nonlocal received, over
            if over:
                return {"type": "http.disconnect"}
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > limit:
                    over = True
                    return {"type": "http.disconnect"}
            return message

        async def tracked(message: Message) -> None:
            nonlocal started
            if over:
                return  # the app's answer to a cut-off body is replaced below
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, counted, tracked)
        except Exception:
            if not over:
                raise
        if over and not started:
            await refuse(scope, receive, send)
