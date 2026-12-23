<script lang="ts">
    // Two swords crossed, the mark of a challenge.
    let { size = 16 }: { size?: number } = $props()
</script>

<svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    stroke-width="1.9"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
>
    <!-- Two blades crossing, each with a crossguard and a grip with a pommel. -->
    <path d="M6.5 17.5 L19.5 4.5 L20.5 3.5 L20 5.5 Z" fill="currentColor"></path>
    <path d="M17.5 17.5 L4.5 4.5 L3.5 3.5 L4 5.5 Z" fill="currentColor"></path>
    <path d="M4 15 L9 20 M15 20 L20 15"></path>
    <path d="M6.5 17.5 L3.5 20.5 M17.5 17.5 L20.5 20.5"></path>
    <circle cx="3" cy="21" r="1.2" fill="currentColor" stroke="none"></circle>
    <circle cx="21" cy="21" r="1.2" fill="currentColor" stroke="none"></circle>
</svg>
