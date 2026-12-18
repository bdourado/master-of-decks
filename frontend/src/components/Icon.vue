<script setup>
defineProps({ name: { type: String, required: true } });

const paths = {
  pick: 'M12 22C8 18 3 10 3 6c0-3 5-4 9-4s9 1 9 4c0 4-5 12-9 16z',
  bolt: 'M14 1 4 14h6l-2 9 12-14h-7l1-8z',
  skull:
    'M12 2a8.500 8.500 0 0 0-8.500 8.500c0 3 1.400 5 3 6.200V21h2.500v-2h1.800v2h2.400v-2H15v2h2.500v-4.300c1.600-1.200 3-3.200 3-6.200A8.500 8.500 0 0 0 12 2zM8.700 9.300a2.100 2.100 0 1 1 0 4.200 2.100 2.100 0 0 1 0-4.200zm6.600 0a2.100 2.100 0 1 1 0 4.200 2.100 2.100 0 0 1 0-4.200zM12 13.500l1.200 2.500h-2.400z',
  crown: 'M3.500 17 2 6.500l6 4L12 3l4 7.500 6-4L20.500 17zM4 19h16v2.500H4z',
  bot: 'M11 1h2v4h6v14H5V5h6zM8 9v3h3V9zm5 0v3h3V9zm-5 5.500V16h8v-1.500zM2 10h2v5H2zm18 0h2v5h-2z',
  year: 'M4 4h3V2h2.500v2h5V2H17v2h3v17H4zm2.500 6v8.500h11V10z',
  heaviness: 'M2 5h20c0 3.500-3 6-7 6v3l4 3.500V20H5v-2.500L9 14v-3C5 11 2 8.500 2 5z',
  complexity:
    'M4 2h1.800v20H4zm7 0h1.800v20H11zm7 0h1.800v20H18zM2 7.500h20V9H2zm0 8h20V17H2zM11.900 10a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400zM4.900 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  influence: 'M3.500 17 2 6.500l6 4L12 3l4 7.500 6-4L20.500 17zM4 19h16v2.500H4z',
  duration:
    'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 6.200a3.800 3.800 0 1 0 0 7.600 3.800 3.800 0 0 0 0-7.600zm0 2.500a1.300 1.300 0 1 1 0 2.600 1.300 1.300 0 0 1 0-2.600z',
  close: 'M5 3 3 5l7 7-7 7 2 2 7-7 7 7 2-2-7-7 7-7-2-2-7 7z',
  check: 'M9 20 2 13l2.500-2.500L9 15 19.500 4.500 22 7z'
};
// "complexity" overlaps dots and lines, so it can't use the even-odd rule.
</script>

<template>
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="icon">
    <path :d="paths[name]" :fill-rule="name === 'complexity' ? 'nonzero' : 'evenodd'" />
  </svg>
</template>

<style scoped>
.icon { display: inline-block; width: 1em; height: 1em; flex: none; vertical-align: -.12em; }
</style>
