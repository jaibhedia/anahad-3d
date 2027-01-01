"""Rebuild every character through Blender MCP, inside one headless bpy process.

    uv run --python 3.13 --with blender-mcp --with bpy --with numpy scripts/build-cast.py [name ...]
    node scripts/pack-cast.mjs

With a normal Blender install, skip MCP: blender -b --factory-startup -P scripts/blender/build.py
"""
from pathlib import Path
import asyncio, os, struct, sys
os.environ['BLENDER_MCP_DISABLE_TELEMETRY'] = '1'
import bpy  # Initialize Blender on the main thread before MCP imports its native dependencies.
from blender_mcp import server
from blender_mcp.bundled.addon import BlenderMCPServer

# Share Blender's main thread with the MCP tool, so no TCP listener or GUI is needed.
class InProcess:
    def __init__(self):
        self.addon = BlenderMCPServer()
        self.sock = None
    def send_command(self, name, params):
        if name != 'execute_code':
            raise ValueError(name)
        return self.addon.execute_code(**params)

NAMES = sys.argv[1:] or ['veer', 'imp', 'brute', 'caster', 'king', 'grahan', 'props']
async def main():
    server._blender_connection = InProcess()
    script = Path('scripts/blender/build.py').resolve()
    code = f"import sys\nsys.argv = ['blender', '--', *{NAMES!r}]\nexec(compile(open({str(script)!r}).read(), {str(script)!r}, 'exec'), {{'__name__': '__main__'}})"
    blocks = await server.mcp.call_tool('execute_blender_code', {'code': code})
    if isinstance(blocks, tuple): blocks = blocks[0]
    print(blocks[0].text)
    if 'Code executed successfully' not in blocks[0].text: raise SystemExit(1)

asyncio.run(main())
for name in NAMES:
    data = Path(f'src/cast/{name}.glb').read_bytes()
    if struct.unpack('<4sII', data[:12]) != (b'glTF', 2, len(data)): raise ValueError('Incomplete export: ' + name)
sys.stdout.flush(); sys.stderr.flush()
if sys.platform == 'darwin': os._exit(0)  # some bpy wheels crash while unloading on macOS
