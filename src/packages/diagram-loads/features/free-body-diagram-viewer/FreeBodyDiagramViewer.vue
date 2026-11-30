<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { AxesHelper, Box3, Vector3 } from 'three';
import { QuickActionsBar, ViewQuickActions } from '@/shared/components/quickActions';
import {
    ThreeScene,
    OrbitControlsService,
    SceneLights,
    Grid3D,
    createThreeViewActions,
} from '@packages-diagram-loads/canvas';

const canvasRef = ref<HTMLCanvasElement | null>(null);
const canvasWrapperRef = ref<HTMLDivElement | null>(null);

let scene: ThreeScene | undefined;
let orbitControls: OrbitControlsService | undefined;
let lights: SceneLights | undefined;

const fitToScreen = () => {
    if (!scene || !orbitControls) {
        return;
    }
    orbitControls.fitToBounds(new Box3().setFromObject(scene.scene));
};

const viewActions = createThreeViewActions(() => orbitControls, fitToScreen);

onMounted(() => {
    scene = new ThreeScene({
        canvasEl: canvasRef.value!,
        wrapper: canvasWrapperRef.value!,
        cameraPosition: new Vector3(0, 5, 10),
    });

    lights = new SceneLights({ scene: scene.scene, renderer: scene.renderer });
    orbitControls = new OrbitControlsService({
        camera: scene.camera,
        domElement: scene.domElement,
        onUpdate: scene.onUpdate,
    });
    scene.addService(orbitControls);

    // @TODO replace with the diagram's own objects; until then these show the scene is alive
    scene.scene.add(new Grid3D(), new AxesHelper(2));

    scene.initialize();
});

onUnmounted(() => {
    orbitControls?.dispose();
    lights?.dispose();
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
