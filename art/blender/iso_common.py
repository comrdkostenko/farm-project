"""Общие настройки 2.5D-рендера: сцена, камера, свет, материалы, примитивы.

Используется скриптами моделей (seed_shop.py и т.д.), чтобы все спрайты
получались в одном масштабе, ракурсе и свете (см. docs/ART.md).

Система координат модели:
- 1 единица Blender = 1 клетка игры (тайл 64×32 px).
- Центр основания объекта — в начале координат, пол — z = 0.
- Ось +X Blender = ось +x игры (вправо-вниз на экране),
  ось -Y Blender = ось +y игры (влево-вниз на экране).
- Видимые стены: грань -Y (левая, освещённая) и грань +X (правая, в тени).
"""
import base64
import math
import os

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

# Масштаб игры: ширина клетки на экране, px (тайл 64×32 → изометрия 2:1)
TILE_PX = 64
# Рендерим в 2 раза крупнее, в игре спрайт уменьшается (чётче при зуме)
RENDER_SCALE = 2

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_color(h, alpha=1.0):
    h = h.lstrip('#')
    rgb = [srgb_to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)]
    return (*rgb, alpha)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 64
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    # Standard — цвета палитры не искажаются (без AgX/Filmic)
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.compression = 100
    return scene


_materials = {}


def material(hex_code, roughness=0.8):
    """Матовый материал по цвету палитры (кэшируется по цвету)."""
    if hex_code in _materials:
        return _materials[hex_code]
    mat = bpy.data.materials.new('mat_' + hex_code.lstrip('#'))
    try:
        mat.use_nodes = True  # в Blender 5 ноды включены всегда
    except Exception:
        pass
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = hex_color(hex_code)
    bsdf.inputs['Roughness'].default_value = roughness
    _materials[hex_code] = mat
    return mat


