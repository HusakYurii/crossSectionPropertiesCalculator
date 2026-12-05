<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { Box3, Vector3 } from 'three';
import { QuickActionsBar, QuickActionsDivider, ViewQuickActions, SnapControl } from '@/shared/components/quickActions';
import {
    ThreeScene,
    OrbitControlsService,
    Grid3D,
    AxesGizmo,
    ScaleBar,
    CanvasTransformService,
    WorkPlanePicker,
    createThreeViewActions,
    getCssPxPerUnitForGridStep,
    getScalePoint,
} from '@packages-diagram-loads/canvas';
import {
    FBDStructureRenderer,
    FBDEditorService,
    JointTool,
    BarTool,
    SupportTool,
} from '@packages-diagram-loads/services/fbd';
import { ViewCube } from '@packages-diagram-loads/features/view-cube';
import { AxisIndicator } from '@packages-diagram-loads/features/axis-indicator';
import { DEFAULT_VIEW_DIRECTION, DEFAULT_SCALE_BAR_STEP, CameraControlsService } from '@packages-diagram-loads/features/services/camera-controls';
import { ViewCubeInteractionService } from '@packages-diagram-loads/features/services/ViewCubeInteractionService';
import { injectDiagramCalculator } from '@packages-diagram-loads/store/calculatorContextData';
import { useKeyboardKeyInput } from '@/shared/composables/useKeyboardKeyInput';
import { useAppInfoPanelAPI } from '@/shared/composables/useAppInfoPanelAPI';
import { useGridSnapControl } from './useGridSnapControl';
import StructureToolActions from './quickActions/StructureToolActions.vue';
import { followActiveTool, getToolHint } from './quickActions/structureToolActions';

const calc = injectDiagramCalculator();
const appInfoPanelAPI = useAppInfoPanelAPI();

const canvasRef = ref<HTMLCanvasElement | null>(null);
const canvasWrapperRef = ref<HTMLDivElement | null>(null);

let scene: ThreeScene | undefined;
let orbitControls: OrbitControlsService | undefined;
let canvasTransform: CanvasTransformService | undefined;
let fbdStructureRenderer: FBDStructureRenderer | undefined;
let fbdEditor: FBDEditorService | undefined;
let grid: Grid3D | undefined;
let axesGizmo: AxesGizmo | undefined;
let scaleBar: ScaleBar | undefined;
let viewCube: ViewCube | undefined;
let axisIndicator: AxisIndicator | undefined;
let viewCubeInteraction: ViewCubeInteractionService | undefined;
let cameraControls: CameraControlsService | undefined;
let unsubscribeViewChange: (() => void) | undefined;
let stopToolFollow: (() => void) | undefined;
// until the first resize the renderer reports the canvas default size (300 x 150), so the opening zoom waits for it
let hasOpeningZoom = false;
const _zoomPivot = new Vector3();

/** "reset zoom" goes back to a 1 m scale bar, whatever the canvas size and the projection */
const getResetScale = (): number => getCssPxPerUnitForGridStep(DEFAULT_SCALE_BAR_STEP);

/** where the scale bar measures (the middle of the screen on the grid plane), so reset zoom is read there */
const getZoomPivot = (): Vector3 => {
    if (!scene || !orbitControls) {
        return _zoomPivot.set(0, 0, 0);
    }
    return getScalePoint(scene.camera.position, orbitControls.controls.target, _zoomPivot, grid?.normalAxis ?? 'y');
};

/** the view opens at the reset zoom, on the first resize: only then are the canvas size and the camera aspect real */
const applyOpeningZoom = () => {
    if (hasOpeningZoom || !orbitControls) {
        return;
    }
    hasOpeningZoom = true;
    orbitControls.resetZoom();
};

const fitToScreen = () => {
    if (!scene || !orbitControls) {
        return;
    }
    // the grid and the axes span the whole floor, so they are left out: fitting to them would always zoom all the way out
    const box = new Box3();
    scene.scene.children.forEach((object) => {
        if (object !== grid && object !== axesGizmo) {
            box.expandByObject(object);
        }
    });
    orbitControls.fitToBounds(box);
};

const viewActions = createThreeViewActions(() => orbitControls, fitToScreen);

// its activeStep is the step the placing / dragging tools of this view will snap to (null while the magnet is off)
const { enabled: snapEnabled, step: snapStep, activeStep: snapActiveStep, toggle: toggleSnap, options: snapOptions } = useGridSnapControl();

