<script setup>
import {useHead} from '@vueuse/head'
import {nextTick, onMounted, onUnmounted, ref} from 'vue'

useHead({
  title: '注意到',
})

// ==================== 背景 ====================
const bgContainer = ref(null)
const bgStyle = ref({})

async function setBackground() {
  try {
    const randomIndex = Math.floor(Math.random() * 8)
    const imgUrl = `https://bing.biturl.top/?resolution=UHD&format=image&index=${randomIndex}&mkt=zh-CN`
    bgStyle.value = {
      backgroundImage: `url('${imgUrl}')`,
      backgroundSize: 'cover',
      backgroundPosition: 'center'
    }
  } catch {
  }
}

// ==================== 模态切换 ====================
const showInputModal = ref(true)
const showResultModal = ref(false)
const showTipsModal = ref(false)
const tipsMessage = ref('')

function showTips(msg) {
  tipsMessage.value = msg || '请输入有效的数字'
  showInputModal.value = false
  showResultModal.value = false
  showTipsModal.value = true
}

function closeTips() {
  showTipsModal.value = false
  showInputModal.value = true
}

function showResult() {
  showTipsModal.value = false
  showInputModal.value = false
  showResultModal.value = true
}

// ==================== 数据与输入 ====================
const input = ref('')
const list = ref([])             // 存储 { y: number }
const formula = ref('')
const curveCanvas = ref(null)
const canvasHeight = ref(300)

function isValidNumber(str) {
  return str.trim() !== '' && !isNaN(Number(str)) && isFinite(Number(str))
}

function addList() {
  if (!isValidNumber(input.value)) {
    showTips('请输入有效的数字（可含负号、小数点）')
    return
  }
  list.value.push({y: Number(input.value)})
  input.value = ''
}

function removeList(index) {
  list.value.splice(index, 1)
}

// ==================== 核心数学 ====================
function multiplyPolynomials(poly1, poly2) {
  const result = new Array(poly1.length + poly2.length - 1).fill(0)
  for (let i = 0; i < poly1.length; i++)
    for (let j = 0; j < poly2.length; j++)
      result[i + j] += poly1[i] * poly2[j]
  return result
}

function lagrangeInterpolation(points) {
  const n = points.length
  const finalCoeffs = new Array(n).fill(0)
  for (let i = 0; i < n; i++) {
    const {x: xi, y: yi} = points[i]
    let numerator = [1]
    let denominator = 1
    for (let j = 0; j < n; j++) {
      if (j === i) continue
      const xj = points[j].x
      numerator = multiplyPolynomials(numerator, [-xj, 1])
      denominator *= (xi - xj)
    }
    for (let k = 0; k < numerator.length; k++)
      finalCoeffs[k] += (yi / denominator) * numerator[k]
  }
  return finalCoeffs.map(c => {
    const rounded = Math.round(c * 1e10) / 1e10
    return Math.abs(rounded) < 1e-10 ? 0 : rounded
  })
}

/** 永不出现科学计数法的数字转字符串 */
function toPlainString(num) {
  if (isNaN(num)) return 'NaN'
  if (!isFinite(num)) return num > 0 ? 'Infinity' : '-Infinity'
  return num.toLocaleString('en-US', {
    useGrouping: false,
    maximumFractionDigits: 20,
  })
}

function formatPolynomial(coeffs) {
  const terms = []
  for (let power = coeffs.length - 1; power >= 0; power--) {
    const coeff = coeffs[power]
    if (coeff === 0) continue
    let term = ''
    if (coeff < 0) term += '-'
    else if (terms.length > 0) term += '+'

    const absCoeff = Math.abs(coeff)
    if (power === 0 || absCoeff !== 1) {
      term += toPlainString(absCoeff)      // ✅ 强制使用普通字符串
    }
    if (power > 0) term += 'x'
    if (power > 1) term += `<sup>${power}</sup>`
    terms.push(term)
  }
  return terms.join(' ') || '0'
}

function evaluatePolynomial(coeffs, x) {
  return coeffs.reduce((sum, coeff, power) => sum + coeff * Math.pow(x, power), 0)
}

// ==================== Canvas 高清绘制 ====================
function getDPR() {
  return window.devicePixelRatio || 1
}

