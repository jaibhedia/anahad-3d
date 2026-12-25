"""blender --background --python scripts/blender/build.py -- [name ...]   (or through Blender MCP, see build-cast.py)"""
import sys, importlib
from pathlib import Path
import bpy
root = Path.cwd(); sys.path.insert(0, str(root/'scripts/blender'))
import sculpt, rig, motion, veer
try: import demons
except ImportError: demons = None
for m in (sculpt, rig, motion, veer, demons):
    if m: importlib.reload(m)
def build(names):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.preferences.filepaths.save_version = 0
    (root/'src/cast').mkdir(exist_ok=True); done = []
    for i, name in enumerate(names):
        R, F = veer.build() if name == 'veer' else getattr(demons, name)()
        sculpt.assemble(F, R); getattr(motion, 'hero' if name == 'veer' else name)(R)
        rig.export(R, root/f'src/cast/{name}.glb'); done.append(R)
        print(name, 'clips', *R.clips, 'bytes', (root/f'src/cast/{name}.glb').stat().st_size)
    for i, R in enumerate(done): R.object.location.x = i*3
    if len(done) == 5: bpy.ops.wm.save_as_mainfile(filepath=str(root/'models/Cast.blend'), compress=True)
argv = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
build(argv or ['veer','imp','brute','caster','king'])
