# Cultural atlas

The [Leaflet 1.9.4 API](https://leafletjs.com/reference-1.9.4.html) supports raster overlays and vector layers on low-end devices without WebGL. [Leaflet.markercluster 1.5.3](https://github.com/Leaflet/Leaflet.markercluster/tree/v1.5.3) groups nearby records and expands coincident points. [MapLibre GL JS](https://maplibre.org/) would make sense for a future vector tile service. This catalogue can serve the entire atlas locally with the application. No map API key, remote tile request, analytics, geolocation permission or third-party tracking is needed.

## Meaning and limitations

- The server renders a navigable list of public, published records. The client progressively adds a map. Marker links and list links open the same catalogue records with provenance.
- A public point may represent a site, settlement or the approximate centre of a broad area. The import policy governs precision. Never include private or unapproved locations in the page, even in the JSON.
- A festival, musical tradition, practice, archive or institution without its own coordinates can appear via an explicit public *observed in*, *located in* or *headquarters in* relationship to a mapped public place. An **Associated with** label distinguishes these markers. Multiple links to one place yield one marker per subject and place pair. Cluster counts measure map entries. No geographic inference is made from ethnicity, spoken languages or affiliation.
- Year filters refer to the dates on records, such as an institution's founding year. Undated records drop out when a year limit is active. The boundaries remain contemporary throughout. An empty result says nothing about whether a tradition exists in an area.
- The browser tests each point against generalized polygons for navigation. It falls back from local area to district and province when necessary. Assignment near a border can be approximate. It never becomes a claim or an export field. Administrative divisions and labels are for orientation only. These maps have no legal standing.
- The 775 third-level features include areas such as segments of protected land. They cannot be used to count municipalities. The selector includes the parent district to disambiguate repeated names. District and local names retain source orthography. Interface translations have not undergone community review.

## Sources and rights

The bundled map combines independent works with distinct licenses.

| Component | Source, rights and changes |
| --- | --- |
| Administrative polygons | [Nepal – Subnational Administrative Boundaries, COD-AB v01](https://data.humdata.org/dataset/cod-ab-npl), Survey Department of Nepal and United Nations Resident Coordinator's Office in Nepal, via OCHA HDX. [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). Derived work with reduced precision, simplified polygons, selected attributes and local labels. The Commons is responsible for modifications. No endorsement is implied. The source cites 14 March 2024 as the valid-from date. Includes the country, 7 provinces, 77 districts and 775 local areas. |
| Relief and rivers | Made with [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), public domain. Web Mercator crop and local colour palette for relief. Rivers clipped and simplified. |
| Mapping libraries | [Leaflet](../public/map/Leaflet-LICENSE.txt) BSD-2-Clause and [Leaflet.markercluster](../public/map/MarkerCluster-LICENSE.txt) MIT. Distribution CSS, images and minified JS from npm with source map comments removed. |
| Cultural records | Entity and relationship citations and rights apply individually. See [data licenses](../DATA_LICENSES.md). |

## Rebuild the basemap

The committed outputs in `public/map` are ready to serve. Updating them requires a fresh source review. Check the [HDX machine-readable metadata](https://data.humdata.org/api/3/action/package_show?id=cod-ab-npl), current permission terms and administrative changes. Download and verify the archives in a clean working directory. Inspect archive entries before extracting. Use GDAL 3.10.3 with GEOS and WebP support. The shapefiles use WGS84.

| Archive | SHA-256 at build |
| --- | --- |
| [admin.zip](https://data.humdata.org/dataset/07db728a-4f0f-4e98-8eb0-8fa9df61f01c/resource/fed8a143-5390-45cc-a3d0-16900c56d93e/download/npl_admin_boundaries.shp.zip) | `3611eff6227ee590e99536fd71c8f8ce75abd3784f5b5c5a704514bca76597cd` |
| [SR_HR.zip](https://naturalearth.s3.amazonaws.com/10m_raster/SR_HR.zip) | `b2619fff2fc73c17152983c066adfaa25c4b626916b822bad2fae8bcd9be41a5` |
| [ne_10m_rivers_lake_centerlines.zip](https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_rivers_lake_centerlines.zip) | `ded71b01870855ccfe19b51f2ec14c9bb48fae23c0e9f3c11974d426433b5c38` |

Run in Bash. The raster extent in Leaflet matches the pixel-aligned GDAL output. Administrative geometry uses nested longitude and latitude rings keyed by administrative codes.

```bash
unzip admin.zip
unzip ne_10m_rivers_lake_centerlines.zip
gdalwarp -s_srs EPSG:4326 -t_srs EPSG:3857 -te_srs EPSG:4326 -te 72 22 96 35 \
  -ts 2880 0 -r bilinear /vsizip/SR_HR.zip/SR_HR.tif nepal.tif
cat >colors.txt <<'PALETTE'
0 70 76 66
100 124 132 115
145 156 163 139
170 192 190 161
197 211 206 175
221 227 217 188
254 255 250 229
255 255 250 229
PALETTE
gdaldem color-relief nepal.tif colors.txt relief.tif
gdal_translate -of WEBP -co QUALITY=85 relief.tif relief.webp
tol=(0.01 0.01 0.008 0.004)
for level in 0 1 2 3; do
  ogr2ogr -t_srs EPSG:4326 -f GeoJSON -lco COORDINATE_PRECISION=4 \
    -select "adm${level}_name,adm${level}_pcode" -simplify "${tol[$level]}" \
    "a$level.json" "npl_admin$level.shp"
done
ogr2ogr -f GeoJSON -lco COORDINATE_PRECISION=4 -select name -clipsrc 72 22 96 35 \
  -simplify 0.006 rivers.json ne_10m_rivers_lake_centerlines.shp
python3 - <<'PY'
import json
from pathlib import Path

def features(filename):
    return json.loads(Path(filename).read_text())["features"]

def parts(geometry, single):
    coords = geometry["coordinates"]
    return [coords] if geometry["type"] == single else coords

areas = {}
for level in range(4):
    for feature in features(f"a{level}.json"):
        props = feature["properties"]
        code = props[f"adm{level}_pcode"]
        assert code not in areas
        areas[code] = [
            props[f"adm{level}_name"],
            parts(feature["geometry"], "Polygon"),
        ]
rivers = [
    line for feature in features("rivers.json")
    for line in parts(feature["geometry"], "LineString")
]
Path("geography.json").write_text(
    json.dumps({"areas": areas, "rivers": rivers}, separators=(",", ":"))
)
PY
```

Compare `geography.json` and `relief.webp` with the committed outputs and visually inspect map alignment before replacing either. Re-run the browser tests and revisit selector counts if administrative coverage changes.

To audit the libraries, fetch the release archives using `npm pack --ignore-scripts leaflet@1.9.4 leaflet.markercluster@1.5.3`. The SHA-256 digests are `84c65a256e50657896f54c33bd857b6849ebe94c817803be818bf32a3dde0b77` and `fc6b0b1d00b6c708ae54e43ee4a11ac345e41660e19f0a570190bb35babb1a1c`, respectively. Copy the BSD and MIT notices along with the corresponding library files if updating.
