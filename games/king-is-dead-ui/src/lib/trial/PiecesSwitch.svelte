<script lang="ts">
    import { trial } from './pieces.svelte.js'
</script>

<button
    type="button"
    aria-label="Trial: switch between crests and cubes"
    onclick={() => trial.choose(trial.pieces === 'crests' ? 'cubes' : 'crests')}
>
    <span class:on={trial.pieces === 'crests'}>Crests</span><span
        class:on={trial.pieces === 'cubes'}>Cubes</span
    >
</button>

<style>
    button {
        display: inline-flex;
        overflow: hidden;
        border-radius: 5px;
        box-shadow: 0 0 0 1px var(--kd-rule);
        color: var(--kd-quiet);
        font-family: var(--kd-face);
        font-size: 13px;
        line-height: 22px;
    }

    span {
        padding: 0 7px;
    }

    .on {
        background: var(--kd-gold);
        color: var(--kd-ink);
    }
</style>
