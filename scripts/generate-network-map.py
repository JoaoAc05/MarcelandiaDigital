"""Convert the official MT municipal shapefile to lightweight, shared-edge SVG paths.
Usage: python scripts/generate-network-map.py /path/MT_Municipios_2025.shp
Requires: pyshp, Shapely >= 2.1 (GEOS >= 3.12).
"""
import json
import math
import sys
from pathlib import Path

import shapefile
from shapely import coverage_is_valid, coverage_simplify, make_valid, union_all
from shapely.geometry import Point, shape

source = Path(sys.argv[1])
reader = shapefile.Reader(str(source), encoding="utf-8")
records = [(r.record.as_dict(), shape(r.shape.__geo_interface__)) for r in reader.iterShapeRecords()]
records.sort(key=lambda r: r[0]["CD_MUN"])
assert len(records) == 142
geometries = [make_valid(g) if not g.is_valid else g for _, g in records]
# Topology-preserving coverage simplification: shared municipal boundaries use the same vertices.
assert coverage_is_valid(geometries), "Input municipal coverage has inconsistent boundaries"
simplified = coverage_simplify(geometries, tolerance=0.0075, simplify_boundary=True)
assert coverage_is_valid(simplified) and all(g.is_valid and not g.is_empty for g in simplified)
outline = union_all(simplified)
xmin, ymin, xmax, ymax = outline.bounds
cos_lat = math.cos(math.radians((ymin + ymax) / 2))
scale = 900 / ((xmax - xmin) * cos_lat)
width = 954
height = round((ymax - ymin) * scale + 54, 2)

def project(x, y):
    return [round((x-xmin)*cos_lat*scale+27, 2), round((ymax-y)*scale+27, 2)]

def ring_path(ring):
    coords = [project(x, y) for x, y in list(ring.coords)[:-1]]
    return "M" + "L".join(f"{x:g},{y:g}" for x,y in coords) + "Z"

def path(geom):
    polys = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
    return "".join(ring_path(p.exterior) + "".join(ring_path(r) for r in p.interiors)
                   for p in polys)

result = []
for (record, original), geom in zip(records, simplified):
    code, name = record["CD_MUN"], record["NM_MUN"]
    # Reference points are inside the territory, not purported city-center coordinates.
    rep = geom.representative_point()
    # Marcelândia municipal seat: IBGE MUE 2022, coordinates rounded in official map.
    if code == "5105580":
        rep = Point(-54.52, -11.08)
        assert geom.covers(rep)
    result.append({"id":code,"name":name,"d":path(geom),"point":project(rep.x,rep.y)})
assert {"5101837","5105580"} <= {r["id"] for r in result}
data = {"source":"IBGE · Malha Municipal 2025","width":width,"height":height,"outline":path(outline),"municipalities":result}
dest = Path(__file__).resolve().parents[1] / "src/dev/data/mato-grosso-2025.json"
dest.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
print(f"{len(result)} municípios, {dest.stat().st_size:,} bytes, {width} × {height}; cobertura válida")
