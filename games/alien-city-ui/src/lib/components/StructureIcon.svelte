<script lang="ts">
    import { StructureKind, type Guild, type Side } from '@tabletop/alien-city'

    // A small figure of a structure in its guild's colour: a tower as a pyramid's two lit faces, a
    // dome as a glass half-disc with its gleam; or a cap, white or black.
    let {
        kind,
        color,
        size = 16
    }: { kind: StructureKind | 'cap'; color: Guild | Side; size?: number } = $props()
</script>

<svg
    class="structure-icon {color}"
    viewBox="0 0 16 16"
    width={size}
    height={size}
    aria-hidden="true"
>
    {#if kind === StructureKind.Dome}
        <path d="M2 13 A6 6 0 0 1 14 13 Z" class="body"></path>
        <path d="M4.6 9.6 A4 4 0 0 1 7.8 7.2" class="gleam"></path>
        <path d="M2 13 H14" class="foot"></path>
    {:else}
        {@const top = kind === 'cap' ? 5 : 1.5}
        <path d="M8 {top} L2.5 14 L8 12.6 Z" class="lit"></path>
        <path d="M8 {top} L13.5 14 L8 12.6 Z" class="body"></path>
        <path d="M8 {top} L2.5 14 L8 12.6 L13.5 14 Z" class="edge"></path>
    {/if}
</svg>

<style>
    .structure-icon {
        display: inline-block;
        vertical-align: -0.15em;
        flex-shrink: 0;
    }

    .red {
        --body: #c8201b;
        --lit: #ff6a55;
        --edge: #6e0a08;
    }

    .blue {
        --body: #2a35c4;
        --lit: #6f86ff;
        --edge: #141a6a;
    }

    .green {
        --body: #179a3c;
        --lit: #5fdc7e;
        --edge: #0a4d1d;
    }

    .black {
        --body: #26252c;
        --lit: #6b6a75;
        --edge: #08080a;
    }

    .white {
        --body: #d9dce3;
        --lit: #ffffff;
        --edge: #6b707c;
    }

    .body {
        fill: var(--body);
    }

    .lit {
        fill: var(--lit);
    }

    .edge,
    .foot {
        fill: none;
        stroke: var(--edge);
        stroke-width: 0.9;
        stroke-linejoin: round;
    }

    .gleam {
        fill: none;
        stroke: #ffffff;
        stroke-opacity: 0.8;
        stroke-width: 1.2;
        stroke-linecap: round;
    }
</style>
