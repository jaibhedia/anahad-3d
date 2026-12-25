bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(Path('models/Veer.blend').resolve()),compress=True)
bpy.ops.export_scene.gltf(filepath=str(Path('src/cast.glb').resolve()),export_format='GLB',
    export_materials='EXPORT',export_vertex_color='ACTIVE',export_animations=False)
print('Exported',len(bpy.data.meshes),'meshes and',sum(len(m.vertices) for m in bpy.data.meshes),'vertices')
