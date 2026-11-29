import { markRaw } from 'vue';
import { PROJECT_SOURCE } from "./projectFile";
import type { ProjectFile, ProjectState } from "./projectFile";
import type { CSCalculator } from "../createCSCalculator.types";
import type { PersistedSessionState } from "../csCalculatorSessionState.types";
import type { DimensionLabelOffsetKey } from "@packages-cs-calculator/types/dimensionLabels";
import type { ImportResult, ReadProjectResult } from "./storeDataImporter.types";

type NormalizedProject = {
    state: ProjectState;
    session: PersistedSessionState;
};

const isRecord = (value: unknown): value is Record<string, any> => {
    return value !== null && typeof value === 'object';
}

const isStoreDataValid = (data: unknown): data is Record<string, any> => {
    return isRecord(data) && isRecord(data.meta) && data.meta.source === PROJECT_SOURCE;
}

const OFFSET_KEYS: DimensionLabelOffsetKey[] = ['x', 'y', 'xAlong', 'yAlong'];

/** the known keys with a finite number; an x / y of 0 is no offset (the same rule as the store) */
const sanitizeLabelOffsets = (value: unknown): Partial<Record<DimensionLabelOffsetKey, number>> => {
    const offsets: Partial<Record<DimensionLabelOffsetKey, number>> = {};
    if (!isRecord(value) || Array.isArray(value)) {
        return offsets;
    }
    for (const key of OFFSET_KEYS) {
        const offset = value[key];
        if (Number.isFinite(offset) && !(offset === 0 && (key === 'x' || key === 'y'))) {
            offsets[key] = offset;
        }
    }
    return offsets;
}

/** the offsets of every shape, each sanitised; a shape left with none is dropped */
const sanitizeShapeLabelOffsets = (value: unknown): PersistedSessionState['dimensionLabelOffsets'] => {
    const result: PersistedSessionState['dimensionLabelOffsets'] = {};
    if (!isRecord(value) || Array.isArray(value)) {
        return result;
    }
    for (const uid of Object.keys(value)) {
        const offsets = sanitizeLabelOffsets(value[uid]);
        if (Object.keys(offsets).length > 0) {
            result[uid] = offsets;
        }
    }
    return result;
}

/** Reads the project file into the store / session shapes */
const readProject = (data: Record<string, any>): NormalizedProject => ({
    state: data.state ?? {},
    session: {
        showRotationFor: data.appSessionState?.showRotationFor ?? {},
        dimensionLabelOffsets: sanitizeShapeLabelOffsets(data.appSessionState?.dimensionLabelOffsets),
        compositeLabelOffsets: sanitizeLabelOffsets(data.appSessionState?.compositeLabelOffsets),
    },
})

const replaceStoreData = ({ store, actions }: CSCalculator, state: Partial<ProjectState>) => {
    actions.resetStore();
    Object.assign(store.geometry, state.geometry);
    actions.ensureHatchAngles();
    Object.assign(store.geometryExtra, state.geometryExtra);
    Object.assign(store.crossSectionProperties, state.crossSectionProperties);
    Object.assign(store.crossSectionPolygon, state.crossSectionPolygon);
    // meshes are never edited in place, keep them raw as setCrossSectionMesh does
    for (const uid in state.crossSectionMesh) {
        store.crossSectionMesh[uid] = markRaw(state.crossSectionMesh[uid]);
    }
}

const replaceSessionData = ({ session, actions }: CSCalculator, persisted: PersistedSessionState) => {
    for (const key of Object.keys(session.showRotationFor)) {
        delete session.showRotationFor[key];
    }
    for (const key of Object.keys(session.dimensionLabelOffsets)) {
        delete session.dimensionLabelOffsets[key];
    }
    for (const key of Object.keys(session.compositeLabelOffsets)) {
        delete session.compositeLabelOffsets[key as DimensionLabelOffsetKey];
    }
    Object.assign(session.showRotationFor, persisted.showRotationFor);
    Object.assign(session.dimensionLabelOffsets, persisted.dimensionLabelOffsets);
    actions.resetViewToggles();
    Object.assign(session.compositeLabelOffsets, persisted.compositeLabelOffsets);
    // redrawId is left alone, markStateDirty bumps it so the View watchers always fire
    session.currentSelectedShapeID = null;
    session.currentHoveredShapeID = null;
    // the old project's pan / zoom: a View mounted later fits the loaded project instead
    session.viewTransform = null;
}

export const loadProjectData = (calc: CSCalculator, data: unknown): 'ok' | 'invalid' => {
    if (!isStoreDataValid(data)) {
        return 'invalid';
    }
    const project = readProject(data);
    replaceStoreData(calc, project.state);
    replaceSessionData(calc, project.session);
    calc.actions.markStateDirty();
    // only a successful import gets here, so a failed one keeps the history
    calc.history.reset();
    return 'ok';
}

export const importExampleProject = async (calc: CSCalculator, load: () => Promise<unknown>): Promise<ImportResult> => {
    try {
        // the module's JSON object is cached and the store mutates what it is given, so load a copy
        return loadProjectData(calc, structuredClone(await load()));
    } catch (error) {
        return 'load-failed';
    }
}

export const importStoreData = async (calc: CSCalculator, file: File | undefined): Promise<ImportResult> => {
    if (!file) {
        return 'no-file';
    }
    try {
        const fileContent = await file.text();
        const data: unknown = JSON.parse(fileContent);
        return loadProjectData(calc, data);
    } catch (error) {
        return 'parse-error';
    }
}

/** the data as a project file, or null when it is not one */
export const parseProjectData = (data: unknown): ProjectFile | null => {
    return isStoreDataValid(data) ? (data as unknown as ProjectFile) : null;
}

/** Reads and validates a picked project file without loading it anywhere */
export const readProjectFile = async (file: File | undefined): Promise<ReadProjectResult> => {
    if (!file) {
        return { ok: false, error: 'no-file' };
    }
    try {
        const project = parseProjectData(JSON.parse(await file.text()));
        return project ? { ok: true, project } : { ok: false, error: 'invalid' };
    } catch (error) {
        return { ok: false, error: 'parse-error' };
    }
}
