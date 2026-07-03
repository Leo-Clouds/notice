<script setup>
import {ref} from "vue";

const list = ref([
  {
    isCompleted: false,
    text: "lg"
  },

  {
    isCompleted: false,
    text: "cb"
  },

  {
    isCompleted: false,
    text: "watch 91"
  }
]);

const username = ref("");
const newPart = ref("");

function addList() {
  list.value.push({
    isCompleted: false,
    text: newPart.value,
  });

  newPart.value = null;
}

function clickedButton() {
  const char = ref("")

  list.value.forEach((partOfChar) => {
    if (partOfChar.isCompleted) {
      char.value = char.value + "          " + partOfChar.text + "\n";
    }
  });
  alert(`姓名：${username.value}\n愿望：\n${char.value}`);
}
</script>

<template>
  <main>
    <div>
      <input v-model="newPart" class="rounded-md shadow-2xl bg-stone-700"
             placeholder="输入其他愿望的名称"
             type="text">
      <button class="rounded-lg shadow-2xl bg-stone-700" @click="addList">添加愿望</button>
    </div>

    <div>
      <input v-model="username" class="rounded-md shadow-2xl bg-stone-700" placeholder="你的名字"
             type="text">

      <div v-for="item in list">
        <input v-model="item.isCompleted" type="checkbox"/>
        <span>{{ item.text }}</span>
      </div>

      <button class="rounded-lg shadow-2xl bg-stone-700" type="button" @click="clickedButton">提交
      </button>
    </div>

    <span class="text-lg">哈哈</span>
  </main>
</template>

<style scoped>
</style>
