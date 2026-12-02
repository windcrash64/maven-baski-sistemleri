"""Render the brand's original material study using Blender in background mode.

blender -b --factory-startup -P studio/material-study.py -- output.png [width]
The image is art direction, independent of machine and manufacturer photography.
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
destination = Path(args[0]).resolve()
width = int(args[1]) if len(args) > 1 else 1600
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 36 if width > 900 else 12
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.render.resolution_x = width
scene.render.resolution_y = round(width * .76)
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new("Studio ambient")
scene.world.use_nodes = True
scene.world.node_tree.nodes.get('Background').inputs[0].default_value = (.8,.84,.9,1)
scene.world.node_tree.nodes.get('Background').inputs[1].default_value = .23

def linear(hexcode):
    rgb = [int(hexcode[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(v/12.92 if v < .04045 else ((v+.055)/1.055)**2.4 for v in rgb)

def finish(name, colour, roughness=.54):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*linear(colour),1)
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = roughness
    tex = tree.nodes.new('ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value = 380
    bump = tree.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = .16
    bump.inputs['Distance'].default_value = .0014
    tree.links.new(tex.outputs['Fac'],bump.inputs['Height'])
    tree.links.new(bump.outputs['Normal'],shader.inputs['Normal'])
    return mat

def printed(name, design):
    # Camera-independent artwork in sheet coordinates. Straight registration
    # lines stay attached to the sheet as its surface curls away from the bed.
    n = 1536
    y,x = np.mgrid[0:n,0:n].astype(np.float32)/(n-1)
    palette = [linear(c) for c in ('162b92','214bd1','1c74cc','73ced1','f4ddac','ff7649','e13635','3b246c')]
    if design == 'ribbon':
        bands = np.hypot((x-.03)*1.12,(y-.48)*2.7)*8.4 + .18*np.sin(y*8)
        idx = np.floor(bands).astype(int)%len(palette)
        values = np.asarray(palette)[idx]
        lines = (bands%1 > .81) & (bands%1 < .86)
        values[lines] = linear('fbebcc')
    else:
        dist = np.hypot((x-.83)*1.25,(y-.34)*.94)
        values = np.empty((n,n,3))
        values[:] = linear('f46538')
        values[(dist<.68) & (dist>.23)] = linear('faaf70')
        values[(dist<.57) & (dist>.29)] = linear('d13438')
        values[(dist<.44) & (dist>.33)] = linear('2e285c')
        values[(x<.035)|(y<.018)] = linear('f6ce89')
    if design == 'ribbon':
        # A fine halftone field and a strip of actual CMYK registration patches.
        region = (x > .56) & (x < .88) & (y < .14)
        dots = ((x*168)%1-.5)**2+((y*222)%1-.5)**2 < .082
        values[region & dots] = linear('23334c')
        for k,c in enumerate(('1598bd','cf3065','f6c832','272832')):
            values[(x > .06+.032*k) & (x < .088+.032*k) & (y>.028) & (y<.041)] = linear(c)
    rgba = np.ones((n,n,4),dtype=np.float32)
    rgba[:,:,:3] = values
    image = bpy.data.images.new(name,width=n,height=n,alpha=False,float_buffer=True)
    image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(rgba.ravel())
    image.update()
    mat = finish(name,'c5c5c5')
    tree = mat.node_tree
    node = tree.nodes.new('ShaderNodeTexImage')
    node.image = image
    tree.links.new(node.outputs['Color'],tree.nodes.get('Principled BSDF').inputs['Base Color'])
    return mat

def sheet(name,path,width,material,rotation,location,thickness):
    verts=[]; faces=[]; distance=[0]
    for i,(y,z) in enumerate(path):
        verts.extend([(-width/2,y,z),(width/2,y,z)])
        if i:
            distance.append(distance[-1]+math.dist(path[i],path[i-1]))
            faces.append((2*i-2,2*i-1,2*i+1,2*i))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    uv=mesh.uv_layers.new(name="Sheet coordinates")
    for poly in mesh.polygons:
        poly.use_smooth=True
        for loop in poly.loop_indices:
            idx=mesh.loops[loop].vertex_index
            uv.data[loop].uv=(idx%2,distance[idx//2]/distance[-1])
    obj.data.materials.append(material)
    solid=obj.modifiers.new('Paper or board edge','SOLIDIFY')
    solid.thickness=thickness
    solid.offset=-1
    bevel=obj.modifiers.new('Light on cut edge','BEVEL')
    bevel.width=thickness/3
    bevel.segments=2
    obj.rotation_euler.z=math.radians(rotation)
    obj.location=location
    return obj

# The roll is a single continuous surface with a free inner edge.
r=1.05
profile=[(-2.65,.035),(-1.65,.035),(-.55,.035),(.55,.035)]
for i in range(1,211):
    t=i/210
    angle=-math.pi/2+t*math.pi*2.08
    radius=r-.28*t*t
    profile.append((.55+radius*math.cos(angle),.035+r+radius*math.sin(angle)))
sheet('Printed flexible sheet',profile,3.7,printed('Concentric process inks','ribbon'),-12,(.36,.25,.065),.013)
sheet('Printed rigid board',[(-1.85,0),(1.85,0)],4.2,printed('Solid ink overlaps','board'),-28,(-.88,-.66,.064),.045)
sheet('Backing board',[(-1.64,0),(1.64,0)],4.15,finish('Deep blue board','202f77'),-36,(-.92,-.66,.025),.022)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,0))
bpy.context.object.data.materials.append(finish('Neutral warm sweep','e9e2cf',.85))

def point_at(obj,point):
    obj.rotation_euler=(Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()

def softbox(name,at,power,size,colour):
    lamp=bpy.data.lights.new(name,'AREA')
    lamp.energy=power
    lamp.shape='DISK'
    lamp.size=size
    lamp.color=colour
    obj=bpy.data.objects.new(name,lamp)
    scene.collection.objects.link(obj); obj.location=at; point_at(obj,(0,0,.35))

softbox('High side key',(-4.8,-4,7.8),1300,3.15,(1,.91,.78))
softbox('Large window',(4,3.9,6.1),540,5.5,(.83,.92,1))
bpy.ops.object.camera_add(location=(6.8,-8.3,6.25))
cam=bpy.context.object
point_at(cam,(-.18,-.35,.74))
cam.data.type='ORTHO'
cam.data.ortho_scale=7.35
scene.camera=cam
scene.render.image_settings.file_format='WEBP' if destination.suffix.lower()=='.webp' else 'PNG'
scene.render.image_settings.quality=90
scene.render.filepath=str(destination)
bpy.ops.render.render(write_still=True)