function setupCanvas(canvas, cssWidth, cssHeight) {
  const dpr = getDPR()
  canvas.width = cssWidth * dpr
  canvas.height = cssHeight * dpr
  canvas.style.width = cssWidth + 'px'
  canvas.style.height = cssHeight + 'px'
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  return ctx
}

function drawCurve(points, coeffs) {
  const canvas = curveCanvas.value
  if (!canvas) return

  const rect = canvas.getBoundingClientRect()
  const cssWidth = rect.width
  const cssHeight = canvasHeight.value

  const ctx = setupCanvas(canvas, cssWidth, cssHeight)
  const w = cssWidth, h = cssHeight
  ctx.clearRect(0, 0, w, h)

  if (points.length === 0) return

  const xs = points.map(p => p.x), ys = points.map(p => p.y)
  let xMin = Math.min(...xs), xMax = Math.max(...xs)
  let yMin = Math.min(...ys), yMax = Math.max(...ys)
  if (xMax === xMin) {
    xMin -= 1;
    xMax += 1
  }
  const yRange = yMax - yMin || 1
  yMin -= yRange * 0.1
  yMax += yRange * 0.1

  const padLeft = 40, padRight = 20, padTop = 20, padBottom = 30
  const plotW = w - padLeft - padRight, plotH = h - padTop - padBottom

  const scaleX = (x) => padLeft + ((x - xMin) / (xMax - xMin)) * plotW
  const scaleY = (y) => padTop + plotH - ((y - yMin) / (yMax - yMin)) * plotH

  // 坐标轴
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(padLeft, padTop)
  ctx.lineTo(padLeft, h - padBottom)
  ctx.lineTo(w - padRight, h - padBottom)
  ctx.stroke()

  // 曲线
  ctx.beginPath()
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2.5
  const steps = Math.min(points.length * 40, 300)
  let first = true
  for (let i = 0; i <= steps; i++) {
    const x = xMin + (i / steps) * (xMax - xMin)
    let y = evaluatePolynomial(coeffs, x)
    if (!isFinite(y)) y = y > 0 ? yMax * 2 : yMin * 2
    const cx = scaleX(x)
    const cy = scaleY(Math.max(yMin * 2, Math.min(yMax * 2, y)))
    if (first) {
      ctx.moveTo(cx, cy);
      first = false
    } else ctx.lineTo(cx, cy)
  }
  ctx.stroke()

  // 数据点（带光环）
  points.forEach(point => {
    const px = scaleX(point.x), py = scaleY(point.y)
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2)
    ctx.fillStyle = '#facc15';
    ctx.fill()
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2)
    ctx.fillStyle = '#0f172a';
    ctx.fill()
  })

  // 标注（智能防溢出）
  const fontSize = Math.max(10, cssWidth / 60)
  ctx.font = `${fontSize}px sans-serif`
  ctx.fillStyle = '#e2e8f0'
  points.forEach(point => {
    const text = toPlainString(point.y)      // ✅ 避免科学计数法
    const px = scaleX(point.x), py = scaleY(point.y)
    const textWidth = ctx.measureText(text).width

    let labelX = px + 8
    let labelY = py - 8

    // 右边界裁剪：如果文字超出绘图区右侧，就放到点的左侧
    if (labelX + textWidth > w - padRight) {
      labelX = px - textWidth - 8
    }
    // 上边界裁剪
    if (labelY < padTop) {
      labelY = py + fontSize + 4
    }
    // 左边界保护（防止放到屏幕外）
    if (labelX < padLeft) {
      labelX = px + 8
    }

    ctx.fillText(text, labelX, labelY)
  })
}

// ==================== 提交 & 重绘 ====================
function submit() {
  if (list.value.length === 0) {
    showTips('请至少添加一个数字');
    return
  }

  const points = list.value.map((item, index) => ({x: index, y: Number(item.y)}))
  const coeffs = lagrangeInterpolation(points)
  formula.value = formatPolynomial(coeffs)
  updateCanvasHeight()
  showResult()
  nextTick(() => drawCurve(points, coeffs))
}

function updateCanvasHeight() {
  canvasHeight.value = window.innerWidth < 640 ? 200 : 300
}

