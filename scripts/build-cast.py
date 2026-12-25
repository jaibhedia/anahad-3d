"""Build the character set with Blender MCP in an isolated headless bpy process."""
from pathlib import Path
import asyncio
import os
os.environ['BLENDER_MCP_DISABLE_TELEMETRY'] = '1'
from blender_mcp import server
from blender_mcp.bundled.addon import BlenderMCPServer

# Share Blender's main thread with the MCP tool. No open TCP listener or
# separate GUI instance is needed to pass the commands to the bundled add-on.
class InProcess:
    def __init__(self):
        self.addon = BlenderMCPServer()
        self.sock = None

    def send_command(self, name, params):
        if name != 'execute_code':
            raise ValueError(name)
        return self.addon.execute_code(**params)

async def main():
    server._blender_connection = InProcess()
    code = '\n'.join(Path(__file__).with_name(name+'.py').read_text()
                     for name in ['sculpt','hero','demons','cast'])
    blocks = await server.mcp.call_tool('execute_blender_code', {'code': code})
    if isinstance(blocks, tuple):
        blocks = blocks[0]
    print(blocks[0].text)
    if 'Code executed successfully' not in blocks[0].text:
        raise SystemExit(1)

if __name__ == '__main__':
    asyncio.run(main())
    # Some bpy 4.3 wheels crash in native library teardown on macOS after
    # exporting glTF. Only finish after checking both saved files on disk.
    import sys
    import struct
    data = Path('src/cast.glb').read_bytes()
    if struct.unpack('<4sII', data[:12]) != (b'glTF', 2, len(data)) or not Path('models/Veer.blend').stat().st_size:
        raise ValueError('Incomplete Blender export')
    sys.stdout.flush()
    sys.stderr.flush()
    if sys.platform == 'darwin':
        os._exit(0)
