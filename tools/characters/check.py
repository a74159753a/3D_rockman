"""Blender-side regression checks for the packed source rigs and exported files."""

from pathlib import Path
import json
import struct
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

folder = Path(__file__).resolve().parents[2] / "art/characters"


def check(name, clip, joints):
    path = folder / name
    bpy.ops.wm.open_mainfile(filepath=str(path.with_suffix(".blend")))
    (rig,) = [obj for obj in bpy.context.scene.objects if obj.type == "ARMATURE"]
    objects = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    assert len([img for img in bpy.data.images if img.packed_file]) == 2
    for obj in objects:
        assert any(m.type == "ARMATURE" and m.object == rig for m in obj.modifiers)
        assert all(abs(sum(g.weight for g in v.groups) - 1) < 1e-4 for v in obj.data.vertices)
    # Track the front of the chin, not the underside inside the neck seal.
    face = bpy.data.objects[name + " / Expression"]
    body = bpy.data.objects[name + " / Body"]
    chin = min(
        (v for v in face.data.vertices if v.co.y < -0.084 and abs(v.co.x) < 0.004), key=lambda v: v.co.z
    ).index
    clips = {"Idle", clip}
    if name == "edge":
        clips.add("FiveCuts")
    assert {a.name for a in bpy.data.actions} == clips
    for action in bpy.data.actions:
        rig.animation_data.action = action
        contacts = []
        hips, stance, lead, shoulders = [], [], [], []
        for frame in range(1, int(action.frame_range[1]) + 1):
            bpy.context.scene.frame_set(frame)
            if action.name in ("RisingCut", "FiveCuts"):
                bones = rig.pose.bones
                hips.append(bones["pelvis"].head.y)
                stance.append(bones["foot.L"].head.y)
                lead.append(bones["foot.R"].head.y)
                shoulders.append(bones["upper_arm.R"].head.y - bones["upper_arm.L"].head.y)
            graph = bpy.context.evaluated_depsgraph_get()
            chin_position = face.evaluated_get(graph).data.vertices[chin].co
            torso = BVHTree.FromObject(body, graph)
            # Keep 10 mm for the maximum downward displacement in Open.
            gap = torso.find_nearest(chin_position)[3]
            assert gap >= 0.010, (name, action.name, frame, "chin clearance", gap)
            low = 10.0
            for obj in objects:
                data = obj.evaluated_get(graph).data
                xyz = np.empty(len(data.vertices) * 3, dtype=np.float32)
                data.vertices.foreach_get("co", xyz)
                assert np.isfinite(xyz).all()
                bottom = xyz[2::3].min()
                assert bottom >= -0.001, (name, action.name, obj.name, frame, bottom)
                if " / Leg." in obj.name:
                    low = min(low, bottom)
            contacts.append(low)
        if hips:
            assert max(stance) - min(stance) < 0.001
            assert max(lead) - min(lead) > 0.40
            assert max(hips) - min(hips) > 0.30
            assert min(shoulders) < -0.19 and max(shoulders) > 0.19
            assert abs(hips[0] - hips[-1]) < 0.001
        if action.name == "HoverFire":
            assert max(contacts) > 0.1
        else:
            assert max(contacts) < 0.001
    with path.with_suffix(".glb").open("rb") as f:
        magic, version, size, n, kind = struct.unpack("<4sIII4s", f.read(20))
        assert (magic, version, kind) == (b"glTF", 2, b"JSON")
        doc = json.loads(f.read(n))
        assert size == f.seek(0, 2)
    assert len(doc["images"]) == 2 and all("bufferView" in item for item in doc["images"])
    assert len(doc["skins"]) == 1
    exported = {doc["nodes"][j]["name"] for j in doc["skins"][0]["joints"]}
    assert set(rig.data.bones.keys()) == exported
    assert set(joints) <= exported
    assert {a["name"] for a in doc["animations"]} == clips
    assert all(node["skin"] == 0 for node in doc["nodes"] if "mesh" in node)
    count = 0
    for mesh in doc["meshes"]:
        for p in mesh["primitives"]:
            assert {"JOINTS_0", "WEIGHTS_0", "NORMAL", "POSITION"} <= set(p["attributes"])
            count += doc["accessors"][p["indices"]]["count"] // 3
    print(f"{name}: {len(exported)} joints, {count} triangles, {sorted(clips)} OK", flush=True)


check("ray", "Charge", ["barrel", "forearm.R"])
check("edge", "RisingCut", ["weapon.R", "hand.R"])
check("kite", "HoverFire", ["weapon.L", "weapon.R", "jet.L", "jet.R"])
