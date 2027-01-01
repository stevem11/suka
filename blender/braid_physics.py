"""Make braids from a Braid Studio GLB move in Blender (tested on 4.2).

1. File > Import > glTF 2.0 and pick the exported .glb
2. Open this file in Blender's Text Editor and press Run Script
3. Press play. Animate the head and its braids' guides to see them swing.
"""
import bpy
from mathutils import Vector
from mathutils.geometry import intersect_point_line


def rig(obj, data):
    flat, pinned = list(data["path"]), int(data["pinned"])
    # glTF is Y-up, Blender is Z-up
    pts = [obj.matrix_world @ Vector((flat[i], -flat[i + 2], flat[i + 1])) for i in range(0, len(flat), 3)]
    if len(pts) < 2 or pinned >= len(pts):
        return False  # lies on the scalp: nothing to simulate
    weight, stiff, damp = float(data["weight"]), float(data["stiffness"]), float(data["damping"])
    col = obj.users_collection[0]

    # guide: a chain of edges driven by a soft body, held where the braid is on the scalp
    mesh = bpy.data.meshes.new(obj.name + "_guide")
    mesh.from_pydata(pts, [(i, i + 1) for i in range(len(pts) - 1)], [])
    guide = bpy.data.objects.new(obj.name + "_guide", mesh)
    col.objects.link(guide)
    for i in range(len(pts)):
        guide.vertex_groups.new(name=f"n{i}").add([i], 1.0, "REPLACE")
    pin = guide.vertex_groups.new(name="pin")
    pin.add(list(range(max(1, pinned))), 1.0, "REPLACE")
    pin.add(list(range(max(1, pinned), len(pts))), 0.0, "REPLACE")
    soft = guide.modifiers.new("Softbody", "SOFT_BODY").settings
    soft.use_goal, soft.vertex_group_goal = True, "pin"
    soft.goal_default, soft.goal_min, soft.goal_max = 1.0, 0.0, 1.0
    soft.goal_spring, soft.goal_friction = 0.9, 5.0
    soft.mass = 0.1 + weight * 0.9
    soft.friction = 0.5 + damp * 8
    soft.use_edges, soft.pull, soft.push = True, 0.98, 0.98
    soft.bend = 0.5 + stiff * 9
    soft.use_edge_collision = True

    # one bone per segment, following the guide
    arm = bpy.data.armatures.new(obj.name + "_rig")
    rig_obj = bpy.data.objects.new(obj.name + "_rig", arm)
    col.objects.link(rig_obj)
    bpy.context.view_layer.objects.active = rig_obj
    bpy.ops.object.mode_set(mode="EDIT")
    for i in range(len(pts) - 1):
        bone = arm.edit_bones.new(f"b{i}")
        bone.head, bone.tail = pts[i], pts[i + 1]
        if (bone.tail - bone.head).length < 1e-4:
            bone.tail = bone.head + Vector((0, 0, -1e-3))
    bpy.ops.object.mode_set(mode="OBJECT")
    for i in range(len(pts) - 1):
        cons = rig_obj.pose.bones[f"b{i}"].constraints
        a = cons.new("COPY_LOCATION")
        a.target, a.subtarget = guide, f"n{i}"
        b = cons.new("STRETCH_TO")
        b.target, b.subtarget = guide, f"n{i + 1}"
        b.volume = "NO_VOLUME"

    # weight every vertex to its nearest segment, blended with the neighbour
    groups = [obj.vertex_groups.new(name=f"b{i}") for i in range(len(pts) - 1)]
    mids = [(pts[i] + pts[i + 1]) / 2 for i in range(len(pts) - 1)]
    for v in obj.data.vertices:
        p = obj.matrix_world @ v.co
        i = min(range(len(mids)), key=lambda k: (p - mids[k]).length_squared)
        t = intersect_point_line(p, pts[i], pts[i + 1])[1]
        t = min(1.0, max(0.0, t))
        j = i - 1 if t < 0.5 else i + 1
        share = abs(t - 0.5) if 0 <= j < len(groups) else 0.0
        groups[i].add([v.index], 1.0 - share, "REPLACE")
        if share:
            groups[j].add([v.index], share, "ADD")
    obj.modifiers.new("Braid rig", "ARMATURE").object = rig_obj
    rig_obj.hide_render = True
    return True


def main():
    made = 0
    for obj in list(bpy.context.scene.objects):
        if obj.type != "MESH":
            continue
        if obj.name.startswith("Head"):
            if not any(m.type == "COLLISION" for m in obj.modifiers):
                obj.modifiers.new("Collision", "COLLISION")
            continue
        data = obj.get("braid")
        if data is not None and "Braid rig" not in obj.modifiers and rig(obj, data.to_dict()):
            made += 1
    print(f"Rigged {made} hanging braid(s).")


main()
