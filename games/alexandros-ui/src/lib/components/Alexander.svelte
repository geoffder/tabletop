<script module lang="ts">
    // A star about 0,0, its points at `reach` and the notches between them at `notch`.
    function star(points: number, reach: number, notch: number): string {
        const corners = Array.from({ length: points * 2 }, (_, index) => {
            const angle = (index / points) * Math.PI - Math.PI / 2
            const at = index % 2 === 0 ? reach : notch
            return `${(Math.cos(angle) * at).toFixed(1)} ${(Math.sin(angle) * at).toFixed(1)}`
        })
        return `M${corners.join('L')}Z`
    }
    const RAYS = star(8, 31.5, 19.5)
    const SHADE = star(8, 34, 22)
    const SUN = star(8, 12.5, 4.5)
</script>

<!-- Alexander: the sun of Macedon, about 0,0. Its points set it apart from every other piece and
     mark on the map, which are round. -->
<path d={SHADE} transform="translate(2 4)" fill="#1a0f0a" fill-opacity="0.35"></path>
<path d={RAYS} fill="#1d0f0b" stroke="#1d0f0b" stroke-width="5" stroke-linejoin="round"></path>
<path d={RAYS} fill="#ffcf45" transform="scale(0.96)"></path>
<circle r="16" fill="#1d0f0b"></circle>
<path d={SUN} fill="#fff6cf"></path>