def mesh_object(name, verts, faces, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def box(name, x0, x1, y0, y1, z0, z1, hex_code):
    """Параллелепипед по границам (плоские грани — стиль low-poly)."""
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
         (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4),
         (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return mesh_object(name, v, f, material(hex_code))


def quad(name, pts, hex_code):
    """Плоская пластина по 4 точкам (навесы, вывески)."""
    return mesh_object(name, pts, [(0, 1, 2, 3)], material(hex_code))


def prism_x(name, x0, x1, profile, hex_code):
    """Призма вдоль оси X; profile — список (y, z) по контуру сечения."""
    n = len(profile)
    v = [(x0, y, z) for y, z in profile] + [(x1, y, z) for y, z in profile]
    f = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        f.append((i, j, n + j, n + i))
    return mesh_object(name, v, f, material(hex_code))


def prism_y(name, y0, y1, profile, hex_code):
    """Призма вдоль оси Y; profile — список (x, z) по контуру сечения."""
    n = len(profile)
    v = [(x, y0, z) for x, z in profile] + [(x, y1, z) for x, z in profile]
    f = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    for i in range(n):
        j = (i + 1) % n
        f.append((j, i, n + i, n + j))
    return mesh_object(name, v, f, material(hex_code))


def lowpoly_blob(name, cx, cy, cz, sx, sy, sz, hex_code, segments=7):
    """Гранёный «мешок»/куст: сплюснутая UV-сфера с малым числом граней."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=5,
                                         location=(cx, cy, cz))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sy, sz)
    obj.data.materials.append(material(hex_code))
    return obj


def add_shadow_catcher(size=6):
    """Невидимая земля, которая принимает только тень (фон остаётся прозрачным)."""
    s = size / 2
    obj = mesh_object('shadow_catcher', [(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)],
                      [(0, 1, 2, 3)], material('#808080'))
    obj.is_shadow_catcher = True
    return obj


def setup_light():
    """Единый свет: солнце сверху-слева (по экрану) + мягкое небо."""
    sun_data = bpy.data.lights.new('sun', 'SUN')
    sun_data.energy = 2.6
    sun_data.angle = math.radians(8)  # мягкие края тени
    sun = bpy.data.objects.new('sun', sun_data)
    bpy.context.scene.collection.objects.link(sun)
    # Направление «откуда светит»: со стороны -Y (левая грань) и чуть -X, сверху
    light_from = Vector((-0.35, -0.85, 1.1)).normalized()
    sun.rotation_euler = (-light_from).to_track_quat('-Z', 'Y').to_euler()

    world = bpy.data.worlds.new('world')
    bpy.context.scene.world = world
    try:
        world.use_nodes = True
    except Exception:
        pass
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (1.0, 1.0, 1.0, 1.0)
    bg.inputs['Strength'].default_value = 0.55  # заполняющий свет для теневых граней


def setup_camera(footprint_w, footprint_h, canvas_h_px):
    """Ортокамера изометрии 2:1 под объект footprint_w × footprint_h клеток.

    Холст: ширина = (w + h) * TILE_PX / 2, высота canvas_h_px (в px игры).
    Центр основания объекта попадает в точку на высоте (w + h) * 8 px от низа холста
    (центр ромба основания) — так же, как у прежних текстур зданий.
    Возвращает размер холста и якорь в px игры.
    """
    scene = bpy.context.scene
    canvas_w = (footprint_w + footprint_h) * TILE_PX // 2
    scene.render.resolution_x = canvas_w * RENDER_SCALE
    scene.render.resolution_y = canvas_h_px * RENDER_SCALE
    scene.render.resolution_percentage = 100

    cam_data = bpy.data.cameras.new('iso_cam')
    cam_data.type = 'ORTHO'
    cam_data.sensor_fit = 'HORIZONTAL'
    # Ширина холста в единицах мира: ромб w×h клеток шириной (w + h) / √2 · √2…
    # ширина проекции ромба = (w + h) · cos45° = (w + h) / √2
    cam_data.ortho_scale = (footprint_w + footprint_h) / math.sqrt(2)
    cam = bpy.data.objects.new('iso_cam', cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    # Наклон 60° от вертикали и поворот 45° дают ровно 2:1
    cam.rotation_euler = (math.radians(60), 0, math.radians(45))
    forward = cam.rotation_euler.to_matrix() @ Vector((0, 0, -1))
    cam.location = -forward * 30
    cam_data.clip_end = 100

    # Сдвиг кадра: центр основания → на нужную высоту холста
    anchor_y_px = canvas_h_px - (footprint_w + footprint_h) * TILE_PX // 8
    target_v = 1 - anchor_y_px / canvas_h_px  # world_to_camera_view: 0 внизу, 1 вверху
    # Положение точки в кадре линейно зависит от shift_y: два замера → точное решение
    def v_at(shift):
        cam_data.shift_y = shift
        bpy.context.view_layer.update()
        return world_to_camera_view(scene, cam, Vector((0, 0, 0))).y
    v0, v1 = v_at(0.0), v_at(0.1)
    cam_data.shift_y = (target_v - v0) / ((v1 - v0) / 0.1)
    bpy.context.view_layer.update()
    return canvas_w, canvas_h_px, (canvas_w // 2, anchor_y_px)


def check_footprint(footprint_w, footprint_h, canvas_h_px, anchor, tolerance_px=0.5):
    """Проверка договора: углы основания w×h попадают точно в углы ромба клеток игры.

    Сравнивает проекцию камеры Blender с формулой игры
    (экран: dx = (x - y) * 32, dy = (x + y) * 16 от якоря). Печатает отклонение
    в px игры и падает, если оно больше tolerance_px.
    """
    scene = bpy.context.scene
    bpy.context.view_layer.update()
    canvas_w = (footprint_w + footprint_h) * TILE_PX // 2
    hw, hh = footprint_w / 2, footprint_h / 2
    worst = 0.0
    for gx, gy in [(-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh)]:
        # клетка игры (gx, gy) → Blender (X = gx, Y = -gy)
        v = world_to_camera_view(scene, scene.camera, Vector((gx, -gy, 0)))
        px, py = v.x * canvas_w, (1 - v.y) * canvas_h_px
        ex = anchor[0] + (gx - gy) * TILE_PX / 2
        ey = anchor[1] + (gx + gy) * TILE_PX / 4
        worst = max(worst, abs(px - ex), abs(py - ey))
    print(f'Основание {footprint_w}×{footprint_h}: макс. отклонение углов {worst:.3f} px игры')
    assert worst <= tolerance_px, 'Камера не совпадает с сеткой игры'
    return worst


def render(sprite_id, canvas_w, canvas_h, anchor):
    """Рендер в assets/<sprite_id>.png и обновление assets/sprites.js."""
    out_png = os.path.join(REPO_ROOT, 'assets', sprite_id + '.png')
    os.makedirs(os.path.dirname(out_png), exist_ok=True)
    scene = bpy.context.scene
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)
    clean_shadow_alpha(out_png)
    update_sprites_js(sprite_id, out_png, canvas_w, canvas_h, anchor)
    print('Готово:', out_png)


def clean_shadow_alpha(png_path, cutoff=0.14):
    """Убрать слабое затенение от неба на ловце тени.

    Ловец ловит не только тень солнца, но и мягкую «тень неба» по всему холсту:
    в игре это видно как тёмный прямоугольник вокруг здания. Пиксели тени чёрные,
    их прозрачность переводим: всё слабее cutoff → 0, остальное растягиваем.
    Тень солнца и контактная тень у основания остаются.
    """
    import numpy as np
    img = bpy.data.images.load(png_path)
    px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)
    shadow = (px[:, 3] < 1.0) & (px[:, :3].sum(axis=1) < 0.03)
    a = px[shadow, 3]
    px[shadow, 3] = np.clip((a - cutoff) / (1.0 - cutoff), 0.0, 1.0)
    img.pixels[:] = px.ravel()
    img.filepath_raw = png_path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


def update_sprites_js(sprite_id, png_path, canvas_w, canvas_h, anchor):
    """assets/sprites.js — спрайты в base64.

    base64 остался с тех пор, когда игра открывалась через file://. Сейчас игра
    запускается через сервер (ES-модули); переход на обычные PNG — на потом (docs/BUGS.md).

    Формат: window.SPRITES[id] = { src, w, h, originX, originY, scale }.
    Файл пересобирается из всех PNG, перечисленных в art/blender/sprites.txt.
    """
    list_path = os.path.join(os.path.dirname(__file__), 'sprites.txt')
    entries = {}
    if os.path.exists(list_path):
        with open(list_path, encoding='utf-8') as f:
            for line in f:
                parts = line.split()
                if len(parts) == 6 and not line.startswith('#'):
                    entries[parts[0]] = parts[1:]
    entries[sprite_id] = [str(canvas_w), str(canvas_h), str(anchor[0]), str(anchor[1]),
                          str(RENDER_SCALE)]
    with open(list_path, 'w', encoding='utf-8') as f:
        f.write('# id  ширина высота якорьX якорьY масштабРендера (px игры). Пишется скриптами.\n')
        for k in sorted(entries):
            f.write(' '.join([k] + entries[k]) + '\n')

    lines = ['// Сгенерировано art/blender/iso_common.py — не править вручную.',
             '// Спрайты в base64 — осталось с тех пор, когда игра открывалась через file://. Сейчас игра запускается через сервер (ES-модули); переход на обычные PNG — на потом (docs/BUGS.md).',
             'window.SPRITES = {']
    for k in sorted(entries):
        w, h, ax, ay, rs = entries[k]
        png = os.path.join(REPO_ROOT, 'assets', k + '.png')
        with open(png, 'rb') as f:
            b64 = base64.b64encode(f.read()).decode('ascii')
        lines.append(
            f"    '{k}': {{ w: {w}, h: {h}, originX: {int(ax) / int(w):.4f}, "
            f"originY: {int(ay) / int(h):.4f}, scale: {1 / int(rs)}, "
            f"src: 'data:image/png;base64,{b64}' }},")
    lines.append('};')
    with open(os.path.join(REPO_ROOT, 'assets', 'sprites.js'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')
