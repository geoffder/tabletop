<script module lang="ts">
    // Eight long rays and eight short ones between them.
    const RAYS = Array.from({ length: 32 }, (_, index) => {
        const reach = index % 2 === 1 ? 7 : index % 4 === 0 ? 20 : 14
        const angle = (index / 32) * Math.PI * 2 - Math.PI / 2
        return `${(Math.cos(angle) * reach).toFixed(1)} ${(Math.sin(angle) * reach).toFixed(1)}`
    })
    const SUN = `M${RAYS.join('L')}Z`
</script>

<!-- Alexander: a struck gold stater with a sun on it, about 0,0. -->
<g transform="scale(0.8)">
    <circle cx="3" cy="5" r="29" fill="#1a0f0a" fill-opacity="0.35"></circle>
    <circle r="29" fill="#4d3108"></circle>
    <circle r="26.5" fill="url(#alexandros-gold)"></circle>
    <circle r="22.5" fill="none" stroke="#7d5410" stroke-width="1.6" stroke-dasharray="1.8 2.6"
    ></circle>
    <path d={SUN} fill="#7a4c0a"></path>
    <path d={SUN} fill="#fff3bd" transform="translate(-0.8 -1) scale(0.86)"></path>
    <circle r="4.6" fill="#8a5a10"></circle>
</g>
