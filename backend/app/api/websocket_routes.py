"""WebSocket endpoint for live queue updates."""

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.websocket.connection_manager import manager

router = APIRouter(prefix="/ws", tags=["websocket"])


@router.websocket("/queue")
async def queue_updates(websocket: WebSocket) -> None:
    """Keep a client connected to receive queue update events."""
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
