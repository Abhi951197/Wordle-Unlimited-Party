"""Run with: python -m unittest discover -s backend -p test_auth_transport.py.

Uses only a temporary SQLite file and localhost, with generated test credentials.
"""
import asyncio
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from websockets.asyncio.client import connect
from websockets.exceptions import ConnectionClosedError


class AuthTransportTest(unittest.TestCase):
    def test_player_session_and_presence_keep_token_out_of_request_urls(self):
        with tempfile.TemporaryDirectory() as tmp:
            with socket.socket() as listener:
                listener.bind(("127.0.0.1", 0))
                port = listener.getsockname()[1]
            base = f"http://127.0.0.1:{port}"
            logfile = Path(tmp, "app.log")
            env = {**os.environ, "DATABASE_URL": "", "TEST_SQLITE_PATH": str(Path(tmp, "test.db"))}
            command = (
                "import os; from pathlib import Path; import leaderboard;"
                "leaderboard.DATABASE_URL=''; leaderboard.SQLITE_PATH=Path(os.environ['TEST_SQLITE_PATH']);"
                "import uvicorn; from main import app; "
                f"uvicorn.run(app, host='127.0.0.1', port={port})"
            )
            with logfile.open("w") as log:
                api = subprocess.Popen([sys.executable, "-c", command], cwd=Path(__file__).resolve().parent, env=env, stdout=log, stderr=log)
                try:
                    def call(path, payload=None, token=None):
                        headers = {"Content-Type": "application/json"}
                        if token:
                            headers["Authorization"] = f"Bearer {token}"
                        data = json.dumps(payload).encode() if payload is not None else None
                        with urlopen(Request(base + path, data=data, headers=headers), timeout=3) as response:
                            return json.load(response)

                    for attempt in range(60):
                        try:
                            self.assertEqual(call("/health")["status"], "healthy")
                            break
                        except URLError:
                            self.assertIsNone(api.poll())
                            time.sleep(.05)
                    else:
                        self.fail("Local API never started")

                    profile = call("/players/register", {"username": "auth_fixture"})
                    user_id, token = profile["user_id"], profile["leaderboard_token"]
                    self.assertTrue(token)
                    route = "/friends?user_id=" + user_id
                    self.assertIn("friends", call(route, token=token))
                    with self.assertRaises(HTTPError) as denied:
                        call(route)
                    self.assertEqual(denied.exception.code, 403)
                    self.assertTrue(call("/word?difficulty=easy&leaderboard_user_id=" + user_id, token=token)["session_id"])
                    self.assertTrue(call("/daily-word?leaderboard_user_id=" + user_id, token=token)["daily_date"])
                    self.assertTrue(call("/word")["session_id"])

                    async def social():
                        async with connect(f"ws://127.0.0.1:{port}/ws") as ws:
                            await ws.send(json.dumps({"type": "authenticate", "user_id": user_id, "leaderboard_token": token}))
                            self.assertEqual(json.loads(await asyncio.wait_for(ws.recv(), 3))["type"], "authenticated")
                            await ws.send(json.dumps({"type": "presence", "status": "solo"}))
                            self.assertEqual(json.loads(await asyncio.wait_for(ws.recv(), 3))["type"], "presence_ack")
                        async with connect(f"ws://127.0.0.1:{port}/ws") as ws:
                            await ws.send(json.dumps({"type": "authenticate", "user_id": user_id, "leaderboard_token": "invalid-fixture"}))
                            with self.assertRaises(ConnectionClosedError):
                                await asyncio.wait_for(ws.recv(), 3)

                    asyncio.run(social())
                    self.assertIn("entries", call("/leaderboard"))
                finally:
                    api.terminate()
                    api.wait(timeout=10)

            captured = logfile.read_text()
            self.assertIn("/friends?user_id=", captured)
            self.assertIn('WebSocket /ws', captured)
            self.assertTrue(token not in captured, "Test credentials must not appear in server logs")


if __name__ == "__main__":
    unittest.main()
