import './assets/main.css'

import {createApp} from 'vue'
import App from './App.vue'
import {router} from './router'
import {createHead} from '@vueuse/head'

const app = createApp(App)
const head = createHead()  //创建head实例

app.use(router)
app.use(head)
app.mount('#app')
