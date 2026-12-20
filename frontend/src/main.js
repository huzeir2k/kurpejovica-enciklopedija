import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './styles/global.css'
import './styles/layout.css'
import './styles/content.css'
import './styles/forms.css'
import App from './App.vue'
import router from './router'

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')
