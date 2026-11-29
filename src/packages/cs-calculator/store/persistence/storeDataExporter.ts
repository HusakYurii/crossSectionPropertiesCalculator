import { filesDownloader } from "@/shared/io/FilesDownloader";
import { MIME_JSON } from "@/shared/io/mimeTypes";
import { PROJECT_SOURCE, type ProjectFile } from "./projectFile";
import { normalizeFileName } from "@/shared/io/fileNameUtils";
import type { CSCalculatorState } from "../createCSCalculator.types";

export const EMPTY_PROJECT: ProjectFile = {
    meta: {
        source: PROJECT_SOURCE,
        version: 1,
    },
    appSessionState: {
        showRotationFor: {},
        dimensionLabelOffsets: {},
        compositeLabelOffsets: {},
    },
    state: {
        geometry: {},
        geometryExtra: {},
        crossSectionProperties: {},
        crossSectionPolygon: {},
        crossSectionMesh: {},
    },
}

export const buildProjectFile = ({ store, session }: CSCalculatorState): ProjectFile => ({
    meta: { source: PROJECT_SOURCE, version: 1 },
    appSessionState: {
        showRotationFor: session.showRotationFor,
        dimensionLabelOffsets: session.dimensionLabelOffsets,
        compositeLabelOffsets: session.compositeLabelOffsets,
    },
    state: {
        geometry: store.geometry,
        geometryExtra: store.geometryExtra,
        crossSectionProperties: store.crossSectionProperties,
        crossSectionPolygon: store.crossSectionPolygon,
        crossSectionMesh: store.crossSectionMesh,
    },
});

export const DEFAULT_PROJECT_FILE_NAME = 'project';

export const exportStoreData = (calc: CSCalculatorState, fileName = DEFAULT_PROJECT_FILE_NAME) => {
    filesDownloader.downloadText(normalizeFileName(fileName, 'json', DEFAULT_PROJECT_FILE_NAME), JSON.stringify(buildProjectFile(calc), null, 2), MIME_JSON);
}
