"""Seed Shop (магазин семян) — здание 2×2 клетки, low-poly.

Запуск (любой из вариантов, из корня репозитория):
    blender -b -P art/blender/seed_shop.py
    python art/blender/seed_shop.py        # если установлен модуль bpy (pip install bpy)
Результат: assets/building_shop.png и обновлённый assets/sprites.js.
Палитра — docs/ART.md (стены #8c5a2b, крыша #b23b3b).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import iso_common as iso  # noqa: E402

WALL = '#8c5a2b'
WALL_DARK = '#66401c'
ROOF = '#b23b3b'
ROOF_EDGE = '#7e2626'
STONE = '#8a8178'
DOOR = '#4a2c14'
GLASS = '#9fd3e6'
CREAM = '#f2e2b8'
LEAF = '#52b788'
SACK = '#c9a66b'
CRATE = '#a0703c'


# Дом строится в «своих» координатах (пол на z = 0.08) и масштабируется классом
# Scaled: так размер дома меняется одной константой HOUSE_SCALE, а пропорции
# фасада, окон и крыши сохраняются.
PLINTH_TOP = 0.06
HOUSE_SCALE = 1.15
HOUSE_SHIFT_Y = -0.06   # чтобы свес крыши сзади не вылезал за основание


class Scaled:
    def __init__(self, s, dy, z_from, z_to):
        self.s, self.dy, self.z_from, self.z_to = s, dy, z_from, z_to

    def x(self, v):
        return v * self.s

    def y(self, v):
        return v * self.s + self.dy

    def z(self, v):
        return self.z_to + (v - self.z_from) * self.s

    def p(self, pt):
        return (self.x(pt[0]), self.y(pt[1]), self.z(pt[2]))

    def box(self, name, x0, x1, y0, y1, z0, z1, c):
        return iso.box(name, self.x(x0), self.x(x1), self.y(y0), self.y(y1), self.z(z0), self.z(z1), c)

    def quad(self, name, pts, c):
        return iso.quad(name, [self.p(pt) for pt in pts], c)

    def prism_y(self, name, y0, y1, profile, c):
        return iso.prism_y(name, self.y(y0), self.y(y1),
                           [(self.x(px), self.z(pz)) for px, pz in profile], c)


def build():
    # Каменная площадка — ровно основание 2×2 клетки: x, y от -1 до 1
    iso.box('plinth', -1.0, 1.0, -1.0, 1.0, 0.0, PLINTH_TOP, STONE)
    build_house(Scaled(HOUSE_SCALE, HOUSE_SHIFT_Y, 0.08, PLINTH_TOP))
    build_props()


def build_house(iso):
    """Дом в собственных координатах; iso здесь — масштабирующая обёртка Scaled."""
    # Дом: пятиугольное сечение, конёк вдоль Y — фронтон с входом смотрит на -Y
    # (левая освещённая грань на экране), длинная стена под скатом — на +X
    x0, x1 = -0.64, 0.64
    y0, y1 = -0.52, 0.8
    wall_top, ridge = 0.92, 1.42
    iso.prism_y('house', y0, y1,
                [(x0, 0.08), (x1, 0.08), (x1, wall_top), (0.0, ridge), (x0, wall_top)], WALL)
    # Тёмный низ стен (обшивка)
    iso.box('skirt', x0 - 0.01, x1 + 0.01, y0 - 0.01, y1 + 0.01, 0.08, 0.18, WALL_DARK)

    # Двускатная крыша с выносом
    ox, oy, t = 0.16, 0.12, 0.07
    ry0, ry1 = y0 - oy, y1 + oy
    k = (ridge - wall_top) / (0.0 - x0)          # уклон ската
    ez = wall_top - ox * k                       # высота свеса
    iso.prism_y('roof_left', ry0, ry1,
                [(x0 - ox, ez), (0.0, ridge), (0.0, ridge + t), (x0 - ox, ez + t)], ROOF)
    iso.prism_y('roof_right', ry0, ry1,
                [(0.0, ridge), (x1 + ox, ez), (x1 + ox, ez + t), (0.0, ridge + t)], ROOF)
    iso.box('ridge', -0.04, 0.04, ry0, ry1, ridge + t - 0.01, ridge + t + 0.04, ROOF_EDGE)
    # Торцевая доска крыши по фронтону
    iso.prism_y('fascia', ry0 - 0.01, ry0 + 0.02,
                [(x0 - ox, ez - 0.02), (0.0, ridge - 0.02), (x1 + ox, ez - 0.02),
                 (x1 + ox, ez + t), (0.0, ridge + t), (x0 - ox, ez + t)], CREAM)

    # Фасад (-Y): витрина с навесом, дверь, вывеска во фронтоне
    f = y0 - 0.02
    iso.box('window_frame', -0.54, -0.06, f, y0, 0.3, 0.72, CREAM)
    iso.box('window', -0.5, -0.1, f - 0.01, y0, 0.34, 0.68, GLASS)
    iso.box('door_frame', 0.08, 0.5, f, y0, 0.08, 0.74, CREAM)
    iso.box('door', 0.12, 0.46, f - 0.01, y0, 0.08, 0.7, DOOR)
    # Полосатый навес над витриной
    n = 5
    ax0, ax1 = -0.6, 0.0
    for i in range(n):
        xa = ax0 + (ax1 - ax0) * i / n
        xb = ax0 + (ax1 - ax0) * (i + 1) / n
        iso.quad(f'awning_{i}', [(xa, y0, 0.86), (xb, y0, 0.86),
                                 (xb, y0 - 0.24, 0.72), (xa, y0 - 0.24, 0.72)],
                 ROOF if i % 2 == 0 else CREAM)
    # Вывеска во фронтоне с ростком
    iso.box('sign', -0.26, 0.26, f - 0.03, f, 0.92, 1.12, CREAM)
    iso.box('sprout_stem', -0.02, 0.02, f - 0.05, f - 0.03, 0.94, 1.04, '#2d6a4f')
    iso.box('sprout_leaf_l', -0.11, -0.01, f - 0.05, f - 0.03, 1.0, 1.06, LEAF)
    iso.box('sprout_leaf_r', 0.01, 0.11, f - 0.05, f - 0.03, 1.02, 1.08, LEAF)

    # Боковая стена (+X): два окна
    for i, (ya, yb) in enumerate([(-0.3, 0.06), (0.3, 0.66)]):
        iso.box(f'side_window_frame_{i}', x1, x1 + 0.02, ya, yb, 0.36, 0.72, CREAM)
        iso.box(f'side_window_{i}', x1, x1 + 0.03, ya + 0.04, yb - 0.04, 0.4, 0.68, GLASS)



def build_props():
    """Мешки и ящик перед фасадом — в координатах основания, без масштаба дома."""
    # Мешки с семенами у витрины
    iso.lowpoly_blob('sack_1', -0.82, -0.8, 0.18, 0.13, 0.11, 0.14, SACK)
    iso.lowpoly_blob('sack_2', -0.58, -0.86, 0.16, 0.12, 0.1, 0.12, SACK)
    iso.lowpoly_blob('sack_3', -0.84, -0.66, 0.3, 0.1, 0.09, 0.1, '#b8925a')

    # Ящик с рассадой у двери
    iso.box('crate', 0.68, 0.94, -0.96, -0.72, PLINTH_TOP, PLINTH_TOP + 0.2, CRATE)
    for i, (cx, cy) in enumerate([(0.74, -0.9), (0.88, -0.9), (0.74, -0.78), (0.88, -0.78)]):
        iso.lowpoly_blob(f'seedling_{i}', cx, cy, PLINTH_TOP + 0.23, 0.06, 0.06, 0.06, LEAF, segments=5)


if __name__ == '__main__':
    iso.reset_scene()
    build()
    iso.add_shadow_catcher()
    iso.setup_light()
    # Холст как у прежней текстуры здания 2×2: 128×174 px игры
    w, h, anchor = iso.setup_camera(2, 2, 174)
    iso.check_footprint(2, 2, h, anchor)
    iso.render('building_shop', w, h, anchor)
