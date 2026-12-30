/**
 * @license
 * Copyright 2025-2026 Open Home Foundation
 * SPDX-License-Identifier: Apache-2.0
 */

import { Matter } from "@matter/main/model";
import "../src/register.js";

describe("fork extensions", () => {
    for (const [cluster, id, name] of [
        ["OccupancySensing", 0xfff10001, "RadarMaxDistance"],
        ["BridgedDeviceBasicInformation", 0xfff11001, undefined],
    ] as const) {
        it(`resolves vendor attributes on ${cluster}`, () => {
            const matches = [...Matter.clusters].filter(model => model.name === cluster);
            expect(matches.length).equals(1);
            const attribute = Matter.clusters(matches[0].id!)?.attributes(id);
            expect(attribute).not.equals(undefined);
            if (name) expect(attribute?.name).equals(name);
            expect(Matter.clusters(matches[0].id!)?.attributes.require("ClusterRevision")).not.equals(undefined);
        });
    }
});
