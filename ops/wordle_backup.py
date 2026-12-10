#!/usr/bin/env python3
"""Create a Wordle-only PostgreSQL custom archive on the private backup runner.

Usage: supply a fresh Neon DSN on stdin, then an output path as the only
argument. The DSN is never stored in the repo or printed. Requires
Debian 13 amd64, Python 3.12, websockets 16, and dpkg-deb.
The database-facing transport is Neon's TLS WebSocket endpoint; only the
in-process forwarding socket on 127.0.0.1 uses plaintext Postgres.
"""
import asyncio, gzip, hashlib, os, pathlib, re, subprocess, sys, tempfile
import urllib.parse as u
import urllib.request as request
import websockets
PGDG = 'https://apt.postgresql.org/pub/repos/apt/'
PG = pathlib.Path('/tmp/wordle-pg18')
LIB = str(PG/'usr/lib/x86_64-linux-gnu')
BIN = PG/'usr/lib/postgresql/18/bin'

def fetch(url):
    with request.urlopen(url, timeout=45) as response:
        return response.read()

def install_client():
    if (BIN/'pg_dump').is_file() and (PG/'usr/lib/x86_64-linux-gnu/libpq.so.5').is_file():
        return
    paragraphs=gzip.decompress(fetch(PGDG+'dists/trixie-pgdg/main/binary-amd64/Packages.gz')).decode().split('\n\n')
    with tempfile.TemporaryDirectory(prefix='wordle-pg-install-') as tmp:
        for name in ('libpq5','postgresql-client-18'):
            entry=next(dict(line.split(': ',1) for line in entry.splitlines() if ': ' in line and not line[0].isspace())
                       for entry in paragraphs if entry.startswith('Package: '+name+'\n'))
            source=entry['Filename']
            if not source.startswith('pool/main/') or '..' in source: raise RuntimeError('Unexpected package path')
            content=fetch(PGDG+source)
            if hashlib.sha256(content).hexdigest()!=entry['SHA256']: raise RuntimeError('Package checksum mismatch')
            local=pathlib.Path(tmp)/(name+'.deb')
            local.write_bytes(content)
            PG.mkdir(parents=True, exist_ok=True)
            subprocess.run(['dpkg-deb','-x',local,PG],check=True)

async def main():
    cfg=u.urlsplit(sys.stdin.readline().strip())
    host=cfg.hostname
    if not host or not re.fullmatch(r'ep-[a-z0-9-]+\.[a-z0-9.-]+\.neon\.tech',host) or cfg.path!='/wordle':
        raise ValueError('Unexpected backup source')
    host=host.replace('-pooler.','.')
    async def proxy(reader, writer):
        async def outbound(ws):
            while chunk:=await reader.read(65536): await ws.send(chunk)
        async def inbound(ws):
            async for chunk in ws:
                if not isinstance(chunk,bytes): raise ValueError('Unexpected nonbinary PG message')
                writer.write(chunk)
                await writer.drain()
        try:
            async with websockets.connect(f'wss://{host}/v2',open_timeout=12,max_size=None,compression=None) as ws:
                tasks=[asyncio.create_task(outbound(ws)),asyncio.create_task(inbound(ws))]
                done,other=await asyncio.wait(tasks,return_when=asyncio.FIRST_COMPLETED)
                for a in other: a.cancel()
                for a in done: a.result()
        except Exception as exc: print(f'Neon transport: {type(exc).__name__}: {exc}',file=sys.stderr)
        finally: writer.close()
    os.umask(0o077)
    install_client()
    async with await asyncio.start_server(proxy,'127.0.0.1',0) as server:
        local_port=server.sockets[0].getsockname()[1]
        lookup={'PGHOST':host,'PGHOSTADDR':'127.0.0.1','PGPORT':str(local_port),'PGUSER':u.unquote(cfg.username),'PGPASSWORD':u.unquote(cfg.password),'PGDATABASE':'wordle','PGSSLMODE':'disable','PGCHANNELBINDING':'disable','PGCONNECT_TIMEOUT':'20','LD_LIBRARY_PATH':LIB}
        out=sys.argv[1]
        run=await asyncio.create_subprocess_exec(str(BIN/'pg_dump'),'--format=custom','--no-owner','--no-acl','--file='+out,env=os.environ|lookup)
        try:
            if await asyncio.wait_for(run.wait(), 90): raise SystemExit('pg_dump did not complete')
        except asyncio.TimeoutError:
            run.kill()
            await run.wait()
            raise SystemExit('pg_dump timed out')
    entries=subprocess.check_output([BIN/'pg_restore','--list',out],env=os.environ|{'LD_LIBRARY_PATH':LIB},text=True)
    for table in ('players','player_stats','game_results'):
        if not re.search(r' TABLE DATA public '+table+r' ',entries): raise SystemExit('Missing table in backup: '+table)
    with open(out,'rb') as archive:
        print('sha256='+hashlib.file_digest(archive,'sha256').hexdigest())

if __name__=='__main__': asyncio.run(main())
