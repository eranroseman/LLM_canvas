<script setup>
import Chat from "./components/Chat.vue";
const message = "LLM Chat Canvas";

</script>

<template>
  <div class="container">

    <div class="row">
      <div class="col">
        <h1>{{ message }}</h1>
      </div>
    </div>

    <hr />

    <div class="row">
      <div class="col-lg-12">
        <Chat />
      </div>
    </div>

    <hr />
  </div>
</template>

