<script lang="ts">
    // A length of wall as the map draws it.
    let { red = false }: { red?: boolean } = $props()
</script>

<svg viewBox="0 0 36 13" width="30" height="11" aria-hidden="true">
    <rect width="36" height="13" rx="6" fill={red ? '#5e0f0a' : '#21140e'}></rect>
    <path d="M4 6.5H32" stroke={red ? '#d2402f' : '#a8937f'} stroke-width="7" stroke-dasharray="8 2"
    ></path>
</svg>
