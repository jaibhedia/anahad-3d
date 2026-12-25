"""Lofts and tapered sweeps for the segmented character meshes.
Artist coordinates are Y up, forward -Z. Blender stores them as X, -Z, Y.
"""
import bpy, bmesh
from math import sin, cos, pi
from mathutils import Vector
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
mat=bpy.data.materials.new('Hand painted')
mat.use_nodes=True
tree=mat.node_tree
vc=tree.nodes.new('ShaderNodeVertexColor')
vc.layer_name='Paint'
tree.links.new(vc.outputs['Color'],tree.nodes['Principled BSDF'].inputs['Base Color'])
tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.62

def place(name,x=0):
    global root
    root=bpy.data.objects.new(name,None)
    root.location.x=x
    bpy.context.collection.objects.link(root)

def start():
    global verts,colors,faces
    verts,colors,faces=[],[],[]

def finish(name,x=0,y=0,z=0):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(a,-c,b) for a,b,c in verts],[],faces)
    mesh.update()
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth=True
    paint=mesh.color_attributes.new(name='Paint',type='BYTE_COLOR',domain='POINT')
    for i,c in enumerate(colors):
        paint.data[i].color_srgb=((c>>16)/255,((c>>8)&255)/255,(c&255)/255,1)
    mesh.materials.append(mat)
    obj=bpy.data.objects.new(name,mesh)
    obj.parent=root
    obj.location=(x,-z,y)
    bpy.context.collection.objects.link(obj)
    start()
    return obj

def rings(c,rows):
    last=None
    for row in rows:
        indices=[]
        for v in row:
            colors.append(c)
            indices.append(len(verts))
            verts.append(tuple(v))
        if last is None:
            faces.append(indices[::-1])
        else:
            for i in range(len(indices)):
                faces.append((last[i-1],last[i],indices[i],indices[i-1]))
        last=indices
    faces.append(last)

def loft(c,rows,n=16):
    # Each profile contains height, radii, and optional offsets for the centre.
    loops=[]
    for y,w,d,*center in rows:
        x,z=center or (0,0)
        loops.append([(x+w*cos(a*2*pi/n),y,z+d*sin(a*2*pi/n)) for a in range(n)])
    rings(c,loops)

def orb(c,x,y,z,w,h=None,d=None,n=12,roll=0):
    h=h or w
    d=d or w
    loops=[]
    for i in range(1,n//2+2):
        b=pi*(i/(n//2+2)-.5)
        row=[]
        for j in range(n):
            a=2*pi*j/n
            X,Y=w*cos(a)*cos(b),h*sin(b)
            row.append((x+X*cos(roll)-Y*sin(roll),y+X*sin(roll)+Y*cos(roll),z+d*sin(a)*cos(b)))
        loops.append(row)
    rings(c,loops)

def strand(c,pts,n=8):
    loops=[]
    points=[Vector(p[:3]) for p in pts]
    side=None
    for i,v in enumerate(points):
        t=(points[min(i+1,len(pts)-1)]-points[max(i-1,0)]).normalized()
        if side is None: side=t.orthogonal().normalized()
        normal=t.cross(side).normalized()
        side=normal.cross(t).normalized()
        loops.append([v+pts[i][3]*(side*cos(j*2*pi/n)+normal*sin(j*2*pi/n)) for j in range(n)])
    rings(c,loops)

def band(c,y,r,d,h):
    loft(c,[(y-h/2,r*.97,d*.97),(y-h*.29,r,d),(y+h*.29,r,d),(y+h/2,r*.97,d*.97)])
def jewel(c,x,y,z,w,h,d):
    loft(c,[(y-h,.002,.002,x,z),(y,w,d,x,z),(y+h,.002,.002,x,z)],6)
def loop(c,x,y,z,r,s):
    strand(c,[(x+r*cos(i*pi/8),y+r*sin(i*pi/8),z,s) for i in range(17)],6)

start()
