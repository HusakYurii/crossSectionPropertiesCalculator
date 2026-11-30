<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { Box3, Vector2, Vector3 } from 'three';
import { QuickActionsBar, ViewQuickActions } from '@/shared/components/quickActions';
import {
    ThreeScene,
    OrbitControlsService,
    Grid3D,
    AxesGizmo,
    ScaleBar,
    getCssPxPerUnitAt,
    createThreeViewActions,
} from '@packages-diagram-loads/canvas';

const canvasRef = ref<HTMLCanvasElement | null>(null);
const canvasWrapperRef = ref<HTMLDivElement | null>(null);

let scene: ThreeScene | undefined;
let orbitControls: OrbitControlsService | undefined;
let grid: Grid3D | undefined;
let axesGizmo: AxesGizmo | undefined;
let scaleBar: ScaleBar | undefined;
let unsubscribeZoomFollow: (() => void) | undefined;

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

onMounted(() => {
    scene = new ThreeScene({
        canvasEl: canvasRef.value!,
        wrapper: canvasWrapperRef.value!,
        cameraPosition: new Vector3(0, 5, 10),
    });

    orbitControls = new OrbitControlsService({
        camera: scene.camera,
        domElement: scene.domElement,
        onUpdate: scene.onUpdate,
    });
    scene.addService(orbitControls);

    // @TODO replace with the diagram's own objects; until then these show the scene is alive
    grid = new Grid3D();
    axesGizmo = new AxesGizmo();
    scene.scene.add(grid, axesGizmo);

    scene.initialize();

    scaleBar = new ScaleBar({ container: canvasWrapperRef.value! });

    // the grid spacing and the scale bar follow the zoom at the orbit target, like on the cs-calculator canvas, and
    // the axes gizmo keeps its size on screen. subscribed after initialize, which subscribes the orbit controls, so
    // all of them see this frame's camera
    const viewportSize = new Vector2();
    unsubscribeZoomFollow = scene.onUpdate(() => {
        if (!scene || !orbitControls) {
            return;
        }
        const target = orbitControls.controls.target;
        // the CSS size the renderer was given, not rounded like clientWidth/clientHeight
        const { x: width, y: height } = scene.renderer.getSize(viewportSize);
        const cssPxPerUnit = getCssPxPerUnitAt(scene.camera, target, height);
        grid?.update(cssPxPerUnit, scene.renderer.getPixelRatio());
        scaleBar?.update(cssPxPerUnit, width);
        axesGizmo?.update(scene.camera, height);
    });
});

onUnmounted(() => {
    unsubscribeZoomFollow?.();
    scaleBar?.dispose();
    grid?.dispose();
    orbitControls?.dispose();
    scene?.dispose();
});
</script>
<template>
    <section class="view3D">
        <QuickActionsBar>
            <ViewQuickActions :actions="viewActions" />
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
