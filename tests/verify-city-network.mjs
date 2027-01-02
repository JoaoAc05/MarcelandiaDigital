import assert from "node:assert/strict";
import {
  cityMap,
  municipalities,
  network,
  isAvailable,
  compileNetworkConfig,
  normalizeCityName,
  homeView,
  clampView,
  zoomView,
  tripPath,
  layoutMunicipalityLabels,
} from "../src/dev/city-network-policy.ts";
import {
  networkSignPosition,
  networkExitStyle,
  networkExitFootprint,
  showNetworkExitLabel,
  NETWORK_EXIT_ROTATION,
} from "../src/dev/city-network-sign-policy.ts";
import { cityBounds } from "../src/data.ts";
import {
  travelStage,
  travelProgress,
  DEPARTURE_MS,
  ARRIVAL_MS,
  TRAVEL_MS,
} from "../src/dev/city-network-travel-policy.ts";

assert.equal(cityMap.source, "IBGE · Malha Municipal 2025");
assert.equal(municipalities.size, 142);
assert.equal(cityMap.municipalities.length, 142);
assert.equal(municipalities.get("5101837").name, "Boa Esperança do Norte");
assert.equal(municipalities.get("5105580").name, "Marcelândia");
for (const m of cityMap.municipalities) {
  assert.match(m.id, /^51\d{5}$/);
  assert.ok(m.d.startsWith("M") && m.d.endsWith("Z") && m.d.length > 20);
  assert.ok(
    m.point[0] > 0 &&
      m.point[0] < cityMap.width &&
      m.point[1] > 0 &&
      m.point[1] < cityMap.height,
  );
}
assert.equal(network.currentCityId, "5105580");
assert.equal(cityMap.municipalities.filter((m) => isAvailable(m.id)).length, 2);
assert.equal(isAvailable("5107909"), true);
assert.throws(() =>
  compileNetworkConfig({
    currentCityId: "5105580",
    destinations: [
      { municipalityId: "5105580", enabled: true, url: "javascript:alert(1)" },
    ],
  }),
);
assert.throws(() =>
  compileNetworkConfig({ currentCityId: "5105580", destinations: [] }),
);
assert.throws(() =>
  compileNetworkConfig({
    currentCityId: "5105580",
    destinations: [
      {
        municipalityId: "5105580",
        enabled: true,
        url: "https://marcelandiadigital.com.br/",
      },
      { municipalityId: "5105580", enabled: true, url: "https://example.org/" },
    ],
  }),
);
assert.equal(normalizeCityName("Marcelândia"), "marcelandia");
assert.deepEqual(clampView(-100, -100, 1), homeView);
const v = zoomView(homeView, 3, municipalities.get("5105580").point);
assert.equal(v.zoom, 3);
assert.ok(
  v.x >= 0 &&
    v.y >= 0 &&
    v.x + v.width <= cityMap.width &&
    v.y + v.height <= cityMap.height,
);
assert.equal(clampView(9999, 9999, 99).zoom, 4);
const point = municipalities.get("5105580").point;
assert.ok(tripPath(point, point).endsWith(point.join(",")));
const [x, z] = networkSignPosition(cityBounds);
// Rotated board and monument fit the west shoulder and front green edge.
for (const style of ["sign", "monument"]) {
  const [halfX, halfZ] = networkExitFootprint(style);
  assert.ok(
    x - halfX > -cityBounds.halfWidth && x + halfX < cityBounds.roadXs[0] - 5.4,
  );
  assert.ok(z + halfZ < cityBounds.center[1] + cityBounds.depth / 2);
  assert.ok(z > cityBounds.frontRoad);
}
assert.equal(NETWORK_EXIT_ROTATION, Math.PI / 2);
assert.equal(networkExitStyle(undefined), "sign");
assert.equal(networkExitStyle("monument"), "monument");
assert.throws(() => networkExitStyle("other"));
assert.equal(showNetworkExitLabel(1, false), false);
assert.equal(showNetworkExitLabel(2.1, false), true);
assert.equal(showNetworkExitLabel(2.1, true), false);
assert.equal(showNetworkExitLabel(3.4, true), true);
for (const [width, height] of [
  [1000, 700],
  [366, 350],
]) {
  const labels = layoutMunicipalityLabels(
    homeView,
    width,
    height,
    network.currentCityId,
    null,
  );
  const scale = Math.min(width / homeView.width, height / homeView.height);
  assert.ok(labels.some((l) => l.municipality.id === network.currentCityId));
  assert.ok(labels.length >= 4);
  assert.ok(labels.every((l) => l.fontSize * scale >= 11.99));
  const closer = layoutMunicipalityLabels(
    v,
    width,
    height,
    network.currentCityId,
    null,
  );
  assert.ok(closer.some((l) => l.municipality.id === network.currentCityId));
}
console.log(
  "PASS: 142 municipal divisions, available destinations, safe URLs, map zoom, screen-sized labels, travel, exit styles and front-edge placement.",
);

assert.equal(travelStage(0), "departure");
assert.equal(travelStage(DEPARTURE_MS), "road");
assert.equal(travelStage(ARRIVAL_MS), "arrival");
assert.ok(TRAVEL_MS > ARRIVAL_MS && TRAVEL_MS < 8000);
assert.equal(travelProgress(-100), 0);
assert.equal(travelProgress(TRAVEL_MS + 100), 1);
assert.ok(travelProgress(2000) > travelProgress(1000));

const expectedUrls = {
  5105580: "https://marcelandiadigital.com.br/",
  5107909: "https://sinopdigital.com.br/",
};
for (const [id, url] of Object.entries(expectedUrls)) {
  assert.equal(network.destinations.get(id)?.url, url);
  assert.equal(isAvailable(id), true);
}
const otherCityId = Object.keys(expectedUrls).find(
  (id) => id !== network.currentCityId,
);
const originPoint = municipalities.get(network.currentCityId).point;
const destinationPoint = municipalities.get(otherCityId).point;
assert.ok(
  tripPath(originPoint, destinationPoint).startsWith(
    "M" + originPoint.join(","),
  ),
);
assert.ok(
  tripPath(originPoint, destinationPoint).endsWith(destinationPoint.join(",")),
);

// On a compact map both active cities must remain named even with one pin.
for (const selected of Object.keys(expectedUrls)) {
  const labels = layoutMunicipalityLabels(homeView, 366, 300, selected, null);
  for (const id of Object.keys(expectedUrls)) {
    assert.ok(
      labels.some((label) => label.municipality.id === id),
      "Active city label missing: " + id,
    );
  }
}
