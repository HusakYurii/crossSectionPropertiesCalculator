<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { Box3, Vector3 } from 'three';
import { QuickActionsBar, QuickActionsDivider, ViewQuickActions, SnapControl } from '@/shared/components/quickActions';
import {
    ThreeScene,
    OrbitControlsService,
    Grid3D,
    AxesGizmo,
    ScaleBar,
    CanvasTransformService,
    createThreeViewActions,
} from '@packages-diagram-loads/canvas';
import { ViewCube } from '@packages-diagram-loads/features/view-cube';
import { useGridSnapControl } from './useGridSnapControl';

const canvasRef = ref<HTMLCanvasElement | null>(null);
const canvasWrapperRef = ref<HTMLDivElement | null>(null);

let scene: ThreeScene | undefined;
let orbitControls: OrbitControlsService | undefined;
let canvasTransform: CanvasTransformService | undefined;
let grid: Grid3D | undefined;
let axesGizmo: AxesGizmo | undefined;
let scaleBar: ScaleBar | undefined;
let viewCube: ViewCube | undefined;
let unsubscribeViewChange: (() => void) | undefined;

const fitToScreen = () => {
    if (!scene || !orbitControls) {
        return;
    }
    // the grid and the axes gizmo follow the zoom, so they are left out: fitting to them would zoom on every fit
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
const { enabled: snapEnabled, step: snapStep, toggle: toggleSnap, options: snapOptions } = useGridSnapControl();

onMounted(() => {
    scene = new ThreeScene({
        canvasEl: canvasRef.value!,
        wrapper: canvasWrapperRef.value!,
        cameraPosition: new Vector3(5, 5, 10),
    });

    orbitControls = new OrbitControlsService({
        camera: scene.camera,
        domElement: scene.domElement,
        onUpdate: scene.onUpdate,
    });
    scene.addService(orbitControls);

    // added after the orbit controls, so it measures the camera they moved this frame
    canvasTransform = new CanvasTransformService({
        camera: scene.camera,
        renderer: scene.renderer,
        getTarget: () => orbitControls!.controls.target,
        onUpdate: scene.onUpdate,
    });
    scene.addService(canvasTransform);

    // @TODO replace with the diagram's own objects; until then these show the scene is alive
    grid = new Grid3D();
    axesGizmo = new AxesGizmo();
    scene.scene.add(grid, axesGizmo);

    scene.initialize();

    scaleBar = new ScaleBar({ container: canvasWrapperRef.value! });

    // subscribed after the orbit controls, so it shows the camera they turned this frame
    viewCube = new ViewCube({ container: canvasWrapperRef.value!, camera: scene.camera, onUpdate: scene.onUpdate });
    viewCube.initialize();

    // the grid and the scale bar show the scale and spacing CanvasTransformService measured at the orbit target, and
    // the axes gizmo keeps its size on screen
    unsubscribeViewChange = canvasTransform.onViewChange((state) => {
        grid?.update(state);
        scaleBar?.update(state);
        if (canvasTransform) {
            axesGizmo?.update(canvasTransform);
        }
    });
});

onUnmounted(() => {
    unsubscribeViewChange?.();
    scaleBar?.dispose();
    viewCube?.dispose();
    grid?.dispose();
    orbitControls?.dispose();
    scene?.dispose();
});
</script>
<template>
    <section class="view3D">
        <QuickActionsBar>
            <ViewQuickActions :actions="viewActions" />
            <QuickActionsDivider />
            <SnapControl :enabled="snapEnabled" v-model:step="snapStep" :options="snapOptions" @toggle="toggleSnap" />
        </QuickActionsBar>
        <div class="canvas-wrapper" ref="canvasWrapperRef">
            <canvas ref="canvasRef"></canvas>
        </div>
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

/* the renderer sets only the drawing buffer size, the CSS size comes from the wrapper */
canvas {
    display: block;
    width: 100%;
    height: 100%;
}
</style>
