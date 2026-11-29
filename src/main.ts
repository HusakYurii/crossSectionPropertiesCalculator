import { createApp } from 'vue'
import 'vue3-toastify/dist/index.css';
import './app/styles/style.css'
import './shared/styles/resizeHandles.css'
import { bootReport } from '@packages-cs-calculator/index'
import App from './app/App.vue';

const reportId = new URLSearchParams(window.location.search).get('report');

if (reportId) {
	bootReport(reportId, '#app');
} else {
	createApp(App).mount('#app');
}
