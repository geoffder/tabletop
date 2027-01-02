<script lang="ts">
    // How many of a thing are left, on its corner; `low` when they are about to run out.
    let { value, low = false }: { value: number; low?: boolean } = $props()
</script>

<span class="count" class:low aria-hidden="true">{value}</span>

<style>
    .count {
        display: grid;
        place-items: center;
        min-width: var(--sx-count, 22px);
        height: var(--sx-count, 22px);
        padding: 0 5px;
        border-radius: 99px;
        background: #1d1512;
        box-shadow: 0 0 0 1.5px var(--sx-slip);
        color: var(--sx-slip);
        font-size: calc(var(--sx-count, 22px) * 0.66);
        font-weight: 700;
        font-variant-numeric: lining-nums tabular-nums;
        line-height: 1;
    }

    .low {
        background: #a3201a;
    }
</style>