onMounted(() => {
    scene = new ThreeScene({
        canvasEl: canvasRef.value!,
        wrapper: canvasWrapperRef.value!,
        cameraPosition: new Vector3(...DEFAULT_VIEW_DIRECTION),
        onResize: applyOpeningZoom,
    });

    orbitControls = new OrbitControlsService({
        cameras: scene.cameras,
        domElement: scene.domElement,
        onUpdate: scene.onUpdate,
        getResetScale,
        getZoomPivot,
    });
    scene.addService(orbitControls);

    grid = new Grid3D();
    axesGizmo = new AxesGizmo();
    scene.scene.add(grid, axesGizmo);

    // added after the orbit controls, so it measures the camera they moved this frame
    canvasTransform = new CanvasTransformService({
        getCamera: () => scene!.camera,
        renderer: scene.renderer,
        getTarget: () => orbitControls!.controls.target,
        onUpdate: scene.onUpdate,
        // the side views show the grid in another plane, and the scale is measured on it
        getFloorAxis: () => grid?.normalAxis ?? 'y',
    });
    scene.addService(canvasTransform);

    fbdStructureRenderer = new FBDStructureRenderer({
        scene: scene.scene,
        store: calc.store,
        session: calc.session,
        onUpdate: scene.onUpdate,
        getCamera: () => scene!.camera,
        transform: canvasTransform,
        labelContainer: canvasWrapperRef.value!,
    });
    scene.addService(fbdStructureRenderer);

    const workPlanePicker = new WorkPlanePicker({
        getCamera: () => scene!.camera,
        domElement: scene.domElement,
        getPlaneAxis: () => grid?.normalAxis ?? 'y',
    });
    fbdEditor = new FBDEditorService({
        eventTarget: canvasWrapperRef.value!,
        canvas: scene.domElement,
        store: calc.store,
        session: calc.session,
        actions: calc.actions,
        history: calc.history,
        picker: workPlanePicker,
        renderer: fbdStructureRenderer,
        getCamera: () => scene!.camera,
        getPlaneAxis: () => grid?.normalAxis ?? 'y',
        isFreeView: () => calc.session.view.side === 'mixed',
        getOrbitTarget: () => orbitControls!.controls.target,
        getSnapStep: () => snapActiveStep.value,
    });
    scene.addService(fbdEditor);
    // the editor follows session.activeTool; kept in the session, so a remount after a tab switch restores the tool
    stopToolFollow = followActiveTool(
        calc.session,
        fbdEditor,
        { joint: new JointTool(), bar: new BarTool(), support: new SupportTool() },
        fbdEditor.navigationTool,
    );

    scene.initialize();

    scaleBar = new ScaleBar({ container: canvasWrapperRef.value! });

    // subscribed after the orbit controls, so it shows the camera they turned this frame
    viewCube = new ViewCube({ container: canvasWrapperRef.value!, getCamera: () => scene!.camera, onUpdate: scene.onUpdate });
    viewCube.initialize();
    axisIndicator = new AxisIndicator({ container: canvasWrapperRef.value!, getCamera: () => scene!.camera, onUpdate: scene.onUpdate });
    axisIndicator.initialize();

    cameraControls = new CameraControlsService({
        orbit: orbitControls,
        grid,
        onViewChange: (view) => calc.actions.setView(view.side, view.reversed),
    });
    // back to the side of before a tab switch
    cameraControls.restore(calc.session.view);
    viewCubeInteraction = new ViewCubeInteractionService({
        viewCube,
        onSelect: (target) => target.kind === 'face'
            ? cameraControls?.selectFace(target.side, target.reversed)
            : cameraControls?.selectCorner(target.direction),
        wheelTarget: scene.domElement,
    });
    viewCubeInteraction.initialize();

    // the grid and the scale bar show the scale and spacing CanvasTransformService measured at the orbit target
    unsubscribeViewChange = canvasTransform.onViewChange((state) => {
        grid?.update(state);
        scaleBar?.update(state);
    });
});

const toolHint = computed(() => getToolHint(calc.session));

// the tool shortcuts toggle like the buttons
useKeyboardKeyInput('J', () => appInfoPanelAPI.infoPanelState.topic === null && (calc.actions.toggleTool('joint'), true));
useKeyboardKeyInput('B', () => appInfoPanelAPI.infoPanelState.topic === null && (calc.actions.toggleTool('bar'), true));
useKeyboardKeyInput('S', () => appInfoPanelAPI.infoPanelState.topic === null && (calc.actions.toggleTool('support'), true));

// Escape: the editor's steps first (drag, tool, selection, tool off), then back to the free view
useKeyboardKeyInput('Escape', () => appInfoPanelAPI.infoPanelState.topic === null
    && ((fbdEditor?.handleEscape() ?? false) || (cameraControls?.exitToFree() ?? false)));
useKeyboardKeyInput('Delete', () => appInfoPanelAPI.infoPanelState.topic === null && (fbdEditor?.deleteSelection() ?? false));

onUnmounted(() => {
    stopToolFollow?.();
    unsubscribeViewChange?.();
    scaleBar?.dispose();
    viewCubeInteraction?.dispose();
    viewCube?.dispose();
    axisIndicator?.dispose();
    grid?.dispose();
    orbitControls?.dispose();
    fbdEditor?.dispose();
    fbdStructureRenderer?.dispose();
    scene?.dispose();
});
</script>
<template>
    <section class="view3D">
        <QuickActionsBar>
            <ViewQuickActions :actions="viewActions" />
            <QuickActionsDivider />
            <SnapControl :enabled="snapEnabled" v-model:step="snapStep" :options="snapOptions" @toggle="toggleSnap" />
            <QuickActionsDivider />
            <StructureToolActions />
            <QuickActionsDivider />
        </QuickActionsBar>
        <div class="canvas-wrapper" ref="canvasWrapperRef">
            <canvas ref="canvasRef"></canvas>
        </div>
        <p v-if="toolHint" class="tool-hint">{{ toolHint }}</p>
    </section>
</template>
<style scoped>
/* the quick actions bar floats over the top of the canvas, so the view is its positioning context */
.view3D {
    position: relative;
    display: flex;
    flex-direction: column;
    flex: 1;
    height: 100%;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
}

/* the area the canvas fills; no border or padding, because the renderer is sized from its border box */
.canvas-wrapper {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    background: var(--color-surface-canvas);
}

/* the hint under the quick actions bar while a tool is on; looks like a tooltip and never takes the pointer */
.tool-hint {
    position: absolute;
    top: 52px;
    left: 50%;
    z-index: 1;
    margin: 0;
    padding: 3px 8px;
    border: 1px solid var(--color-border-subtle);
    background: var(--color-surface-sidebar);
    color: var(--color-text);
    font-size: 12px;
    white-space: nowrap;
    transform: translateX(-50%);
    pointer-events: none;
}

/* the renderer sets only the drawing buffer size, the CSS size comes from the wrapper */
canvas {
    display: block;
    width: 100%;
    height: 100%;
}
</style>