let resizeTimer = null

function handleResize() {
  clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => {
    if (list.value.length === 0) return
    const points = list.value.map((item, index) => ({x: index, y: Number(item.y)}))
    const coeffs = lagrangeInterpolation(points)
    updateCanvasHeight()
    nextTick(() => drawCurve(points, coeffs))
  }, 100)
}

onMounted(() => {
  setBackground()
  updateCanvasHeight()
  window.addEventListener('resize', handleResize)
})
onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  clearTimeout(resizeTimer)
})
</script>

<template>
  <main class="relative min-h-screen overflow-x-hidden">
    <div ref="bgContainer" :style="bgStyle" class="fixed inset-0 -z-10 brightness-30"></div>

    <!-- 标题 -->
    <div class="fixed top-4 left-4 sm:top-8 sm:left-8 z-20">
      <h1 class="text-2xl sm:text-5xl font-extrabold text-slate-200">注意到</h1>
      <p class="text-xs sm:text-xl text-gray-400 mt-1">无论输入多猎奇的数字都能找到规律</p>
    </div>

    <!-- 输入模态 -->
    <div v-if="showInputModal" class="fixed inset-0 flex items-center justify-center px-4 z-10">
      <div class="flex flex-col gap-3 items-center glass-card p-6 overflow-hidden max-w-[90vw]">
        <div class="flex items-center gap-2 w-full flex-nowrap">
          <input
            v-model="input"
            class="rounded-md border border-white/20 py-1 px-3 text-slate-200 bg-transparent min-w-0 flex-1 max-w-45"
            inputmode="decimal"
            placeholder="数字"
            type="text"
            @keyup.enter="addList"
          />
          <button class="glass-button whitespace-nowrap text-sm px-3 py-1" @click="addList">添加
          </button>
        </div>

        <!-- 数据列表 -->
        <div v-if="list.length > 0" class="w-full max-h-40 sm:max-h-60 overflow-y-auto space-y-1">
          <div v-for="(item, index) in list" :key="index"
               class="flex items-center justify-between text-slate-200 text-sm">
            <span>{{ toPlainString(item.y) }}</span>   <!-- ✅ 永远没有 "e" -->
            <button class="text-red-400 hover:text-red-300 text-xs" @click="removeList(index)">
              删除
            </button>
          </div>
        </div>

        <button v-if="list.length > 0" class="glass-button mt-2" @click="submit">提交</button>
      </div>
    </div>

    <!-- 结果模态 -->
    <div v-if="showResultModal" class="fixed inset-0 flex items-center justify-center px-2 z-10">
      <div
        class="flex flex-col items-center w-full max-w-2xl glass-card p-3 sm:p-6 max-h-[90vh] overflow-y-auto">
        <h2
          class="w-full text-lg sm:text-2xl text-slate-200 break-all text-center leading-relaxed"
          v-html="'🔍 注意到：<br>y = ' + formula"
        ></h2>
        <canvas ref="curveCanvas" :height="canvasHeight"
                class="w-full mt-3 rounded-lg bg-black/20"></canvas>

        <div class="w-full max-h-32 overflow-y-auto mt-3 space-y-1">
          <div v-for="(item, index) in list" :key="index" class="text-xs sm:text-sm text-slate-300">
            当 x={{ index }} 时，y={{ toPlainString(item.y) }}   <!-- ✅ 永远没有 "e" -->
          </div>
        </div>
      </div>
    </div>

    <!-- 提示模态 -->
    <div v-if="showTipsModal" class="fixed inset-0 flex items-center justify-center px-4 z-20">
      <div class="flex flex-col items-center glass-card p-6 sm:p-8 max-w-xs gap-y-4">
        <h2 class="text-xl sm:text-2xl text-slate-200">提示</h2>
        <p class="text-sm text-slate-300 text-center">{{ tipsMessage }}</p>
        <button class="glass-button mt-2" @click="closeTips">确定</button>
      </div>
    </div>

    <p
      class="fixed bottom-3 right-3 text-xs sm:text-sm rounded-lg px-3 py-1 bg-white/20 backdrop-blur-sm text-slate-200">
      -by Leo</p>
  </main>
</template>
