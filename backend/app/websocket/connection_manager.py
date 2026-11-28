"""Manage active WebSocket clients and broadcast queue update events."""

import logging
from typing import Any

from fastapi import WebSocket
from starlette.websockets import WebSocketDisconnect

logger = logging.getLogger(__name__)


class ConnectionManager:
    """Track connected clients and safely broadcast JSON messages."""

    def __init__(self) -> None:
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> None:
        """Accept and track a client connection."""
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info("WebSocket client connected")

    def disconnect(self, websocket: WebSocket) -> None:
        """Remove a client connection if it is currently tracked."""
        try:
            self.active_connections.remove(websocket)
        except ValueError:
            return
        logger.info("WebSocket client disconnected")

    async def broadcast_queue_update(
        self,
        department: str,
        data: dict[str, str],
    ) -> None:
        """Broadcast a queue update event to all active clients."""
        message: dict[str, Any] = {
            "event": "QUEUE_UPDATED",
            "department": department,
            "data": data,
        }
        disconnected: list[WebSocket] = []

        for connection in tuple(self.active_connections):
            try:
                await connection.send_json(message)
            except (WebSocketDisconnect, OSError, RuntimeError):
                logger.warning("Removing disconnected WebSocket client")
                disconnected.append(connection)

        for connection in disconnected:
            self.disconnect(connection)


manager = ConnectionManager()
