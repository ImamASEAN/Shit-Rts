"""
One-time offline script used to generate src/data/map_data.json.

This is NOT run as part of `npm run build` — it's kept here so the map
generation process is transparent and reproducible. It:

  1. Loads real GeoJSON country boundaries for Albania, Kosovo, and North
     Macedonia (from https://github.com/glynnbird/countriesgeojson, a
     consistent Natural-Earth-derived source that includes Kosovo as its
     own polygon).
  2. Computes a Voronoi partition of each country around its real province
     capital coordinates, clipped to that country's real border, to derive
     province shapes and adjacency from real geography rather than by hand.
  3. Projects everything (equirectangular + cos(latitude) correction) into
     a shared 1000x1000 SVG coordinate space.
  4. Writes the result to map_data.json.

Requires: pip install shapely scipy requests
"""
import json
import math
import urllib.request
from shapely.geometry import Polygon
from scipy.spatial import Voronoi

SOURCE_BASE = "https://raw.githubusercontent.com/glynnbird/countriesgeojson/master/"
FILES = {"ALB": "albania.geojson", "KOS": "kosovo.geojson", "MKD": "macedonia.geojson"}


def fetch(code: str):
    url = SOURCE_BASE + FILES[code]
    with urllib.request.urlopen(url) as r:
        d = json.load(r)
    return d["geometry"]["coordinates"][0]


# Real-world approximate coordinates (lon, lat) for province capitals
CITIES = {
    "ALB": {
        "Tirana": (19.8187, 41.3275),
        "Durres": (19.4565, 41.3231),
        "Shkoder": (19.5126, 42.0683),
        "Vlore": (19.4914, 40.4667),
        "Korce": (20.7808, 40.6186),
    },
    "KOS": {
        "Pristina": (21.1655, 42.6629),
        "Prizren": (20.7397, 42.2139),
        "Peja": (20.2887, 42.6597),
        "Mitrovica": (20.8656, 42.8914),
    },
    "MKD": {
        "Skopje": (21.4254, 41.9981),
        "Ohrid": (20.8016, 41.1231),
        "Bitola": (21.3339, 41.0297),
        "Tetovo": (20.9714, 42.0100),
    },
}


def voronoi_clip(poly, pts_dict):
    names = list(pts_dict.keys())
    pts = [pts_dict[n] for n in names]
    minx, miny, maxx, maxy = poly.bounds
    pad = 5
    extra = [
        (minx - pad, miny - pad), (minx - pad, maxy + pad),
        (maxx + pad, miny - pad), (maxx + pad, maxy + pad),
        ((minx + maxx) / 2, miny - pad * 2), ((minx + maxx) / 2, maxy + pad * 2),
        (minx - pad * 2, (miny + maxy) / 2), (maxx + pad * 2, (miny + maxy) / 2),
    ]
    vor = Voronoi(pts + extra)
    results = {}
    for i, name in enumerate(names):
        region = vor.regions[vor.point_region[i]]
        if -1 in region or len(region) == 0:
            continue
        cell = Polygon([vor.vertices[v] for v in region])
        results[name] = cell.intersection(poly)
    return results


def main():
    polys = {code: Polygon(fetch(code)).buffer(0) for code in FILES}

    out = {code: voronoi_clip(poly, CITIES[code]) for code, poly in polys.items()}

    all_pts_ll = [pt for code in FILES for pt in fetch(code)]
    lons = [p[0] for p in all_pts_ll]
    lats = [p[1] for p in all_pts_ll]
    minlon, maxlon = min(lons), max(lons)
    minlat, maxlat = min(lats), max(lats)
    coslat = math.cos(math.radians((minlat + maxlat) / 2))

    SVG_W = SVG_H = 1000
    MARGIN = 40

    def project(lon, lat):
        return (lon - minlon) * coslat, maxlat - lat

    raw = [project(lo, la) for lo, la in all_pts_ll]
    rminx, rmaxx = min(p[0] for p in raw), max(p[0] for p in raw)
    rminy, rmaxy = min(p[1] for p in raw), max(p[1] for p in raw)
    scale = min((SVG_W - 2 * MARGIN) / (rmaxx - rminx), (SVG_H - 2 * MARGIN) / (rmaxy - rminy))

    def to_svg(lon, lat):
        x, y = project(lon, lat)
        return round(MARGIN + (x - rminx) * scale, 2), round(MARGIN + (y - rminy) * scale, 2)

    def poly_to_svg(poly):
        if poly.is_empty:
            return []
        if poly.geom_type == "MultiPolygon":
            poly = max(poly.geoms, key=lambda g: g.area)
        return [to_svg(lo, la) for lo, la in poly.exterior.coords]

    data = {"countries": {}, "provinces": {}, "cities": {}, "neighbors": {}}
    for code, poly in polys.items():
        data["countries"][code] = poly_to_svg(poly)
    for code, cells in out.items():
        data["provinces"][code] = {name: poly_to_svg(cell) for name, cell in cells.items()}
    for code, pts in CITIES.items():
        data["cities"][code] = {name: list(to_svg(lo, la)) for name, (lo, la) in pts.items()}

    all_cells = {f"{c}_{n}": cell for c, cells in out.items() for n, cell in cells.items()}
    neighbors = {k: [] for k in all_cells}
    keys = list(all_cells)
    for i in range(len(keys)):
        for j in range(i + 1, len(keys)):
            a, b = all_cells[keys[i]].buffer(0.01), all_cells[keys[j]].buffer(0.01)
            if a.intersects(b) and (a.intersection(b).length > 0 or a.intersection(b).area > 0):
                neighbors[keys[i]].append(keys[j])
                neighbors[keys[j]].append(keys[i])
    data["neighbors"] = neighbors

    json.dump(data, open("src/data/map_data.json", "w"), indent=1)
    print("wrote src/data/map_data.json")


if __name__ == "__main__":
    main()
